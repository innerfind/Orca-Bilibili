import type { OrcaWorkerApi } from 'orca/worker'
import { clamp } from './frames'

export function settings(values: Record<string, unknown> = {}) {
  const start = values.startPage
  const theme = values.pageTheme
  return {
    start:
      start === 'popular' || start === 'dynamic' || start === 'history' || start === 'watchlater' || start === 'resume'
        ? start
        : ('home' as const),
    theme: theme === 'auto' || theme === 'light' ? theme : ('dark' as const),
    zoom: clamp(values.zoom, 35, 120, 50),
    browser: typeof values.browserPath === 'string' ? values.browserPath.trim() : '',
    quality: clamp(values.frameQuality, 40, 95, 82),
    fps: clamp(values.maxFps, 2, 18, 15),
    idle: clamp(values.idleMinutes, 5, 240, 30) * 60_000
  } as const
}

export const readSettings = async (orca: OrcaWorkerApi) => settings(await orca.settings.get())
