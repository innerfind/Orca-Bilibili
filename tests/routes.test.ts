import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { httpUrl, siteUrl, quickOpen, destination, locationInfo, savedUrl, cleanTitle, PAGES } from '../src/routes'
import { parseItems } from '../src/panel/library'
import { settings } from '../src/worker/settings'
import { metrics } from '../src/worker/frames'

test('快速输入区分 BV 号、av 号、番剧、UID、直播间和中文搜索', () => {
  assert.equal(quickOpen(' BV1GJ411x7h7 '), 'https://www.bilibili.com/video/BV1GJ411x7h7')
  assert.equal(quickOpen('bv1GJ411x7h7'), 'https://www.bilibili.com/video/BV1GJ411x7h7')
  assert.equal(quickOpen('AV170001'), 'https://www.bilibili.com/video/av170001')
  assert.equal(quickOpen('ep123456'), 'https://www.bilibili.com/bangumi/play/ep123456')
  assert.equal(quickOpen('SS98765'), 'https://www.bilibili.com/bangumi/play/ss98765')
  assert.equal(quickOpen('cv54321'), 'https://www.bilibili.com/read/cv54321')
  assert.equal(quickOpen('UID:946974'), 'https://space.bilibili.com/946974')
  assert.equal(quickOpen('@946974'), 'https://space.bilibili.com/946974')
  assert.equal(quickOpen('live:6'), 'https://live.bilibili.com/6')
  for (const term of ['TypeScript 教程', 'Orca 与 B站 + & ?', '2026 科技区', 'BV123']) {
    assert.equal(new URL(quickOpen(term)).searchParams.get('keyword'), term)
  }
  assert.equal(quickOpen('  '), PAGES.popular)
  assert.throws(() => quickOpen('a'.repeat(501)))
})

test('移动端、短链接和分享链接归一到桌面端并移除跟踪参数', () => {
  for (const input of [
    'www.bilibili.com/video/BV1GJ411x7h7/?spm_id_from=333.1007&vd_source=secret',
    'https://m.bilibili.com/video/BV1GJ411x7h7?share_source=copy_web&p=1',
    'http://bilibili.com/video/BV1GJ411x7h7#reply123',
    'b23.tv/BV1GJ411x7h7'
  ]) {
    assert.equal(quickOpen(input), 'https://www.bilibili.com/video/BV1GJ411x7h7', input)
  }
  assert.equal(
    quickOpen('https://www.bilibili.com/video/BV1GJ411x7h7?p=3&spm_id_from=333'),
    'https://www.bilibili.com/video/BV1GJ411x7h7?p=3'
  )
  assert.equal(quickOpen('https://b23.tv/xyz123'), 'https://b23.tv/xyz123')
  assert.equal(savedUrl('https://b23.tv/xyz123'), '')
  assert.equal(
    quickOpen('https://m.bilibili.com/search?keyword=TypeScript&from=h5'),
    'https://search.bilibili.com/all?keyword=TypeScript'
  )
  assert.equal(
    savedUrl('https://space.bilibili.com/946974/video?spm_id_from=333'),
    'https://space.bilibili.com/946974/video'
  )
  assert.equal(savedUrl('https://live.bilibili.com/6?broadcast_type=0'), 'https://live.bilibili.com/6')
})

test('阻止凭据地址、脚本、相似域名、非 HTTPS 和开放重定向', () => {
  for (const link of [
    'https://bilibili.com.evil.test/',
    'https://user:pass@www.bilibili.com/',
    'https://www.bilibili.com@evil.test/',
    'https://www.bilibili.com:8443/',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://fake.bilibili.com/',
    'https://www.bilibili.com\\@test/',
    'data:text/html,abc',
    '//www.bilibili.com/video/BV1GJ411x7h7',
    'https://www.bilibili.com./video/BV1GJ411x7h7'
  ]) {
    assert.equal(siteUrl(link), null, link)
    assert.throws(() => destination(link), link)
    assert.throws(() => quickOpen(link), link)
  }
  assert.equal(siteUrl('http://www.bilibili.com/'), null)
  assert.equal(httpUrl('https://guest@example.org/'), null)
  assert.equal(httpUrl('https://example.org/a')?.host, 'example.org')
  assert.throws(() => destination('https://www.bilibili.com/redirect?url=https://example.org/'))
})

test('敏感或个人页面不进入本机收藏或续看记录', () => {
  for (const url of [
    'https://passport.bilibili.com/login?gourl=secret',
    'https://message.bilibili.com/#/whisper',
    'https://account.bilibili.com/account/home',
    'https://member.bilibili.com/platform/home',
    'https://www.bilibili.com/account/history',
    'https://www.bilibili.com/watchlater/'
  ]) {
    const info = locationInfo(url)
    assert.equal(savedUrl(url), '', url)
    assert.equal(cleanTitle('private text', info), '', url)
  }
  assert.equal(destination('https://passport.bilibili.com/login?gourl=secret'), PAGES.login)
})

test('本机收藏过滤损坏记录、去重并清理标题后缀与双向控制符', () => {
  const good = {
    url: 'https://m.bilibili.com/video/BV1GJ411x7h7?vd_source=1',
    title: '测试视频\u202e_哔哩哔哩_bilibili'
  }
  assert.deepEqual(
    parseItems([
      null,
      {},
      { url: 'https://passport.bilibili.com/login' },
      good,
      good,
      { url: 'https://example.org' }
    ]),
    [{ url: 'https://www.bilibili.com/video/BV1GJ411x7h7', title: '测试视频' }]
  )
  assert.equal(
    parseItems(Array.from({ length: 90 }, (_, i) => ({ url: 'https://space.bilibili.com/' + (i + 1) }))).length,
    80
  )
})

test('异常配置收敛到合理范围，画面缩放保留宽高比和像素预算', () => {
  const prefs = settings({ zoom: 900, maxFps: 160, frameQuality: -5, idleMinutes: NaN, pageTheme: true })
  assert.equal(prefs.zoom, 120)
  assert.equal(prefs.fps, 18)
  assert.equal(prefs.quality, 40)
  assert.equal(prefs.idle, 30 * 60_000)
  assert.equal(prefs.theme, 'dark')
  for (const w of [260, 320, 400, 600, 1560]) {
    for (const zoom of [35, 50, 100, 120]) {
      const m = metrics({ w, h: 780, dpr: 2.5, scheme: 'dark' }, zoom)
      assert.ok(m.w >= 320)
      assert.ok(Math.abs((780 / w) * m.w - m.h) <= 1)
      assert.ok(m.w * m.h * m.dpr ** 2 <= 6_000_001)
    }
  }
})
