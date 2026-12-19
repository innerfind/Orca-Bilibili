import type { Disposable, OrcaWorkerApi } from 'orca/worker'
import { Session } from './session'

let session: Session | undefined
let handles: Disposable[] = []

export function register(orca: OrcaWorkerApi, current: Session): Disposable[] {
  const stop = () => current.close('后台浏览器已关闭，登录状态由浏览器保留。')
  return [
    orca.panels.handle('bili.open', input => current.open(input)),
    orca.panels.handle('bili.status', () => current.state),
    orca.panels.handle('bili.pulse', input => current.pulse(input?.wantFrame === true, input?.covered === true)),
    orca.panels.handle('bili.navigate', input => current.navigate(input)),
    orca.panels.handle('bili.resize', async input => {
      await current.resize(input)
      return null
    }),
    orca.panels.handle('bili.input', async input => {
      await current.input(input?.epoch, input?.events)
      return null
    }),
    orca.panels.handle('bili.close', stop),
    orca.panels.handle('bili.hide', input => current.hide(input?.hidden === true)),
    orca.panels.handle('bili.mute', input => current.setMute(input?.muted === true)),
    orca.panels.handle('bili.webFull', async () => {
      await current.toggleWebFullscreen()
      return null
    }),
    orca.panels.handle('bili.loginWindow', () => current.loginWindow()),
    orca.commands.register('biliSidebar.hide', async () => {
      await current.hide(!current.state.hidden)
    }),
    orca.commands.register('biliSidebar.mute', async () => {
      await current.setMute(!current.state.muted)
    }),
    orca.commands.register('biliSidebar.stop', async () => {
      await stop()
    }),
    orca.settings.onDidChange(() => {
      void current.updateSettings().catch(() => orca.log('无法应用显示设置，请重新打开侧栏。'))
    })
  ]
}

export default async function activate(orca: OrcaWorkerApi): Promise<void> {
  await deactivate()
  session = new Session(orca)
  handles = register(orca, session)
  session.announce()
}

export async function deactivate(): Promise<void> {
  for (const handle of handles) handle.dispose()
  handles = []
  const old = session
  session = undefined
  await old?.shutdown()
}
