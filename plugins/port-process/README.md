# 端口进程管家（port-process）

查端口被谁占用、一键释放端口、找出关不掉的 node / python 进程、查看本机局域网 IP。

## 安装

打开工作台左下角的「工作区文件夹」，复制整个 `port-process` 文件夹进去，点「刷新」。升级旧版时，用新版替换同名插件文件夹。


> 当前兼容性：此目录收录本地已安装的 v0.2.1 插件源码。仓库当前宿主尚未提供本插件所需的全部 SDK 接口，复制安装后部分动作会失败。端口进程管家需要 `sdk.integer` 和 `sdk.system`（`connections`、`processList`、`protectReason`），以及宿主的 `input` 请求处理。

## 依赖

- Windows / macOS / Linux 版工作台 v0.2+；脚本使用工作台内置的 Node，无需另外安装 PowerShell 或 Node
- macOS 使用系统 lsof / netstat / ps；Linux 使用 /proc / ps；Windows 查询 TCP 和进程时使用系统自带 PowerShell 的 Get-NetTCPConnection / CIM（不依赖 Windows Forms）
- 不需要管理员权限；要结束管理员身份运行的进程时，需要以管理员身份运行工作台

## 按钮

| 按钮 | 做什么 | 会改变系统 |
|---|---|---|
| 🔌 常用开发端口 | 检查 3000、5173、8080、3306 等 12 个常用端口有没有被占用，以及被哪个进程占用 | 否 |
| 🔍 查某个端口 | 弹窗输入端口号，列出这个端口上的所有连接和对应的程序 | 否 |
| ⛔ 按端口结束进程 | 弹窗输入端口号，确认后结束正在监听它的进程，然后再查一次端口是否已释放 | **是** |
| 📋 开发相关进程 | 列出 node、python、java、dotnet 等进程的 PID、内存、启动时间和命令行 | 否 |
| 🗡 按 PID 结束进程 | 弹窗输入 PID，确认后结束这个进程 | **是** |
| 🌐 本机 IP 地址 | 列出各网卡的 IPv4 地址，说明局域网里的其他设备怎么访问你的开发服务器 | 否 |

会结束进程的按钮会列出目标并要求确认。按端口释放时，确认后会重新核对端口及进程身份。系统显示有监听但无法读取 PID 时，端口会标为占用。系统关键进程（System、csrss、lsass、svchost 等）、explorer 和工作台自身受保护，不能结束。

## 演示步骤

1. 在终端执行 `node -e "require('http').createServer().listen(3000)"`，占住 3000 端口
2. 点「常用开发端口」：3000 显示为被 node 占用
3. 点「按端口结束进程」，输入 3000：确认框显示 node 和它的 PID
4. 点「否」：输出 `（已取消）`，进程还在；再做一次，点「是」：输出 `[OK] 端口 3000 已释放`

## 跨平台入口

清单使用 `script: "scripts/actions.js"` 和 `args: ["动作id"]`。`scripts/*.ps1` 保留为旧 Windows 版本参考，当前入口不依赖 Windows Forms。插件仍可独立复制到工作台的工作区目录安装，需使用支持 SDK 的 v0.2+ 宿主。
