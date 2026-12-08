# 本地工具插件 SDK 与验证

开发者面板和端口进程管家放在 `plugins/` 下，按各自 README 复制安装。宿主需要同时更新本次提交的 `lib/` 文件，重新启动后生效。

## SDK 接口

- `capture(command, args, { cwd })` 同步返回 stdout，缺少命令和非零退出时抛出包含原因的错误。
- `run(command, args, { cwd })` 返回 Promise，输出沿插件 stdout/stderr 实时传到工作台。子进程继承插件进程组，工作台停止动作时一并回收。
- `integer(message, min, max)` 调用宿主输入框，拒绝空白、小数及越界值，取消返回 null。
- `request('input', {title, message, defaultValue})` 返回文本或 null。输入框通过独立沙箱窗口显示，关闭、取消及动作被停止均会回收窗口。
- `request('file', {title, filters, defaultPath})` 弹出选择文件窗口，返回完整路径或 null。`request('trash', {path})` 把文件移到系统废纸篓，可恢复。
- `request('notify', {title, body})` 弹系统通知，系统不允许时依次改用 macOS 脚本通知、弹窗口。
- manifest 的 `"background": {"script", "args", "everyMinutes"}` 声明后台任务：工作台开着时按间隔运行（至少 15 分钟），只对用过的插件（数据目录已存在）生效，期间只能调用 `notify`，单次最长 5 分钟。
- `request('editor', {cwd})` 打开 VS Code。`request('terminal', {cwd})` 在指定目录打开系统终端。目录不存在和程序缺失会向插件返回错误。
- `system.connections()` 查询 TCP 连接，提供 port、pid、state、local 和 remote。无法识别拥有者的监听端口仍记为占用。
- `system.processList()` 查询 PID、父 PID、名称、路径、启动标识、内存和命令行。
- `system.protectReason(process, table)` 返回禁止结束的原因。保护系统关键进程、宿主、插件自身及祖先进程和 Electron 运行时，拒绝身份信息不完整的目标。端口插件在确认后重新核对监听者、PID、启动标识与路径，再发送终止信号。

macOS 使用 ps/lsof/netstat，Linux 使用 ps 与 /proc，Windows 使用系统 PowerShell 的 CIM/Get-NetTCPConnection。Windows 包管理器 .cmd 入口由 cmd.exe 启动并转义参数。编辑器/终端使用系统程序，缺少工具时显示错误。

## 自动验证

```sh
npm run test:local-tools
npm run test:electron:local-tools
npm run test:moments
npm run test:electron:moments
```

第一组使用临时目录、临时 Git 仓库和本地 bare 远端验证选择项目、概况、状态、历史、安装依赖、运行测试、提交取消/拒绝/确认、推送取消/确认、快进拉取、缺失项目和命令失败。测试仅结束自己启动的服务和进程，并检查释放端口。Unix 进程组停止测试覆盖 npm 及后代服务器。

Windows 和 Linux 查询适配器另有模拟输出测试，覆盖 Windows 单条对象及监听者解析、Linux inode 到 PID 映射和不可见拥有者。模拟通过并不代表完成 Windows/Linux 实机验证。

第二组在真实 Electron 宿主和临时用户目录中验证工作区装载、脚本执行、事件回传、文件夹选择、Git 状态及提交，以及输入框的提交、空值重试、非法数字重试、取消和关闭。动作停止时未完成的输入框应关闭。

朋友圈助手两组回归验证既有 SDK 调用保持兼容。

## 手工验收

1. 选择包含中文和空格的项目目录，确认概况、状态和历史可读。
2. 点击打开文件管理器、VS Code 和终端，确认均定位到该目录。未安装 VS Code/终端时应看到明确错误。
3. 在临时项目运行开发服务器，看到日志后点击停止，确认服务器退出、端口释放。
4. 修改临时文件，提交说明输入框中分别取消、关闭、确认，再查看 Git 历史。只在一次性仓库测试推送。
5. 启动专用测试服务，按端口和 PID 查询，先取消结束确认，确认服务仍在，再确认结束，检查端口释放。不要选择日常工作进程。
6. 查询工作台自身 PID，验证结束操作被拒绝。输入无效端口、PID，验证重试和取消。

本次 macOS 自动验证通过。Windows/Linux 完整实机操作、Windows taskkill 进程树回收，以及 Windows/Linux 编辑器和终端启动仍需相应环境验收。macOS VS Code 和 Terminal 已通过系统 open 命令实测启动。旧 `test/run-all.js` 在本机有 5 个套件失败，原始 main 同样失败，包含 Windows 专用用例，与本次 SDK 补齐无关。
