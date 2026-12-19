# <img src="assets/marketplace/icon.png" width="38" height="38" alt="" align="absmiddle" /> 哔哩哔哩 Bilibili · Orca Bilibili

在 Orca 右侧边栏刷 B 站（哔哩哔哩 / Bilibili），直接登录账号、播放视频、看弹幕、搜索 BV 号、本机收藏稍后看、切换网页全屏与静音，看累了按 `Esc` 一键隐藏并暂停静音。非官方、免费、开源，与上海宽娱数码科技有限公司及 Orca 官方无隶属关系。

**[v0.1.0](https://github.com/innerfind/Orca-Bilibili/tree/v0.1.0)** · [Orca 社区目录状态](https://orca.dev/plugins/innerfind/Orca-Bilibili) · [安装](#安装) · [快捷键与显示](#快捷键与显示) · [工作原理和隐私](#工作原理和隐私) · [MIT](LICENSE)

![在 Orca 侧栏播放演示视频，图中为虚构演示内容](assets/marketplace/cover.jpg)

## 安装

需要 Orca **1.4.291 或更新版本**、本机可用的 Edge 或 Chrome，以及能访问 [bilibili.com](https://www.bilibili.com) 的网络。无需配置浏览器调试端口。已在 Windows 11、Orca 1.4.308 和 Edge 上验证访客浏览与视频播放。其他平台有浏览器路径探测，尚未实机验证。

在已运行 Orca 的电脑上执行以下命令，从 GitHub 安装固定版本。

```sh
orca plugin install innerfind/Orca-Bilibili@v0.1.0
```

核对发布者 `innerfind`、仓库 `innerfind/Orca-Bilibili` 和权限，确认信任后执行 Orca 返回的带 `--approve` 的完整命令。这个插件会以当前系统用户权限启动本机浏览器，详情见[工作原理和隐私](#工作原理和隐私)。安装成功后，点击右侧的 **Bilibili** 图标，或运行 `orca plugin open innerfind.bilibili-sidebar`。

> 如果已经从本地目录安装过，请先关闭后台浏览器并停用 `local.bilibili-sidebar`。两个版本共用浏览器配置，插件设置与本机稍后看各自独立。

## 第一次打开

1. 点击右侧栏的 **Bilibili**。首次启动会打开 B 站推荐首页，可直接浏览热门或搜索、播放视频。
2. 点击 **… → 登录 B 站** 可在侧栏打开 B 站登录页，支持手机哔哩哔哩客户端 **扫码登录**、账号密码或短信登录。如遇滑块验证或微信/QQ/微博第三方登录，可点击底部提示或 **… → 用专用窗口登录**，在独立桌面窗口完成登录后关闭窗口，侧栏会自动恢复。
3. 看视频时点顶栏星标加入本机 **稍后看**（最多 80 条），与 B 站账号里的 **稍后再看** 分开保存、互不改动。
4. 在视频、番剧或直播页面点击顶栏 **网页全屏** 按钮（或 `Alt+W`），可让播放器铺满整个侧栏区域；点击 **静音** 按钮（或 `Alt+M`）可随时静音/取消静音。

## 搜索栏怎么用

| 输入后按 Enter | 去哪里 |
| --- | --- |
| `BV1GJ411x7h7` 或 `av170001` | 直达对应视频播放页 |
| `ep123456` / `ss12345` / `cv54321` | 直达番剧、剧集或专栏 |
| `UID:946974` 或 `@946974` | 打开 UP 主个人空间 |
| `live:6` | 打开对应直播间 |
| 粘贴 `bilibili.com`、`m.bilibili.com` 或 `b23.tv` 链接 | 自动转为桌面端播放页并清理分享跟踪参数 |
| `TypeScript 教程` 等任意关键词 | B 站全站搜索 |
| 留空 | 打开全站热门 |

![快速访问、视频播放与本机稍后看，图中为虚构演示内容](assets/marketplace/browse.png)

## 快捷键与显示

| 快捷键 | 作用 |
| --- | --- |
| `Alt+K` | 聚焦搜索栏 |
| `Alt+←` / `Alt+→` | 后退 / 前进 |
| `Alt+R` | 刷新网页 |
| `Alt+S` | 添加或移除本机稍后看 |
| `Alt+W` | 切换视频网页全屏（视频 / 番剧 / 直播页可用） |
| `Alt+M` | 静音 / 取消静音 |
| `Alt+F` | 进入或退出专注模式，右上角也可退出 |
| `Esc` | 临时隐藏 / 恢复侧栏（隐藏时**立刻暂停并静音**所有音视频） |
| `Shift+Esc` | 把 Esc 传给 B 站网页，如退出网页全屏或关闭网页弹窗 |
| `Ctrl+Alt+B` | Orca 内的隐藏 / 恢复命令 |

单击视频画面后可使用 B 站网页自带快捷键（如空格暂停/播放、方向键快进退或调音量、中文输入发弹幕等），按 `Shift+Tab` 可将焦点移回工具栏。

在 **… → 显示设置** 中调整网页配色（默认自动暗黑，视频画面、封面和二维码保持原色）、网页缩放（35%–120%，默认 50% 以完整容纳桌面端 B 站页面）、亮度和灰度。Orca 插件设置还可选择启动页面、隐藏时的示例代码 / 模拟日志 / 空白、画质、最高帧率（默认 15 fps，最高 18 fps）、闲置自动关闭时间和浏览器路径。正在播放视频时不会因闲置而中断，暂停且无操作达到设定时长后再自动关闭后台浏览器。

![显示设置、专注模式与临时隐藏，图中为虚构演示内容](assets/marketplace/display.png)

## 本地安装、停止与卸载

从 ZIP 安装时，先解压，进入包含 `orca-plugin.json` 的目录。在已运行 Orca 的本机终端执行下列命令。使用源码目录也一样，运行插件无需 `npm install`。

```powershell
orca plugin install .
```

核对 Orca 列出的权限、插件名和版本，信任后执行它返回的带 `--approve` 的完整命令。指纹会随文件变化，不要使用别的包的指纹。安装后可以从界面打开，或执行 `orca plugin open local.bilibili-sidebar`。

选择 **… → 关闭后台浏览器** 可以立即停止浏览。卸载 GitHub 或社区目录版可执行 `orca plugin uninstall innerfind.bilibili-sidebar`，卸载本地版可执行 `orca plugin uninstall local.bilibili-sidebar`。卸载不负责删除独立浏览器配置。如需清除本机登录状态，先在 B 站退出账号并关闭专用窗口和后台浏览器，再按需删除下表中 **OrcaBilibili 的专用目录**。请勿删除日常浏览器的配置。

## 工作原理和隐私

- 插件使用 Orca 的 `trusted-worker`。它以当前系统用户的权限运行独立 Node.js 进程，启动本机浏览器。清单另声明 `storage:own` 和 `settings:own`。代码不读取工作区、终端内容或日常浏览器配置。仅将浏览器路径指向自己信任的程序。
- 侧栏通过本地管道连接专用浏览器，接收网页画面并转发鼠标、键盘和粘贴输入。**直接在侧栏输入的内容会经过插件进程**。专用登录窗口不通过该管道传输画面或输入。插件不记录密码、按键、Cookie 或网页截图，不使用第三方中转、私有接口或统计服务。网页本身仍会与 Bilibili 及其加载的服务通信。
- 专用配置由浏览器管理，可能保存 Cookie、会话、缓存、历史等。同一系统用户下，此插件的不同安装来源共用该专用目录，一次只运行一个版本。普通浏览器、系统浏览器打开的外链和专用目录不共享登录状态。
- 插件存储会保留主动加星的标题与精简链接。选择 **继续上次浏览** 时会额外保存最近一条可收藏链接，可能包含搜索词。改为其他启动页会清除这条续看记录。登录、私信、观看历史和稍后再看地址不加入本机收藏或续看。

| 系统 | 专用浏览器目录 |
| --- | --- |
| Windows | `%LOCALAPPDATA%\OrcaBilibili\browser-profile` |
| macOS | `~/Library/Application Support/OrcaBilibili/browser-profile` |
| Linux | `$XDG_DATA_HOME/OrcaBilibili/browser-profile`，未设置时为 `~/.local/share/OrcaBilibili/browser-profile` |

## 常见问题

- **网页打不开**　先在本机 Edge 或 Chrome 访问 `www.bilibili.com`。此插件使用本机网络。若提示未找到浏览器，在插件设置中填入可执行文件绝对路径，再关闭并重开后台浏览器。
- **登录扫码失效、滑块验证或第三方登录**　可在 **… → 用专用窗口登录** 中使用桌面浏览器窗口完成验证与登录。完成后关闭该专用窗口的所有标签页，侧栏会自动重新连接。
- **画面太宽或字体较小**　桌面端 B 站默认宽度约 1100 像素。可在 **… → 显示设置** 调整网页缩放（如调至 40% 查看完整双栏，或拉宽侧栏），看视频时建议按 `Alt+W` 开启网页全屏并可适当放大缩放。
- **视频有声音没画面或卡顿**　在插件设置中可适当调整帧率与画质。使用 Edge 通常拥有更完善的 H.264 / HEVC / AAC 硬件解码支持。侧栏不支持文件上传与下载。

## 开发

使用 Node.js 24、Orca CLI 和本机浏览器。`npm ci` 安装的工具只用于开发。`npm run check` 会校验清单、生成 Orca 类型、检查 TypeScript、运行离线逻辑、真实浏览器管道和面板界面测试。`npm run smoke` 另行以临时配置访问 Bilibili 公开页面并验证视频播放，不登录或发送弹幕。更多步骤见[测试与打包](docs/release.md)。

架构参考 [innerfind/Orca-X 0.1.0](https://github.com/innerfind/Orca-X) 与 [innerfind/Orca-Weread 0.2.1](https://github.com/innerfind/Orca-Weread)，保留原项目的 MIT 声明。示意图中的视频、评论和收藏组合均为虚构演示内容，运行时读取实际的 Bilibili 网页。

[MIT 许可证](LICENSE)
