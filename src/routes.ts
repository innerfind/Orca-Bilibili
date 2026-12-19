import type { LocationInfo, LocationKind } from './protocol'

export const ROOT = 'https://www.bilibili.com'
export const PAGES = {
  home: ROOT + '/',
  popular: ROOT + '/v/popular/all',
  dynamic: 'https://t.bilibili.com/',
  history: ROOT + '/account/history',
  watchlater: ROOT + '/watchlater/',
  login: 'https://passport.bilibili.com/login'
}

const SITES = new Set([
  'www.bilibili.com',
  'bilibili.com',
  'm.bilibili.com',
  'search.bilibili.com',
  'space.bilibili.com',
  't.bilibili.com',
  'live.bilibili.com',
  'passport.bilibili.com',
  'account.bilibili.com',
  'member.bilibili.com',
  'message.bilibili.com',
  'b23.tv'
])

const BV_RE = /^bv([0-9A-Za-z]{10})$/i
const AV_RE = /^av(\d{1,12})$/i
const BANGUMI_RE = /^(ep|ss)(\d{1,12})$/i
const CV_RE = /^cv(\d{1,12})$/i
const BARE_HOST_RE = /^(?:(?:www|m|search|space|t|live|passport|account|member|message)\.)?bilibili\.com(?:[/?#]|$)|^b23\.tv(?:[/?#]|$)/i

/** For outward links, a person must still click Orca's own openExternal control. */
export function httpUrl(raw: unknown): URL | null {
  if (typeof raw !== 'string' || raw.length > 4096 || /[\x00-\x1f\x7f\\]/.test(raw)) return null
  try {
    const u = new URL(raw)
    return /^https?:$/.test(u.protocol) && !u.username && !u.password ? u : null
  } catch {
    return null
  }
}

export function siteUrl(raw: unknown): URL | null {
  const u = httpUrl(raw)
  return u && u.protocol === 'https:' && !u.port && SITES.has(u.hostname) ? u : null
}

const info = (kind: LocationKind, label: string, url = ''): LocationInfo => ({ kind, label, url })

function canonicalPart(u: URL): string {
  const p = Number(u.searchParams.get('p'))
  return Number.isInteger(p) && p >= 2 && p <= 9999 ? '?p=' + p : ''
}

function normalizeBv(token: string): string {
  const m = token.match(BV_RE)
  return m ? 'BV' + m[1] : token
}

/** Retain only the useful part of a Bilibili address. Strips tracking parameters and return URLs. */
export function locationInfo(raw: unknown): LocationInfo {
  const u = siteUrl(raw)
  if (!u) return info('other', 'Bilibili')
  const host = u.hostname
  const path = u.pathname.replace(/\/+$/, '') || '/'

  if (host === 'passport.bilibili.com') return info('login', '登录 B 站')
  if (host === 'message.bilibili.com' || host === 'member.bilibili.com') return info('private', 'Bilibili')
  if (host === 'account.bilibili.com') {
    if (path === '/account/history') return info('history', '历史记录', PAGES.history)
    return info('private', 'Bilibili')
  }

  if (host === 'b23.tv') {
    const seg = path.slice(1)
    if (BV_RE.test(seg)) {
      const bvid = normalizeBv(seg)
      return info('video', bvid, ROOT + '/video/' + bvid)
    }
    if (AV_RE.test(seg)) {
      const aid = 'av' + seg.slice(2)
      return info('video', aid, ROOT + '/video/' + aid)
    }
    if (BANGUMI_RE.test(seg)) {
      const id = seg.toLowerCase()
      return info('bangumi', id, ROOT + '/bangumi/play/' + id)
    }
    if (/^[0-9A-Za-z_-]{4,24}$/.test(seg)) {
      return info('short', '短链接 ' + seg, 'https://b23.tv/' + seg)
    }
    return info('other', 'Bilibili')
  }

  if (host === 't.bilibili.com') {
    const dyn = path.match(/^\/(\d{10,24})$/)
    if (dyn) return info('dynamic', '动态 ' + dyn[1], 'https://t.bilibili.com/' + dyn[1])
    return info('dynamic', '动态', PAGES.dynamic)
  }

  if (host === 'live.bilibili.com') {
    const room = path.match(/^\/(\d{1,12})$/)
    if (room) return info('live', '直播 ' + room[1], 'https://live.bilibili.com/' + room[1])
    if (path === '/') return info('live', '直播', 'https://live.bilibili.com/')
    return info('live', '直播', 'https://live.bilibili.com' + path)
  }

  if (host === 'space.bilibili.com') {
    const space = path.match(/^\/(\d{1,16})(?:\/(video|dynamic|lists|favlist))?$/)
    if (space) {
      const tab = space[2] ? '/' + space[2] : ''
      return info('space', 'UID ' + space[1], 'https://space.bilibili.com/' + space[1] + tab)
    }
    return info('other', 'Bilibili')
  }

  if (host === 'search.bilibili.com' || (host === 'm.bilibili.com' && path === '/search')) {
    const kw = (u.searchParams.get('keyword') ?? u.searchParams.get('q') ?? '').trim().slice(0, 500)
    if (!kw) return info('search', '搜索', 'https://search.bilibili.com/all')
    return info('search', kw.slice(0, 100), 'https://search.bilibili.com/all?' + new URLSearchParams({ keyword: kw }))
  }

  if (host === 'm.bilibili.com') {
    const mSpace = path.match(/^\/space\/(\d{1,16})$/)
    if (mSpace) return info('space', 'UID ' + mSpace[1], 'https://space.bilibili.com/' + mSpace[1])
  }

  if (path === '/') return info('home', '首页', PAGES.home)
  if (path === '/account/history') return info('history', '历史记录', PAGES.history)
  if (path === '/watchlater' || path.startsWith('/watchlater/')) return info('watchlater', '稍后再看', PAGES.watchlater)
  if (path.startsWith('/v/popular')) return info('popular', '热门', ROOT + path)

  const video = path.match(/^\/video\/(bv[0-9A-Za-z]{10}|av\d{1,12})(?:\/.*)?$/i)
  if (video) {
    const id = BV_RE.test(video[1]) ? normalizeBv(video[1]) : 'av' + video[1].slice(2)
    return info('video', id, ROOT + '/video/' + id + canonicalPart(u))
  }

  const bangumi = path.match(/^\/bangumi\/play\/((?:ep|ss)\d{1,12})(?:\/.*)?$/i)
  if (bangumi) {
    const id = bangumi[1].toLowerCase()
    return info('bangumi', id, ROOT + '/bangumi/play/' + id)
  }

  const cv = path.match(/^\/read\/(cv\d{1,12})$/i)
  if (cv) {
    const id = cv[1].toLowerCase()
    return info('read', id, ROOT + '/read/' + id)
  }

  const opus = path.match(/^\/opus\/(\d{10,24})$/)
  if (opus) return info('read', '专栏 ' + opus[1], ROOT + '/opus/' + opus[1])

  if (path.startsWith('/list/watchlater')) {
    const bvid = u.searchParams.get('bvid')
    if (bvid && BV_RE.test(bvid)) {
      const id = normalizeBv(bvid)
      return info('video', id, ROOT + '/video/' + id)
    }
    return info('watchlater', '稍后再看', PAGES.watchlater)
  }

  if (/^\/(?:v|anime|guochuang|movie|tv|documentary|variety|festival|cheese|blackboard|list)(?:\/|$)/.test(path)) {
    return info('other', 'Bilibili', ROOT + path)
  }

  return info('other', 'Bilibili')
}

export function canSave(place: LocationInfo): boolean {
  return ['video', 'bangumi', 'live', 'space', 'read', 'search'].includes(place.kind) && place.url.length > 0 && place.url.length <= 1800
}

export function savedUrl(raw: unknown): string {
  const place = locationInfo(raw)
  return canSave(place) ? place.url : ''
}

export function isVideoPlace(kind: LocationKind): boolean {
  return kind === 'video' || kind === 'bangumi' || kind === 'live'
}

/** Explicit toolbar navigation uses a closed set of destinations. Site-internal links still work on Bilibili. */
export function destination(raw: unknown): string {
  const place = locationInfo(raw)
  if (place.kind === 'login') return PAGES.login
  if (!place.url) throw Object.assign(new Error('请使用 Bilibili 视频、番剧、直播、空间或搜索链接。'), { code: 'invalid_params' })
  return place.url
}

export function quickOpen(value: string): string {
  const term = value.trim()
  if (!term) return PAGES.popular
  if (BV_RE.test(term)) return ROOT + '/video/' + normalizeBv(term)
  if (AV_RE.test(term)) return ROOT + '/video/av' + term.slice(2)
  if (BANGUMI_RE.test(term)) return ROOT + '/bangumi/play/' + term.toLowerCase()
  if (CV_RE.test(term)) return ROOT + '/read/' + term.toLowerCase()
  const uidMatch = term.match(/^(?:uid[:：\s]*|@)(\d{1,16})$/i)
  if (uidMatch) return 'https://space.bilibili.com/' + uidMatch[1]
  const liveMatch = term.match(/^live[:：\s]*(\d{1,12})$/i)
  if (liveMatch) return 'https://live.bilibili.com/' + liveMatch[1]
  if (BARE_HOST_RE.test(term)) return destination('https://' + term)
  if (/^(?:[a-z][\w+.-]*:\/|\/\/|javascript:|data:|file:|mailto:|blob:)/i.test(term)) {
    const u = httpUrl(term)
    if (u?.protocol === 'http:' && SITES.has(u.hostname) && !u.port) u.protocol = 'https:'
    if (!siteUrl(u?.href)) throw new Error('只支持 Bilibili 或 b23.tv 链接。也可以输入关键词或 BV 号搜索。')
    return destination(u!.href)
  }
  if (term.length > 500) throw new Error('搜索关键词请控制在 500 字以内。')
  return 'https://search.bilibili.com/all?' + new URLSearchParams({ keyword: term })
}

export function cleanTitle(title: unknown, place: LocationInfo): string {
  if (typeof title !== 'string' || !canSave(place) || /^(?:https?:|about:|bilibili\.com\/|出错啦)/i.test(title)) return ''
  return title
    .replace(/\s*[-_]\s*哔哩哔哩\s*[-_(（]*\s*(?:bilibili|哔哩哔哩视频|Bilibili)?\s*[)）]*\s*$/i, '')
    .replace(/\s*[-_]\s*哔哩哔哩直播.*$/i, '')
    .replace(/\s*[-_]\s*(?:的个人空间|个人主页|bilibili)\s*$/i, '')
    .replace(/[\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
}
