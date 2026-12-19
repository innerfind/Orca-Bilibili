// Rebuilds the static marketplace artwork from the actual panel, a local fixture and original SVG.
// No requests to Bilibili, no real account screenshots.
import { strict as assert } from 'node:assert'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { panel, launchPanelBrowser } from '../tests/fixtures/panel.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const assets = path.join(root, 'assets/marketplace')
await mkdir(assets, { recursive: true })
const browser = await launchPanelBrowser()

const mark = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 256 256">
<defs>
<linearGradient id="field" x2="0.4" y2="1"><stop stop-color="#143252"/><stop offset=".5" stop-color="#091523"/><stop offset="1" stop-color="#040810"/></linearGradient>
<linearGradient id="tv" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#2ac7ff"/><stop offset=".58" stop-color="#69ddff"/><stop offset="1" stop-color="#fb7299"/></linearGradient>
<linearGradient id="playg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#dff6ff"/></linearGradient>
</defs>
<rect width="256" height="256" rx="58" fill="url(#field)"/>
<rect x="2" y="2" width="252" height="252" rx="56" stroke="#85c4ee" opacity=".24" stroke-width="4"/>
<path d="M84 48 110 74M172 48 146 74" stroke="url(#tv)" stroke-width="14" stroke-linecap="round"/>
<rect x="46" y="74" width="164" height="124" rx="34" stroke="url(#tv)" stroke-width="14" fill="#081320cc"/>
<path d="M108 109v54l48-27Z" fill="url(#playg)"/>
<circle cx="192" cy="54" r="7" fill="#fb7299"/>
</svg>`

const base = `*{box-sizing:border-box}body{margin:0;overflow:hidden;font:16px/1.4 'Segoe UI','Microsoft YaHei UI','Microsoft YaHei',sans-serif;color:#f6f9fc}
main{position:relative;isolation:isolate;width:100vw;height:100vh;overflow:hidden;background:radial-gradient(ellipse at 77% 51%,#153456 0%,#0a192e 38%,#050b15 80%)}
main:before{content:"";position:absolute;inset:0;background:radial-gradient(circle,#89beff25 1px,transparent 1.6px) 0 0 / 28px 28px;mask-image:linear-gradient(120deg,#000,transparent 55%,#000);z-index:-1}
.screen{border:1.5px solid #b3daff42;box-shadow:0 25px 50px #0107147a,0 2px 2px #07091840;border-radius:20px;display:block;object-fit:cover}
.screens{display:flex;justify-content:center;align-items:center;gap:58px;padding-top:88px}
figure{margin:0;position:relative}
figure img{width:420px;height:816px}
figcaption{position:absolute;bottom:calc(100% + 16px);font-weight:560;font-size:24px;left:0;display:flex;align-items:center;gap:13px}
figcaption:before{content:"";width:8px;height:8px;border-radius:50%;background:#fb7299;box-shadow:0 0 13px #fb7299}
.foot{position:absolute;bottom:28px;left:111px;right:111px;display:flex;justify-content:space-between;font-size:17px;color:#9cb3c8}
.foot b{font-weight:550;color:#c6d9ed}
.hero{position:absolute;left:126px;top:210px}
.brand{display:flex;gap:20px;align-items:center;font-size:29px;font-weight:520;letter-spacing:.01em}
.brand svg{width:68px;height:68px}
h1{font-size:112px;letter-spacing:-.05em;line-height:1.1;font-weight:700;margin:48px 0 28px}
h1 span{color:#4ec2ff}
h1 em{font-style:normal;color:#fb7299}
.copy{font-size:35px;line-height:1.5;color:#cbd9eb;letter-spacing:-.02em}
.shortcuts{margin-top:62px;display:flex;align-items:center;gap:14px;font-size:21px;color:#b8d0e8;flex-wrap:wrap;max-width:740px}
.shortcuts span{margin-right:12px}
kbd{font:500 20px/1.3 'Segoe UI',system-ui;border-radius:9px;background:#96cfff0a;box-shadow:0 2px 0 #80cbfc36;border:1px solid #93c9ff47;padding:8px 14px;color:#b7e3ff}
.preview{position:absolute;width:452px;height:879px;top:60px;right:154px;border-radius:25px;box-shadow:0 20px 90px #0008,0 0 0 8px #a3d4ff08}
.orbits{position:absolute;inset:0;width:100%;height:100%;z-index:-1}
.note{position:absolute;bottom:45px;left:126px;font-size:17px;letter-spacing:.045em;color:#87a4bd}`

const orbits = `<svg class="orbits" viewBox="0 0 1600 1000" fill="none">
<defs><linearGradient id="t"><stop stop-color="#00aeec" stop-opacity=".3"/><stop offset=".53" stop-color="#4ec2ff"/><stop offset="1" stop-color="#fb7299" stop-opacity=".28"/></linearGradient></defs>
<g transform="rotate(-23 917 570)" stroke="url(#t)">
${Array.from({ length: 14 }, (_, i) => '<ellipse cx="917" cy="570" rx="' + (904 + i * 14) + '" ry="' + (172 + 11 * i) + '" opacity="' + (i === 4 ? 0.85 : 0.1 + i * 0.014) + '" stroke-width="' + (i === 4 ? 2 : 1) + '"/>').join('')}
</g>
<g fill="#6ed4ff"><circle cx="883" cy="283" r="5"/><circle cx="566" cy="828" r="6"/></g>
<circle cx="1518" cy="438" r="5.5" fill="#fb7299"/>
</svg>`

const data = b => 'data:image/png;base64,' + b.toString('base64')
const saves = [
  { url: 'https://www.bilibili.com/video/BV1demo00001', title: '用几十行 SVG 画一座会呼吸的海岸线' },
  { url: 'https://search.bilibili.com/all?keyword=TypeScript+%E6%95%99%E7%A8%8B', title: 'TypeScript 教程' },
  { url: 'https://space.bilibili.com/946974', title: '折线实验室的个人空间' },
  { url: 'https://www.bilibili.com/video/BV1demo00002', title: '潮汐手记 · WebAudio 合成器从零实现' },
  { url: 'https://www.bilibili.com/bangumi/play/ep100001', title: '星辰编程指南 · 第一集' },
  { url: 'https://live.bilibili.com/100001', title: '像素散步 · 夜间写码直播间' }
]
const place = { kind: 'video', label: 'BV1demo00001', url: saves[0].url }
const screen = { width: 400, height: 778, dpr: 2 }
const screenshots = {}

try {
  const icon = await browser.newPage({ viewport: { width: 256, height: 256 } })
  await icon.setContent('<body style="margin:0">' + mark + '</body>')
  await icon.screenshot({ path: path.join(assets, 'icon.png'), omitBackground: true })
  await icon.close()

  async function videoPage(height) {
    const scene = await browser.newPage({ viewport: { width: 400, height }, deviceScaleFactor: 2 })
    const issues = []
    scene.on('pageerror', e => issues.push(e.message))
    await scene.setContent(await readFile(path.join(root, 'tests/fixtures/feed.html'), 'utf8'))
    assert.deepEqual(issues, [])
    const frame = (await scene.screenshot({ type: 'jpeg', quality: 96 })).toString('base64')
    await scene.close()
    return frame
  }

  async function shot(key, options, act) {
    const { page, errors, close } = await panel(browser, { ...screen, ...options })
    if (act) await act(page)
    await page.mouse.move(2, 2)
    await page.evaluate(() => document.activeElement?.blur())
    await page.waitForTimeout(160)
    screenshots[key] = data(await page.screenshot())
    assert.deepEqual(errors, [])
    await close()
  }

  const feed = { location: place, mockImage: await videoPage(screen.height - 89), saved: saves }
  await shot('start', {})
  await shot('video', feed)
  await shot('library', { ...feed, theme: 'light' }, page => page.locator('#library-btn').click())
  await shot('appearance', feed, async page => {
    await page.locator('#more').click()
    await page.locator('#menu [data-act="appearance"]').click()
    await page.locator('#brightness').fill('78')
  })
  await shot('focus', { ...feed, mockImage: await videoPage(screen.height) }, page => page.keyboard.press('Alt+f'))
  await shot('mask', feed, page => page.keyboard.press('Escape'))

  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  async function art(file, html) {
    await page.setContent('<!doctype html><meta charset="utf-8"><style>' + base + '</style><main>' + html + '</main>')
    await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
    const jpg = file.endsWith('.jpg')
    await page.screenshot({ path: path.join(assets, file), ...(jpg ? { quality: 95 } : {}) })
  }

  await art(
    'cover.jpg',
    orbits +
      `<section class="hero">
    <div class="brand">${mark} For Orca</div>
    <h1><span>Bilibili</span> <em>侧栏</em></h1>
    <div class="copy">登录同步动态，搜索 BV 直达播放。</div>
    <div class="shortcuts"><kbd>Alt W</kbd><span>网页全屏</span><kbd>Alt M</kbd><span>静音</span><kbd>Esc</kbd><span>隐藏暂停</span></div>
    </section><img class="screen preview" src="${screenshots.video}"><div class="note">非官方插件　·　演示视频与评论为虚构内容</div>`
  )

  async function montage(file, items, summary) {
    await art(
      file,
      '<div class="screens">' +
        items.map(([key, label]) => '<figure><figcaption>' + label + '</figcaption><img class="screen" src="' + screenshots[key] + '"></figure>').join('') +
        '</div><footer class="foot"><b>' +
        summary +
        '</b><span>Bilibili 侧栏　/　虚构演示内容</span></footer>'
    )
  }

  await montage(
    'browse.png',
    [
      ['start', '快速访问'],
      ['video', '播放视频'],
      ['library', '本机稍后看']
    ],
    '输入 BV 号、关键词或粘贴 B 站链接直达播放，星标保存至本机稍后看。'
  )
  await montage(
    'display.png',
    [
      ['appearance', '显示设置'],
      ['focus', '专注模式'],
      ['mask', '临时隐藏']
    ],
    'Alt + F 收起工具栏，Esc 立刻静音暂停并隐藏整个侧栏。'
  )
  console.log('Generated icon, cover and two screenshots.')
} finally {
  await browser.close()
}
