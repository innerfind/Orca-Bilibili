// Opt-in live guest run. All browser data is temporary. No Bilibili account, credentials or danmaku posting.
import { registerHooks } from 'node:module'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import { launchPanelBrowser, panel } from '../tests/fixtures/panel.mjs'

const src = new URL('../src/', import.meta.url).href
registerHooks({
  resolve(spec, context, next) {
    if (context.parentURL?.startsWith(src) && spec.startsWith('.') && !path.extname(spec)) spec += '.ts'
    return next(spec, context)
  }
})
const { Session } = await import('../src/worker/session.ts')
const { register } = await import('../src/worker/index.ts')
const methods = new Map()
const data = new Map()
const noop = () => ({ dispose() {} })
const browser = await launchPanelBrowser()
const dir = await mkdtemp(path.join(tmpdir(), 'orca-bili-guest-'))
const shots = '.orca/smoke'
await mkdir(shots, { recursive: true })
let client
let wheels = 0
const host = {
  panels: {
    handle(method, fn) {
      methods.set(method, fn)
      return noop()
    },
    post(name, value) {
      if (!client || client.isClosed()) return
      void client.evaluate(([key, payload]) => window.forward?.(key, payload), [name, value]).catch(() => {})
    }
  },
  settings: { get: async () => ({ browserPath: process.env.TEST_BROWSER || '' }), onDidChange: noop },
  commands: { register: noop },
  storage: {
    get: async k => data.get(k),
    set: async (k, v) => data.set(k, v),
    delete: async k => data.delete(k)
  },
  log(message) {
    console.log(message)
  }
}
const session = new Session(host, dir)
register(host, session)

async function connect(page) {
  client = page
  await page.exposeFunction('callWorker', async (name, input) => {
    if (name === 'bili.loginWindow') throw new Error('No login window during guest test')
    const result = await methods.get(name)(input)
    if (name === 'bili.input' && input.events.some(e => e.t === 'wheel')) wheels++
    return result
  })
  await page.addInitScript(() => {
    const handlers = new Map()
    const store = new Map()
    const noop = () => ({ dispose() {} })
    window.forward = (key, payload) => {
      if (key === 'bili.state') window.current = payload
      if (key === 'bili.frame') window.frames = (window.frames || 0) + 1
      handlers.get(key)?.(payload)
    }
    window.orca = {
      plugin: { on: (name, fn) => handlers.set(name, fn), request: window.callWorker },
      on: noop,
      settings: { get: async () => ({}), onDidChange: noop },
      storage: {
        get: async k => store.get(k),
        set: async (k, v) => store.set(k, v),
        delete: async k => store.delete(k),
        onDidChange: noop
      }
    }
    document.addEventListener('DOMContentLoaded', () => document.documentElement.classList.add('dark'))
  })
}

