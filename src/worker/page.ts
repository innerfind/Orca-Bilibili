import type { LinkNotice, LocationInfo, Navigation, Scheme } from '../protocol'
import { cleanTitle, destination, httpUrl, locationInfo, siteUrl } from '../routes'
import type { Browser } from './browser'
import type { CdpEvent, Send } from './pipe'

type Tab = { targetId: string; type: string; url: string; title: string; openerId?: string }
type Signals = {
  committed: () => void
  painted: () => void
  dirty: (id: number) => void
  changed: (info: LocationInfo, title: string) => void
  history: (back: boolean, forward: boolean) => void
  loading: (value: boolean) => void
  external: (link: LinkNotice) => void
  popup: (url: string) => void
  notice: (message: string) => void
  failed: (message: string) => void
}

export function networkMessage(raw: unknown): string {
  const code = String(raw).match(/ERR_[A-Z_0-9]+/)?.[0]
  if (code === 'ERR_HTTP_RESPONSE_CODE_FAILURE') return 'Bilibili 暂时拒绝了访问。请尝试专用登录窗口，或稍后再试。'
  if (code?.startsWith('ERR_CERT_')) return '浏览器无法验证 Bilibili 的证书，请检查网络和系统时间。'
  return '无法连接 Bilibili，请检查本机网络和浏览器的访问情况。' + (code ? '（' + code + '）' : '')
}

const MEDIA_COLLECT = `
  const list = [];
  const walk = root => {
    if (!root) return;
    for (const el of root.querySelectorAll('video, audio')) list.push(el);
    for (const host of root.querySelectorAll('*')) {
      if (host.shadowRoot) walk(host.shadowRoot);
      if (host.tagName === 'IFRAME') {
        try { if (host.contentDocument) walk(host.contentDocument); } catch {}
      }
    }
  };
  walk(document);
`

export class BiliPage {
  private browser: Browser
  private notify: Signals
  private target = ''
  private sid = ''
  private topFrame = ''
  private historyTimer?: ReturnType<typeof setTimeout>
  private closing = false
  private trusted = false
  private loader = ''
  private awaitPaint = false
  private paintTimer?: ReturnType<typeof setTimeout>
  private reloadTimer?: ReturnType<typeof setTimeout>
  private retried412 = { url: '', at: 0 }
  private previousPopup = { url: '', at: 0 }
  private historyCount = 0

  constructor(browser: Browser, notify: Signals) {
    this.browser = browser
    this.notify = notify
    this.browser.pipe.onClose = () => {
      if (!this.closing) notify.failed('浏览器已退出。若专用登录窗口仍开着，请先关闭它，再重新连接。')
    }
    this.browser.pipe.onEvent = event => {
      void this.event(event).catch(() => {
        if (!this.closing && event.method === 'Fetch.requestPaused') notify.failed('网页跳转中断，请重试。')
      })
    }
  }

  send: Send = (method, params, timeout) => this.browser.pipe.send(method, params, this.sid, timeout)
  get canShow(): boolean {
    return !this.closing && this.trusted && !this.awaitPaint
  }

