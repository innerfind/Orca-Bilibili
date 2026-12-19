# 哔哩哔哩 Bilibili · 测试与打包

## 调试

运行时依赖只有 Orca 和支持 Chromium 调试管道的本机浏览器。开发环境使用 Node.js 24、npm、Orca CLI 和 Edge / Chrome。验证命令从仓库根目录执行。

```powershell
npm ci --ignore-scripts
npm run check
```

- `orca plugin validate .` 检查清单及素材。`orca plugin check .` 检查 Orca 支持的组件。这里采用 HTML 面板，另用 TypeScript 和浏览器测试检查面板。
- `orca plugin test .` 测试路由、媒体控制、管道、帧率与发送配额、输入取消、专用窗口生命周期等。真实浏览器离线用例使用临时目录，在浏览器内响应测试页面，不提交登录信息。
- `npm run test:panel` 用 Playwright Core 和模拟的 Orca 接口打开实际面板，覆盖窄栏、深浅主题、快捷键、静音与网页全屏、输入、收藏、错误恢复和隐藏，并检查发布清单与素材规格。可用 `$env:TEST_BROWSER` 指向可信浏览器的完整路径。
- `npm run smoke` 是可选的联网验证。它以临时配置访问 `bilibili.com` 的公开首页、视频播放页、搜索页和登录页面，无需账号，截图只写入本机 `.orca/smoke`。不要上传这些截图。
- `npm run demo` 使用本地虚构示例和实际面板生成 `assets/marketplace`，不读取 B 站账号和现有收藏。

开发加载用 `orca plugin dev load .`。读完权限提示后按本机输出批准，再运行 `orca plugin open local.bilibili-sidebar`。通过 `orca plugin logs local.bilibili-sidebar` 查看日志。调试结束后使用 `orca plugin dev request . bili.close` 和 `orca plugin dev unload .`。请不要同时运行开发版与已安装版，二者共用浏览器配置。

## 交付前检查

1. 在窄栏和宽栏打开首页。点击视频卡片播放，输入 BV 号、关键词与短链接，检查声音、静音（`Alt+M`）、网页全屏（`Alt+W`）、前进、后退和星标。
2. 验证 `Esc`（确认音视频立刻暂停静音）、`Ctrl+Alt+B`、专注模式及显示设置（主题、缩放、亮度、灰度）。
3. 账号相关测试由账号持有人在可信环境中进行，关注扫码登录、专用窗口退出后恢复、重开插件保留登录、动态与稍后再看。
4. 对齐 `orca-plugin.json`、`package.json` 和 `package-lock.json` 的版本。运行 `npm run check`，再运行 `npm run package`（需 PowerShell 7）。

## 发布到 Orca 社区目录

- 确定要发布的源码已提交到 Git 后，在该提交执行 `orca plugin release-entry .`。
- 在公开 GitHub 仓库设置 `orca-plugin` 主题，推送与清单版本相符的 `vX.Y.Z` 标签。
- 在 [Orca 目录状态页](https://orca.dev/plugins/innerfind/Orca-Bilibili) 核对 `innerfind.bilibili-sidebar` 的版本和检查结果。