try {
  const { page, errors } = await panel(browser, { connect, dpr: 1.5, width: 420, height: 800 })
  page.setDefaultTimeout(35_000)
  const snapshot = async name => {
    await page.screenshot({ path: shots + '/' + name + '.png' })
    console.log(name, session.state.phase, session.state.location.kind, session.state.title)
  }
  const painted = () => page.waitForFunction(() => !document.querySelector('#ime').disabled)
  const populated = () =>
    page.waitForFunction(
      () => {
        const canvas = document.querySelector('#screen')
        const small = document.createElement('canvas')
        small.width = 70
        small.height = 120
        const g = small.getContext('2d')
        g.drawImage(canvas, 0, 0, 70, 120)
        const pixels = g.getImageData(0, 0, 70, 120).data
        let rows = 0
        for (let y = 0; y < 120; y++) {
          let low = 255,
            high = 0
          for (let x = 0; x < 70; x++) {
            const value = pixels[4 * (70 * y + x) + 1]
            low = Math.min(low, value)
            high = Math.max(high, value)
          }
          if (high - low > 45) rows++
        }
        return rows > 16
      },
      null,
      { polling: 250, timeout: 48_000 }
    )
  const at = async kind => {
    await page.waitForFunction(k => window.current?.phase === 'ready' && window.current?.location?.kind === k, kind)
    await painted()
  }

  await at('home')
  await populated()
  await snapshot('home')

  await page.locator('#query').fill('https://m.bilibili.com/video/BV1GJ411x7h7?vd_source=smoke')
  await page.locator('#query').press('Enter')
  await at('video')
  await page.waitForFunction(() => window.current?.title && !/出错啦/.test(window.current.title), null, { timeout: 25_000 })
  await populated()
  await page.waitForTimeout(1600)
  // Guest sessions trigger Bilibili's login modal shortly after load; dismiss it if shown and start playback.
  await session['page'].send('Runtime.evaluate', {
    expression: `(() => {
      document.querySelector('.bili-mini-close-icon, .login-panel-popover .close, [class*="close-icon"]')?.click();
      const v = document.querySelector('video');
      if (v && v.paused) document.querySelector('.bpx-player-ctrl-play, .bpx-player-video-wrap')?.click();
    })()`
  })
  await page.waitForTimeout(1600)
  // Verify real HTML5 video playback inside background browser
  const media = await session['page'].send('Runtime.evaluate', {
    expression: `(() => { const v = document.querySelector('video'); return v ? { paused: v.paused, muted: v.muted, t: v.currentTime, w: v.videoWidth } : null; })()`,
    returnByValue: true
  })
  console.log('Video playback:', media.result.value)
  assert.ok(media.result.value && media.result.value.t > 0 && !media.result.value.paused, 'Video should be playing')
  await snapshot('video')

  await page.locator('#mute').click()
  await page.waitForFunction(() => window.current?.muted === true)
  const mutedState = await session['page'].send('Runtime.evaluate', {
    expression: `document.querySelector('video')?.muted`,
    returnByValue: true
  })
  assert.equal(mutedState.result.value, true)
  await page.locator('#mute').click()
  await page.waitForFunction(() => window.current?.muted === false)

  await page.locator('#save').click()
  await page.locator('#library-btn').click()
  assert.equal(await page.locator('.saved-item').count(), 1)
  await snapshot('saved')
  await page.locator('#library-btn').click()
  await painted()

  await page.mouse.move(180, 480)
  await page.mouse.wheel(0, 390)
  await page.waitForTimeout(600)
  assert.ok(wheels > 0, 'No wheel input reached the browser')
  await snapshot('scroll')

  await page.keyboard.press('Escape')
  await page.locator('#mask').waitFor()
  const pausedOnHide = await session['page'].send('Runtime.evaluate', {
    expression: `(() => { const v = document.querySelector('video'); return { paused: v?.paused, muted: v?.muted }; })()`,
    returnByValue: true
  })
  assert.deepEqual(pausedOnHide.result.value, { paused: true, muted: true })
  await snapshot('hidden')

  await page.keyboard.press('Escape')
  await painted()
  await populated()
  await snapshot('restored')

  await page.setViewportSize({ width: 320, height: 720 })
  await page.waitForTimeout(550)
  await painted()
  await snapshot('narrow')

  await page.locator('#query').fill('TypeScript')
  await page.locator('#query').press('Enter')
  await at('search')
  await populated()
  await snapshot('search')

  await page.locator('#back').click()
  await at('video')
  await populated()
  await snapshot('back')

  await page.locator('#more').click()
  await page.locator('#menu button[data-go="login"]').click()
  await at('login')
  await page.waitForTimeout(1500)
  await populated()
  await snapshot('login')

  await page.locator('#more').click()
  await page.locator('#menu button[data-act="stop"]').click()
  await page.locator('#retry').waitFor()
  await snapshot('stopped')
  await page.locator('#retry').click()
  await at('home')
  await populated()
  await snapshot('restart')

  assert.deepEqual(errors, [])
  assert.equal(data.size, 0)
} catch (err) {
  await client?.screenshot({ path: shots + '/failure.png' }).catch(() => {})
  console.error('Guest run stopped', session.state.phase, session.state.location.kind, session.state.message)
  throw err
} finally {
  await session.shutdown()
  await browser.close()
  await rm(dir, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 })
}