  async attach(): Promise<void> {
    const pipe = this.browser.pipe
    const { targetInfos } = await pipe.send<{ targetInfos: Tab[] }>('Target.getTargets')
    const tab = targetInfos.find(t => t.type === 'page' && t.url === 'about:blank')
    this.target = tab?.targetId || (await pipe.send('Target.createTarget', { url: 'about:blank' })).targetId
    this.sid = (await pipe.send('Target.attachToTarget', { targetId: this.target, flatten: true })).sessionId
    await this.send('Page.enable')
    await this.send('Page.setLifecycleEventsEnabled', { enabled: true })
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true })
    this.topFrame = (await this.send('Page.getFrameTree')).frameTree.frame.id
    const { userAgent } = await pipe.send<{ userAgent: string }>('Browser.getVersion')
    await this.send('Emulation.setUserAgentOverride', {
      userAgent: userAgent.replace('HeadlessChrome/', 'Chrome/'),
      acceptLanguage: 'zh-CN,zh;q=0.9,en;q=0.8'
    })
    await this.send('Fetch.enable', { patterns: [{ urlPattern: '*', resourceType: 'Document', requestStage: 'Request' }] })
    await pipe.send('Browser.setDownloadBehavior', { behavior: 'deny' })
    await this.send('Page.setInterceptFileChooserDialog', { enabled: true }).catch(() => {})
    await pipe.send('Target.setDiscoverTargets', { discover: true })
    // Pause other top-level targets and close them; popups must never take over the stream.
    await pipe.send('Target.setAutoAttach', {
      autoAttach: true,
      waitForDebuggerOnStart: true,
      flatten: true,
      filter: [{ type: 'page' }, { exclude: true }]
    })
  }

  async setTheme(theme: Scheme): Promise<void> {
    await this.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] })
    await this.send('Emulation.setAutoDarkModeOverride', theme === 'dark' ? { enabled: true } : {}).catch(() => {})
  }

  async setSize(layout: { w: number; h: number; dpr: number }): Promise<void> {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width: layout.w,
      height: layout.h,
      deviceScaleFactor: layout.dpr,
      mobile: false
    })
  }

  async syncMedia(muted: boolean, pause: boolean): Promise<void> {
    if (this.closing || !this.sid) return
    await this.send(
      'Runtime.evaluate',
      {
        expression: `(() => { ${MEDIA_COLLECT} for (const m of list) { m.muted = ${muted ? 'true' : 'false'}; ${pause ? 'if (!m.paused) m.pause();' : ''} } })()`
      },
      1200
    )
  }

  async hasPlayingMedia(): Promise<boolean> {
    if (this.closing || !this.sid) return false
    const res = await this.send<{ result?: { value?: boolean } }>(
      'Runtime.evaluate',
      {
        expression: `(() => { ${MEDIA_COLLECT} return list.some(m => !m.paused && !m.ended && m.readyState >= 2); })()`,
        returnByValue: true
      },
      1200
    )
    return res?.result?.value === true
  }

  async toggleWebFullscreen(): Promise<boolean> {
    if (this.closing || !this.sid) return false
    const res = await this.send<{ result?: { value?: boolean } }>(
      'Runtime.evaluate',
      {
        expression: `(() => {
          const selectors = [
            '.bpx-player-ctrl-web',
            '.bilibili-player-video-web-fullscreen',
            '.bilibili-live-player-video-controller-web-fullscreen-btn button',
            '.bilibili-live-player-video-controller-web-fullscreen-btn',
            '[data-title="网页全屏"]',
            '[aria-label*="网页全屏"]'
          ];
          for (const sel of selectors) {
            const btn = document.querySelector(sel);
            if (btn instanceof HTMLElement) { btn.click(); return true; }
          }
          return false;
        })()`,
        returnByValue: true
      },
      1500
    )
    return res?.result?.value === true
  }

  async navigate(nav: Navigation): Promise<void> {
    switch (nav.action) {
      case 'go': {
        const url = destination(nav.url)
        const result = await this.send('Page.navigate', { url }, 25_000)
        if (result?.errorText && result.errorText !== 'net::ERR_ABORTED') throw new Error(networkMessage(result.errorText))
        break
      }
      case 'reload':
        await this.send('Page.reload')
        break
      case 'back':
      case 'forward': {
        const { entries, currentIndex } = await this.send('Page.getNavigationHistory')
        const entry = entries[currentIndex + (nav.action === 'back' ? -1 : 1)]
        if (entry && siteUrl(entry.url)) await this.send('Page.navigateToHistoryEntry', { entryId: entry.id })
        break
      }
      default:
        throw new Error('未知导航操作。')
    }
    this.refreshHistory()
  }

  private refreshHistory(): void {
    clearTimeout(this.historyTimer)
    const n = ++this.historyCount
    this.historyTimer = setTimeout(() => {
      void this.send('Page.getNavigationHistory')
        .then(({ entries, currentIndex }) => {
          if (this.closing || n !== this.historyCount) return
          this.notify.history(Boolean(siteUrl(entries[currentIndex - 1]?.url)), Boolean(siteUrl(entries[currentIndex + 1]?.url)))
        })
        .catch(() => {})
    }, 110)
  }

  private link(raw: unknown): void {
    const url = httpUrl(raw)
    if (this.closing || !url) return
    if (url.href === this.previousPopup.url && Date.now() - this.previousPopup.at < 1600) return
    this.previousPopup = { url: url.href, at: Date.now() }
    if (siteUrl(url.href)) {
      const place = locationInfo(url.href)
      if (place.url || place.kind === 'login') this.notify.popup(destination(url.href))
      else this.notify.notice('这个页面需要在 Bilibili 网页中直接打开。')
      return
    }
    // Never forward third-party OAuth callbacks to the system browser.
    const login =
      /^(?:open\.weixin\.qq\.com|graph\.qq\.com|api\.weibo\.com|accounts\.google\.com|appleid\.apple\.com)$/.test(url.hostname) ||
      /\/(?:oauth2?|authorize|signin)(?:\/|$)/i.test(url.pathname)
    this.notify.external({ url: login ? '' : url.href, login })
  }

  private see(url: string, title: string): void {
    if (this.closing || !siteUrl(url)) return
    if (/^出错啦!\s*-\s*bilibili\.com/i.test(title)) {
      if (this.retried412.url !== url || Date.now() - this.retried412.at > 15_000) {
        this.retried412 = { url, at: Date.now() }
        clearTimeout(this.reloadTimer)
        this.reloadTimer = setTimeout(() => {
          if (!this.closing) void this.send('Page.reload').catch(() => {})
        }, 450)
      }
      return
    }
    const place = locationInfo(url)
    this.notify.changed(place, cleanTitle(title, place))
    this.refreshHistory()
  }

  private painted(): void {
    if (!this.awaitPaint || this.closing || !this.trusted) return
    clearTimeout(this.paintTimer)
    this.awaitPaint = false
    this.notify.painted()
  }

  private afterPaint(ms: number): void {
    if (!this.awaitPaint || this.paintTimer) return
    const loader = this.loader
    this.paintTimer = setTimeout(() => {
      this.paintTimer = undefined
      if (this.closing || !this.awaitPaint || loader !== this.loader) return
      void this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'none', buttons: 0, x: 0, y: 0 })
        .catch(() => {})
        .finally(() => {
          if (this.closing || !this.awaitPaint || loader !== this.loader) return
          this.paintTimer = setTimeout(() => {
            this.paintTimer = undefined
            this.painted()
          }, 50)
        })
    }, ms)
  }

  private async event({ sessionId, method, params: p }: CdpEvent): Promise<void> {
    if (this.closing) return
    if (!sessionId) {
      if (method === 'Target.attachedToTarget' && p.targetInfo?.type === 'page') {
        if (p.targetInfo.targetId !== this.target) {
          if (p.targetInfo.openerId === this.target) this.link(p.targetInfo.url)
          await this.browser.pipe.send('Target.closeTarget', { targetId: p.targetInfo.targetId })
        } else if (p.waitingForDebugger) {
          await this.browser.pipe.send('Runtime.runIfWaitingForDebugger', {}, p.sessionId)
        }
      } else if (method === 'Target.targetInfoChanged' && p.targetInfo?.targetId === this.target) {
        this.see(p.targetInfo.url, p.targetInfo.title)
      } else if ((method === 'Target.targetDestroyed' || method === 'Target.targetCrashed') && p.targetId === this.target) {
        this.notify.failed('Bilibili 标签页已关闭，请重新打开。')
      }
      return
    }
    if (sessionId !== this.sid) return
    switch (method) {
      case 'Fetch.requestPaused': {
        // Top-level documents only. Embedded images, video streams, subframes and API requests stay under site control.
        const raw = p.request?.url
        const external = p.frameId === this.topFrame && !siteUrl(raw)
        if (external) this.link(raw)
        await this.send(
          external ? 'Fetch.failRequest' : 'Fetch.continueRequest',
          external ? { requestId: p.requestId, errorReason: 'Aborted' } : { requestId: p.requestId }
        )
        return
      }
      case 'Page.frameNavigated': {
        if (p.frame.parentId) return
        this.topFrame = p.frame.id
        this.trusted = !!siteUrl(p.frame.url)
        if (this.trusted) {
          this.loader = p.frame.loaderId
          this.awaitPaint = true
          clearTimeout(this.paintTimer)
          this.paintTimer = undefined
          this.notify.committed()
          this.see(p.frame.url, '')
          if (p.type === 'BackForwardCacheRestore') this.afterPaint(120)
        } else if (p.frame.url !== 'about:blank') {
          this.notify.failed(networkMessage(p.frame.url))
        }
        return
      }
      case 'Page.lifecycleEvent':
        if (p.frameId === this.topFrame && p.loaderId === this.loader && p.name === 'firstContentfulPaint') {
          this.afterPaint(260)
        }
        return
      case 'Page.navigatedWithinDocument':
        if (p.frameId === this.topFrame) this.see(p.url, '')
        return
      case 'Page.frameStartedLoading':
      case 'Page.frameStoppedLoading':
        if (p.frameId === this.topFrame) {
          this.notify.loading(method === 'Page.frameStartedLoading')
          if (this.awaitPaint && method === 'Page.frameStoppedLoading') this.afterPaint(280)
        }
        return
      case 'Page.screencastFrame':
        this.notify.dirty(p.sessionId)
        return
      case 'Page.windowOpen':
        this.link(p.url)
        return
      case 'Page.javascriptDialogOpening':
        await this.send('Page.handleJavaScriptDialog', { accept: false })
        this.notify.notice('已取消网页对话框。需要此操作时请使用浏览器。')
        return
      case 'Page.fileChooserOpened':
        this.notify.notice('侧栏不支持文件选择，请在系统浏览器操作。')
        return
    }
  }

  async stop(): Promise<void> {
    this.closing = true
    this.trusted = false
    clearTimeout(this.paintTimer)
    clearTimeout(this.historyTimer)
    clearTimeout(this.reloadTimer)
    await this.browser.stop()
  }
}
