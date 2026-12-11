# 可插件化工作台（Plugin Workbench）—— Practice 1–7 答辩材料

> 依据：课程 ppt（1.Overview、2.Requirements、3.UML、4.Software Design、5.Software Process、6.Scrum、7.Software Testing、8.Managing Software Project、9.Black-box、10.White-box、11.Agile Testing、12.CMMI）+ 项目真实状态。
> 对应版本：v0.2.0（分支 `codex/plugin-store`，2026-12-10 的工作区）。
> 数据口径：标【实测】的数字是 2026-12-10 在 macOS + Node v26 上实际跑出的结果；标【估算】的是计划口径，需由团队按真实工时校正。
>
> 重要提醒：`docs/软件工程实验-Part1-需求分析报告.md` 和 `docs/软件测试设计与执行报告.md` 写于 v0.1 时期（10–11 月）。当时"导入按钮""插件市场/流水线/自定义 UI 不在范围内"等表述已经过时。本文按现在的 v0.2.0 更新，答辩以本文为准。

---

## 目录

- [Practice 1 需求分析](#practice-1-需求分析)
- [Practice 2 软件设计](#practice-2-软件设计)
- [Practice 3 敏捷开发（Scrum）](#practice-3-敏捷开发scrum)
- [Practice 4 项目管理](#practice-4-项目管理)
- [Practice 5 测试计划与等价类用例](#practice-5-测试计划与等价类用例)
- [Practice 6 & 7 黑盒、白盒、集成测试与 CMMI](#practice-6--7-黑盒白盒集成测试与-cmmi)

---

# Practice 1 需求分析

> ppt 依据：2.Requirements（Lethbridge Ch.4）—— 领域分析、问题定义与范围、需求类型（功能/质量/平台/过程）、用例（A–H 格式、include/extend/generalization）、需求获取技术、需求评审与变更管理。

## Task 1 确认题目类型（Research / System / Games）

**题目：可插件化工作台 Plugin Workbench —— 一个用户可自定义、一键执行、可打包分享、可从商店安装插件的跨平台桌面工作台。**

**类型：System（系统类）。** 判断依据：

| 判断维度 | 本项目情况 | 结论 |
| --- | --- | --- |
| 交付物 | 可安装、可运行的桌面软件（Electron 45；Windows NSIS、macOS dmg/zip、Linux AppImage/deb） | 是软件系统，不是研究报告 |
| 是否有"研究问题 + 实验结论" | 没有。目标是解决用户实际问题（ppt 中的 *problem statement*） | 不是 Research |
| 是否以娱乐/关卡/玩法为核心 | 没有。桌宠、装饰只是辅助功能 | 不是 Games |
| 系统特征 | 有界面层、执行引擎、自定义数据格式（`manifest.json` 工作区包）、安全边界、商店与安装器、调度器、测试与 CI | 典型的平台型应用 |

按 ppt 1.Overview 的项目分类，本项目是：
- **Green-field（全新开发）**：从 v0.1 起步，没有遗留系统。
- **Framework / component-based（框架型）**：工作台本身是"框架 + 插件"，49 个内置插件和 75 项商店条目都是在框架上扩展出来的。
- **Evolutionary / Enhancement（演进型）**：v0.1 → v0.2 持续增加功能，属于 ppt 中的 enhancement。

## Task 2 客户的问题与项目范围

### 2.1 客户是谁（Customers and users）

| 类型 | 人群 | 关心什么 |
| --- | --- | --- |
| 主要用户 | 开发者、计算机专业学生 | 常用脚本一键执行，能看到输出；端口/进程/Git 等开发杂事集中处理 |
| 次要用户 | 普通办公/学习用户 | 不会命令行也能用好用的开源工具（PDF、视频下载、语音转文字、记账等） |
| 插件作者 | 会写脚本的同学/开发者 | 用一个 `manifest.json` 就把脚本做成可分享的插件 |
| 客户（课程视角） | 任课老师 / 助教 | 系统完整、过程规范、文档可验证 |

### 2.2 问题陈述（Problem statement）

> 技术用户的日常操作以脚本、命令行和零散小工具的形式存在：**没有统一入口、执行没有反馈、无法成套迁移与分享**。大量好用的开源工具又因为要装 Python/Node/依赖、要敲命令，把普通用户挡在门外；重复性操作（定时备份、监听下载文件夹）还需要人一直盯着。现有图形化工具要么不能自定义功能，要么只能解决其中一部分。
> 因此，本项目构建一个**用户可自定义、一键执行、可分享、可从商店一键安装并能自动运行**的桌面工作台。

具体痛点：

| 编号 | 痛点 | 体现 |
| --- | --- | --- |
| P1 | 入口分散 | 快捷方式、bat/ps1/sh 脚本、终端命令散落各处，每次都要找路径、记命令 |
| P2 | 执行无反馈 | 双击脚本时黑窗一闪而过，看不到输出，也不知道成功没有 |
| P3 | 无法迁移 | 换电脑、重装系统后，整套个人工作流要重建 |
| P4 | 无法分享 | 想把"我的一套操作"给同学，只能口头讲或者发一堆零散文件 |
| P5 | 门槛高 | 非技术用户不会写命令，不会配置 Python 环境 |
| P6 | 工具不可定制 | 现有图形化工具的功能是写死的，用户不能自己加按钮 |
| P7 | 开源工具难装 | yt-dlp、whisper.cpp 这类工具需要下载二进制、配依赖、记参数 |
| P8 | 重复操作要人盯 | 定时、监听文件夹、周期检查这些事没人自动化 |

### 2.3 项目范围（Scope）

ppt 强调要先定范围、必要时缩小范围（*narrow the scope*）。本项目的范围随迭代演进如下：

**范围内（In scope）**

| 编号 | 范围项 | 状态 |
| --- | --- | --- |
| S1 | 工作区包格式 `manifest.json`：插件 = 文件夹 + 清单 | 已完成 |
| S2 | 按清单渲染动作按钮，本机执行，实时输出，状态与用时 | 已完成 |
| S3 | 停止单个/全部动作，结束整个进程树，防止重复运行 | 已完成 |
| S4 | 工作区管理：创建、手动复制安装、卸载、导出 | 已完成 |
| S5 | 脚本型动作 + 插件 SDK（输入框、选文件、确认、通知、回收站、打开终端/编辑器） | 已完成 |
| S6 | 插件自定义界面（沙箱 iframe）与网页型插件（webview） | 已完成 |
| S7 | 插件商店：75 项目录、5 大类、一键原子安装、便携运行时 | 已完成 |
| S8 | 主页（待办、任务记录、热榜、音乐、收件箱）、命令面板、桌宠、装饰、中英双语、深浅色 | 已完成（当前冲刺，尚未合入 main） |
| S9 | 流水线、自动任务、后台任务、通知 | 已完成（当前冲刺，尚未合入 main） |
| S10 | AI：接入 Claude/OpenAI 兼容接口；Splugin 一句话找插件、从 GitHub 检查适配并安装 | 部分完成（本地模型只覆盖 search / clarify） |
| S11 | Windows / macOS / Linux 三平台 | 已完成，CI 矩阵验证 |
| S12 | 应用门户（MUST/Moodle 等登录页内嵌） | 已完成 |

**范围外（Out of scope）**

| 编号 | 不做的事 | 原因 |
| --- | --- | --- |
| N1 | 账号体系与云同步 | 涉及服务器与隐私，超出课程周期 |
| N2 | 付费插件市场、开发者上架审核后台 | 商店目录由团队维护，不做在线后台 |
| N3 | 移动端 | 核心价值是"执行本机命令"，手机上无意义 |
| N4 | 远程多机执行 | 安全风险大，只在本机执行 |
| N5 | 插件代码签名与自动安全扫描 | 列入未来计划；目前靠"执行前展示命令 + 用户确认 + 沙箱"控制风险 |
| N6 | 工作台关闭时仍运行的系统级定时任务 | 自动任务只在工作台开着时生效，避免注册系统服务 |

**范围变更说明**（ppt：需求会变，要管理变更）：v0.1 时 N1"插件市场"、N3"流水线/定时"、N4"自定义 UI"都写在范围外。到 v0.2，经 PO 按用户反馈重新排序，它们进入了范围。这是一次有记录的需求变更，详见 Task 6 的 6.4 节。

## Task 3 背景（按 ppt 的 Domain Analysis 文档结构 A–H）

**A. 引言**：开发者每天大量操作是"跑脚本"，比如启动服务、拉代码、清端口、转格式、备份。普通用户则越来越依赖开源小工具。两类人都缺一个"把操作集中起来、一键执行、可分享"的平台。

**B. 术语表（Glossary）**

| 术语 | 含义 |
| --- | --- |
| 工作区 / 插件 / 工作区包 | 一个含 `manifest.json` 的文件夹，定义一组动作，可选带界面 |
| 动作（Action） | 清单中的一个按钮：`command`（shell 命令）或 `script`（Node 脚本） |
| 清单（Manifest） | 描述插件的 JSON：name、icon、actions、permissions、ui、background 等 |
| 运行目录（cwd） | 动作执行时的工作目录，默认是插件包目录 |
| 插件 SDK | 脚本动作可调用的宿主能力（输入、选文件、通知……） |
| 流水线（Pipeline） | 按 accepts/produces 类型把多个动作串起来 |
| 自动任务（Automation） | 由时间、间隔、文件夹或启动事件触发的动作 |
| 便携运行时 | 按需下载、经 SHA-256 校验的 Python 或上游程序 |

**C. 领域常识**：跨平台进程管理（Windows 用 `taskkill /T /F`，Unix 结束进程组）；Windows 控制台编码问题（需 `chcp 65001` 才能正确显示中文）；Electron 的安全模型（主进程 / 渲染进程 / preload）。

**D. 客户与用户**：见 Task 2.1。

**E. 环境**：Windows 10/11 为主，兼顾 macOS 15 与 Ubuntu 24.04；Node ≥ 22.12；用户可能离线；路径可能含中文、空格、`&`。

**F. 任务与流程**（用户现在怎么做）：打开资源管理器 → 找脚本 → 双击或复制命令到终端 → 盯着输出 → 出错后搜索 → 换电脑后全部重做。

**G. 竞品（Competing software）**

| 竞品 | 能做的 | 缺的 |
| --- | --- | --- |
| 桌面快捷方式 / 批处理脚本 | 灵活 | 没有统一入口，没有反馈，不好分享 |
| Make / npm scripts | 命令集中 | 没有界面，只对单个项目有效 |
| VS Code Tasks / 扩展 | 编辑器内执行 | 被困在编辑器里，普通用户用不上 |
| Raycast / Alfred / uTools | 启动器 + 插件 | 没有"整套工作流打包带走"的概念，部分只支持单一平台 |
| Stream Deck | 实体按钮触发 | 要买硬件，配置不便分享 |
| n8n / Zapier | 流程自动化 | 面向云服务与数据流，不擅长本机命令 |
| AI 应用一键安装器（如 Pinokio） | 一键装 AI 应用 | 只做安装，不做日常动作、流水线、自动化 |

**本项目的差异点**：把"**可导入/可分享的一整套功能（工作区包）+ 点一下就执行本机命令并实时看到输出 + 商店一键安装开源工具 + 自动化**"这几件事放在一个平台里。

**H. 与其它领域的相似性**：类似浏览器扩展体系（清单 + 权限 + 沙箱）和 IDE 的任务系统。我们借鉴了浏览器扩展"清单声明 + 沙箱隔离"的做法。

## Task 4 功能需求与非功能需求

> ppt：需求分为 **Functional**、**Quality**（usability、efficiency、reliability、maintainability、reusability）、**Platform**、**Process** 四类。质量需求必须**可验证（verifiable）**，所以每条 NFR 都给出指标和验证方法。

### 4.1 功能需求（FR，按 MoSCoW 排优先级）

| 编号 | 功能需求 | 优先级 | 状态 |
| --- | --- | --- | --- |
| FR-1 | 扫描并列出工作区：内置 `plugins/` 和用户工作区目录；非法清单跳过并提示，不影响其他插件 | Must | ✅ |
| FR-2 | 按清单渲染动作卡片，按钮上显示将要执行的命令；按 `platforms` 隐藏不适用当前系统的动作 | Must | ✅ |
| FR-3 | 执行命令型动作：spawn 执行，实时回显 stdout/stderr；状态为 就绪/运行中/成功/失败/已停止，并显示用时 | Must | ✅ |
| FR-4 | 执行脚本型动作：Node 脚本 + SDK，可请求输入框、选文件、确认、通知、移入回收站、打开编辑器或终端 | Must | ✅ |
| FR-5 | 停止单个/全部动作，结束整个进程树；同一动作正在运行时拒绝重复启动 | Must | ✅ |
| FR-6 | 工作区管理：新建工作区、打开工作区文件夹（手动复制安装）、卸载（先停进程再删）、导出 | Must | ✅ |
| FR-7 | 插件商店：75 项目录，按 AI 智能体 / 开发 / 办公 / 生活 / 界面背景 5 类浏览；搜索、分类、排序、筛选（本地可用、网页预览、零依赖、已安装）；一键安装，失败自动回滚 | Should | ✅ |
| FR-8 | 便携运行时：插件需要的 Python 或上游程序按需下载并做 SHA-256 校验，用户无需自装 | Should | ✅ |
| FR-9 | 插件自定义界面：`ui.entry` 在沙箱 iframe 中加载，通过 postMessage 协议与宿主通信；网页型插件用 webview 打开 | Should | ✅ |
| FR-10 | 主页：待办、任务记录与产物、热榜、音乐、收件箱、桌宠入口 | Could | ✅ |
| FR-11 | 流水线：按动作的 accepts/produces 类型串联多个动作，有规则式规划器 | Could | ✅ |
| FR-12 | 自动任务：每日定时 / 间隔（5 分钟–7 天）/ 文件夹出现新文件 / 打开工作台时触发；排队执行（上限 20），完成后通知，可补跑错过的任务 | Could | ✅ |
| FR-13 | 后台任务：插件声明的周期检查，间隔 ≥ 15 分钟，单次 ≤ 5 分钟，只发通知 | Could | ✅ |
| FR-14 | 通知：动作或任务完成、失败时发系统通知 | Could | ✅ |
| FR-15 | 命令面板：Ctrl/⌘+K 搜索并执行任意插件动作 | Could | ✅ |
| FR-16 | 桌宠窗口、装饰（壁纸、叠加层、小组件、皮肤） | Won't（本期非核心，已顺带完成） | ✅ |
| FR-17 | AI 接口：配置 Claude / OpenAI 兼容接口，API Key 用系统 safeStorage 加密保存 | Should | ✅ |
| FR-18 | Splugin：一句话描述需求 → 本地模型生成检索词 → 在商店和 GitHub 中检索 → 展示许可证与适配方式 → 用户确认后安装 | Could | 🟡 部分 |
| FR-19 | 应用门户：内嵌学校/企业登录页（只允许 http/https） | Could | ✅ |
| FR-20 | 界面外壳：无边框窗口、面板拖拽调整并记住尺寸、深浅色、导航横竖切换、中英双语 | Must | ✅ |

### 4.2 非功能需求（NFR，均可验证）

| 编号 | 类别（ppt 分类） | 需求与指标 | 验证方法 | 当前结果 |
| --- | --- | --- | --- | --- |
| NFR-1 | 质量-安全 | 渲染进程无 Node 能力（`sandbox:true`、`contextIsolation:true`、`nodeIntegration:false`）；插件界面在没有 `allow-same-origin` 的 iframe 中运行；自定义协议禁止目录穿越；脚本路径必须在包内（realpath 校验）；webview 只允许 http/https，并去掉 preload | 代码审查 + action-spec / 协议单测 | 满足 |
| NFR-2 | 质量-安全/透明 | 执行前能看到命令；从 GitHub 安装前展示许可证、固定提交与文件数，用户确认后才安装；卸载、结束进程等危险操作要二次确认 | 用例走查 + Electron UI 测试 | 满足 |
| NFR-3 | 质量-可靠性 | 单个动作失败不影响主程序；退出时回收子进程；非法清单只跳过；安装失败回滚备份；自动任务文件损坏时先保存 `.bak` | 集成测试、异常用例 | 满足【实测】集成 35/35 通过 |
| NFR-4 | 质量-效率 | 界面交互响应 < 200 ms；输出回显延迟 < 500 ms | 手工计时 / 性能测试 | 待补测（列入测试计划） |
| NFR-5 | 平台 | 支持 Windows 10/11、macOS 15、Ubuntu 24.04；路径含中文、空格、`&` 时正确执行；Windows 下中文输出不乱码（`chcp 65001`） | CI 三平台矩阵 + 边界值用例 | 满足 |
| NFR-6 | 质量-可用性 | 新用户 3 步内完成首次执行（打开 → 选插件 → 点按钮）；错误提示可读；中英双语 | 可用性走查 | 满足 |
| NFR-7 | 质量-可维护性 | 分层架构；业务模块（lib/*）不依赖 Electron，可直接单测 | 单元测试 | 【实测】node:test 109/109 通过 |
| NFR-8 | 质量-可复用/可扩展 | 清单为纯数据；新增字段向后兼容，v0.1 的包在 v0.2 仍能运行 | 回归测试 | 满足 |
| NFR-9 | 质量-资源约束 | 后台任务间隔 ≥ 15 min、单次 ≤ 5 min；自动任务间隔 5 min–7 天、队列 ≤ 20 | 边界值测试 | 满足 |
| NFR-10 | 平台 | Electron 45，Node ≥ 22.12，MIT 许可 | 构建检查 | 满足 |
| NFR-11 | 过程（Process） | Scrum 迭代；Git + Pull Request；新功能必须附测试；CI 自动跑测试 | 仓库记录 | 部分满足（见 Part 6&7 CMMI） |

## Task 5 用例图及详细描述

### 5.1 参与者（Actors）

| 参与者 | 类型 | 说明 |
| --- | --- | --- |
| 终端用户 | 主参与者 | 浏览、执行、安装、配置自动化 |
| 插件作者 | 主参与者（终端用户的特化，generalization） | 创建、导出工作区包 |
| 计时器 / 文件系统事件 | 次参与者（时间参与者） | 触发自动任务、后台任务 |
| 操作系统 / 外部程序 | 次参与者 | 真正执行命令、提供文件对话框和通知 |
| 插件商店目录 / GitHub | 次参与者（外部系统） | 提供插件包与源码 |
| AI 模型服务（本地 Qwen3-4B 或云端接口） | 次参与者 | 把自然语言需求转成检索条件 |

### 5.2 用例图

> 旧图 `docs/用例图.png` 是 v0.1 的（9 个用例，含已经删除的"导入工作区"按钮），需要按下图重画。下面给出 PlantUML 源码，可直接粘到 plantuml.com 或 IDE 插件生成图片。

```plantuml
@startuml
left to right direction
actor 终端用户 as U
actor 插件作者 as A
U <|-- A
actor "计时器/文件事件" as T
actor "操作系统/外部程序" as OS
actor "商店目录/GitHub" as GH
actor "AI 模型服务" as AI

rectangle 可插件化工作台 {
  usecase "UC-1 浏览/切换工作区" as UC1
  usecase "UC-2 执行动作" as UC2
  usecase "UC-3 查看实时输出" as UC3
  usecase "UC-4 停止动作" as UC4
  usecase "UC-5 响应脚本请求\n(输入/选文件/确认)" as UC5
  usecase "UC-6 从商店安装插件" as UC6
  usecase "UC-7 校验清单" as UC7
  usecase "UC-8 下载便携运行时" as UC8
  usecase "UC-9 AI 一句话找插件" as UC9
  usecase "UC-10 从 GitHub 检查适配并安装" as UC10
  usecase "UC-11 创建/手动安装工作区" as UC11
  usecase "UC-12 卸载插件" as UC12
  usecase "UC-13 导出工作区" as UC13
  usecase "UC-14 编排并运行流水线" as UC14
  usecase "UC-15 配置自动任务" as UC15
  usecase "UC-16 自动运行动作" as UC16
  usecase "UC-17 命令面板搜索执行" as UC17
  usecase "UC-18 管理主页/桌宠/装饰" as UC18
  usecase "UC-19 配置 AI 接口" as UC19
  usecase "UC-20 打开应用门户" as UC20
}

U --> UC1
U --> UC2
U --> UC6
U --> UC9
U --> UC12
U --> UC14
U --> UC15
U --> UC17
U --> UC18
U --> UC19
U --> UC20
A --> UC11
A --> UC13
T --> UC16

UC2 ..> UC3 : <<include>>
UC4 ..> UC2 : <<extend>>
UC5 ..> UC2 : <<extend>>
UC6 ..> UC7 : <<include>>
UC8 ..> UC6 : <<extend>>
UC9 ..> UC6 : <<extend>>
UC10 ..> UC9 : <<extend>>
UC10 ..> UC7 : <<include>>
UC11 ..> UC7 : <<include>>
UC12 ..> UC4 : <<include>>
UC14 ..> UC2 : <<include>>
UC16 ..> UC2 : <<include>>
UC17 ..> UC2 : <<include>>

UC2 --> OS
UC6 --> GH
UC10 --> GH
UC9 --> AI
@enduml
```

**关系说明**（ppt：include 抽取多个用例共用的步骤；extend 表示可选或异常流程；generalization 表示特化）：

- **include（必然包含）**
  - 执行动作必然要显示输出（UC-2 → UC-3）。
  - 任何安装路径都要校验清单（UC-6、UC-10、UC-11 → UC-7）。
  - 卸载前必须先停掉该插件的进程（UC-12 → UC-4），否则端口和文件会一直被占用。这条来自真实缺陷修复，见 `main.js` 中的 `stopWorkspaceRuns`。
  - 流水线、自动任务、命令面板都复用"执行动作"（UC-14、UC-16、UC-17 → UC-2）。
- **extend（可选扩展）**
  - 停止动作、响应脚本请求只在特定条件下发生，是对 UC-2 的扩展。
  - 插件需要运行时时才下载（UC-8 扩展 UC-6）。
  - AI 搜到商店候选时转入安装（UC-9 扩展 UC-6）；搜到 GitHub 候选时转入 UC-10。
- **generalization（特化）**：插件作者是终端用户的特化，拥有用户的全部用例，并额外能创建和导出。

### 5.3 详细用例（ppt A–H 格式：A 名称、B 参与者、C 目标、D 前置条件、E 摘要、F 相关用例、G 步骤（两栏）、H 后置条件）

#### UC-2 执行动作（核心用例）

| 项 | 内容 |
| --- | --- |
| A 名称 | 执行动作 Run Action |
| B 参与者 | 终端用户（主）、操作系统（次） |
| C 目标 | 用户一键执行插件中的某个操作，并实时看到结果 |
| D 前置条件 | 工作台已启动；所选工作区清单合法；该动作适用于当前平台；该动作当前没有在运行 |
| E 摘要 | 用户点击动作按钮，系统在受控的主进程中执行命令或脚本，实时显示输出，结束后显示成功/失败与用时 |
| F 相关用例 | include UC-3 查看实时输出；extend UC-4 停止动作、UC-5 响应脚本请求；被 UC-14/16/17 包含 |

**G 步骤**

| 参与者动作 | 系统响应 |
| --- | --- |
| 1. 用户在侧栏选择一个工作区 | 2. 系统显示该工作区的动作卡片，以及每个卡片将要执行的命令 |
| 3. 用户点击某个动作按钮 | 4. 渲染进程通过 `window.wb.run()` 发送 `wb:run`；主进程查找动作，判断是命令型还是脚本型 |
| | 5. 命令型：`resolveRun` 计算运行目录（默认是包目录）并检查目录存在；Windows 下加 `chcp 65001` 后 spawn。脚本型：用 `process.execPath` + `ELECTRON_RUN_AS_NODE` 启动脚本，建立 IPC 通道 |
| | 6. 卡片状态变为"运行中"，下方面板按 stdout/stderr 实时追加输出 |
| | 7. 进程结束，系统按退出码显示"成功 ✓ / 失败 ✗"和用时；按设置发出通知 |

**异常/替代流程**

- 5a. 动作没有声明命令 → 提示 "This action does not declare a command."，不执行。
- 5b. 运行目录不存在 → 提示 "Working directory does not exist: …"，不执行。
- 5c. 同一脚本动作已在运行 → 提示 "This action is already running"。
- 6a. 用户点击停止 → 转 UC-4：结束进程树，状态为"已停止"。
- 6b. 脚本请求输入或选文件 → 转 UC-5：弹出宿主对话框；用户取消则脚本收到取消信号。

| 项 | 内容 |
| --- | --- |
| H 后置条件 | 动作已结束（成功/失败/已停止）；子进程已回收；输出保留在面板中；状态与用时已更新 |

#### UC-6 从商店安装插件

| 项 | 内容 |
| --- | --- |
| A 名称 | 从商店安装插件 Install from Store |
| B 参与者 | 终端用户（主）；商店目录、便携运行时下载源（次） |
| C 目标 | 不配环境、不敲命令，一键获得一个可用的开源工具 |
| D 前置条件 | 商店目录可读；该条目支持当前平台 |
| E 摘要 | 用户浏览或搜索商店，查看详情后安装；系统先在临时目录准备好包并校验，然后原子替换；失败时恢复原状态 |
| F 相关用例 | include UC-7 校验清单；extend UC-8 下载便携运行时；被 UC-9 扩展 |

**G 步骤**

| 参与者动作 | 系统响应 |
| --- | --- |
| 1. 用户打开商店 | 2. 显示 75 项卡片、分类、排序和筛选条件 |
| 3. 用户输入关键词或勾选筛选条件 | 4. 实时过滤，显示结果数 |
| 5. 用户打开详情 | 6. 显示简介、亮点、依赖、支持平台、适配方案、许可证 |
| 7. 用户点击安装 | 8. 系统复制到临时目录（staging）→ 校验清单 → 备份旧版本 → 替换 → 删除备份 |
| | 9. 若需要运行时，按需下载并做 SHA-256 校验（UC-8） |
| | 10. 侧栏出现新插件，卡片标记"已安装" |

**异常流程**

- 8a. 清单校验失败 → 删除临时目录，提示原因，已安装的旧版本不受影响。
- 8b. 替换途中失败 → 用 `.workbench-backup-*` 备份恢复。
- 9a. 下载失败或哈希不匹配 → 拒绝使用该运行时，提示重试。

| 项 | 内容 |
| --- | --- |
| H 后置条件 | 插件出现在工作区列表中且可执行；或者系统保持安装前的状态 |

#### UC-15 配置自动任务

| 项 | 内容 |
| --- | --- |
| A 名称 | 配置自动任务 Configure Automation |
| B 参与者 | 终端用户（主）；计时器 / 文件系统事件（次，负责之后的触发） |
| C 目标 | 让某个插件动作按时间、间隔或文件事件自动运行，不用人盯着 |
| D 前置条件 | 至少安装了一个有动作的插件 |
| E 摘要 | 用户选插件动作和触发方式，系统校验规则后保存；之后由调度器在工作台开着时触发 UC-16 |
| F 相关用例 | 之后由 UC-16 自动运行动作（include UC-2） |

**G 步骤**

| 参与者动作 | 系统响应 |
| --- | --- |
| 1. 用户打开"自动任务"，点击新建 | 2. 列出可选的插件和动作 |
| 3. 用户选择动作和触发方式：每日（时间 + 星期）/ 间隔（分钟）/ 文件夹（目录 + 扩展名）/ 启动时 | 4. `normalize()` 校验：时间必须是 HH:MM，至少选一天；间隔是 5–10080 之间的整数；文件夹必须是绝对路径 |
| 5. 用户保存 | 6. 先写 `.tmp` 再 rename（原子写入）；计算下一次运行时间并显示 |

**异常流程**

- 4a. 不合法 → 显示可读原因（如 "The interval must be between 5 minutes and 7 days"），不保存。
- 6a. 原规则文件损坏 → 先复制为 `.bak` 再覆盖。

| 项 | 内容 |
| --- | --- |
| H 后置条件 | 规则已持久化并启用；到点或文件到达时自动执行，完成后按设置通知 |

> 其余用例（UC-1、3、4、5、7–14、16–20）用同样格式写在附录或报告中。答辩只展开上面 3 个最有代表性的：核心执行、安装、自动化。

## Task 6 需求获取与分析所用的技术

### 6.1 获取技术（ppt：Observation、Interviewing、Brainstorming、JAD、Prototyping、Use case analysis）

| ppt 技术 | 我们具体怎么做 | 产出 |
| --- | --- | --- |
| 观察（Observation） | 组员记录自己和同学一周内的日常操作：开服务、杀端口、git 操作、格式转换 | 痛点 P1–P3 |
| 访谈（Interviewing） | 访谈同学（开发者和非计算机专业各几位），问"哪些操作最烦""想要什么工具" | 痛点 P4–P8，非技术用户需求 |
| 头脑风暴（Brainstorming） | 每人写便利贴，PO 归并成机会点 | 功能清单初稿 |
| JAD 联合讨论 | PO、SM、开发一起评审用例和优先级 | MoSCoW 排序 |
| 原型（Prototyping） | v0.1 是可运行原型（外壳 + 工作区包 + 执行 + 实时输出），让同学试用并收集反馈 | 发现"导入按钮易误用""需要商店""需要自动化"等反馈 |
| 用例分析（Use case analysis） | 以用户目标为单位写用例，用 include/extend 区分必选和可选流程 | Task 5 的用例模型 |
| 竞品分析 | 试用 Task 3 中的竞品，对比差异 | 差异化定位 |
| 开源项目调研 | 在 GitHub 上调研可接入的开源工具，评估许可证、依赖和平台 | 商店 75 项目录（含依赖、平台、适配方案字段） |

### 6.2 分析方法

1. **领域分析**：按 ppt 的 A–H 结构整理领域知识（Task 3）。
2. **问题陈述与范围界定**：先写一句话问题陈述，再划定 In/Out of scope，并主动缩小范围（例如后台任务只做通知、限制频率）。
3. **需求分类**：Functional / Quality / Platform / Process 四类，NFR 必须给出可验证指标。
4. **优先级**：MoSCoW + PO 按价值、风险、依赖排序。
5. **用例建模**：参与者 → 用例 → 关系 → A–H 详细描述。
6. **可追溯性**：FR → UC → 模块 → 测试用例（见 Part 2 的 1.2 节）。

### 6.3 需求评审（ppt：Reviewing requirements 检查清单）

每条需求都检查：是否有明确价值、是否简洁无歧义、是否可验证、是否可行、是否有优先级、是否与其它需求冲突。例如 NFR-4 性能最初写的是"界面要流畅"，因为不可验证，改成了"< 200 ms / < 500 ms"。

### 6.4 需求变更管理（ppt：Managing changing requirements）

| 变更 | 原因 | 处理 |
| --- | --- | --- |
| 删除"导入工作区"按钮，改为手动复制到工作区文件夹 | 试用反馈：导入会执行未知命令，存在安全风险，也容易误操作 | PO 批准；后端处理器保留，留给将来的拖拽安装 |
| 新增插件商店 | 用户不想自己写清单，希望直接装现成的工具 | 进入 v0.2 范围，放在 Sprint 3 |
| 新增自动任务 / 后台任务 | 访谈中"定时备份""监听下载文件夹"的需求 | 进入范围，同时加资源约束 NFR-9 |
| 从 Windows-only 扩展到三平台 | 组员有人用 Mac；课程演示环境不确定 | 新增 NFR-5，加 CI 矩阵 |

---

# Practice 2 软件设计

> ppt 依据：4.Software Design（Ch.9）—— 设计是一系列决策；11 条设计原则；优先级与目标；架构模式（多层、C/S、Broker、SOA、消息导向）；设计文档结构 A 目的、B 总体优先级、C 设计概要、D 主要设计问题、E 其它细节。3.UML —— 类图、顺序图。

## Task 1 各子系统/组件的目的与职责（并关联需求）

### 1.1 总体结构

```
┌──────────────────────── 渲染进程（sandbox，无 Node） ──────────────────────────┐
│ 界面外壳 index.html · 主页 · 商店 · Splugin · 流水线 · 自动任务 · 面板 · 装饰 · i18n │
│   └─ 插件自定义界面：sandbox iframe（无 allow-same-origin）⇄ postMessage           │
│   └─ 网页型插件 / 应用门户：<webview>（仅 http/https，去 preload）                │
└───────────────▲─────────────────────────────────────────────────────────────────┘
                │ window.wb（contextBridge 受控 API）  ← preload.js
┌───────────────┴────────────────── 主进程（特权） ────────────────────────────────┐
│ IPC 路由 wb:*  · 工作区注册表 · 清单校验(action-spec) · 运行目录(resolve-run)       │
│ 执行引擎 runAction / runScript / killTree  ⇄ script-bridge ⇄ 插件 SDK            │
│ 商店与安装(plugin-store, workspace-install) · 便携运行时 · AI / Splugin            │
│ 主页 home · 流水线 pipeline · 自动任务 automation · 后台 background · 通知 notify │
│ 命令面板 palette · 桌宠 desk-pet · 装饰 decor · 自定义协议 wsp:// wbm:// wbg://    │
└───────────────▲─────────────────────────────────────────────────────────────────┘
                │ spawn / 文件系统 / 系统通知 / 对话框
          操作系统与外部程序（Windows / macOS / Linux）
```

### 1.2 子系统职责表（含需求追溯）

| # | 子系统 / 组件 | 主要文件 | 职责（一句话目的） | 关联需求 |
| --- | --- | --- | --- | --- |
| 1 | 界面外壳 | `renderer/index.html`、`simple-panel.js`、`i18n*.js` | 展示工作区、动作卡片、输出面板；窗口外壳、主题、双语 | FR-1/2/3/20, NFR-6 |
| 2 | 安全桥 | `preload.js` | 通过 contextBridge 只暴露白名单 API `window.wb`，是渲染进程到主进程的唯一通道 | NFR-1 |
| 3 | 主进程内核 / IPC 路由 | `main.js` | 窗口创建与安全配置、IPC `wb:*` 分发、工作区注册表（扫描、合并、版本比较） | FR-1/6, NFR-1/3 |
| 4 | 清单与动作规范 | `main.js: validateManifest`、`lib/action-spec.js` | 校验清单和动作（平台、命令、脚本必须是包内相对路径且不含 `..`），补默认值，生成动作 id | FR-1/2, NFR-1/8 |
| 5 | 运行目录解析 | `lib/resolve-run.js` | 根据 cwd 与包目录算出运行目录并检查存在 | FR-3, NFR-5 |
| 6 | 执行引擎 | `main.js: runAction / runScript / killTree / stopRun`、`lib/script-bridge.js` | 受控 spawn、实时转发输出、状态与用时、防重复运行、结束进程树 | FR-3/4/5, NFR-3 |
| 7 | 插件 SDK | `lib/plugin-sdk.js`、`plugin-command.js`、`plugin-system.js`、`plugin-runtime.js`、`bundled-python.js` | 给脚本插件提供宿主能力（request、capture、integer 等）、跨平台进程与端口查询、运行时管理 | FR-4/8, NFR-5/7 |
| 8 | 商店与安装器 | `lib/plugin-store.js`、`store-catalog.js`、`workspace-install.js` | 目录管理、筛选、原子安装（staging → 校验 → 备份 → 替换 → 回滚） | FR-7/8, NFR-3 |
| 9 | 插件界面宿主 | renderer 中的 iframe 宿主 + `wsp://` 协议 | 加载插件 UI，执行 postMessage 协议（ready / host-init / run / output / action-exit） | FR-9, NFR-1 |
| 10 | 自定义协议 | `main.js: registerWorkspaceProtocol / registerDecorProtocol` | `wsp://`（插件文件）、`wbm://`（音乐）、`wbg://`（装饰），带目录白名单，防穿越 | FR-9/10/16, NFR-1 |
| 11 | AI 与 Splugin | `lib/ai.js`、`splugin*.js`、`github-adapters/`、`ai/plugin-intent/` | 云接口调用（Key 加密）；本地 Qwen3-4B + LoRA 把需求转为检索词；GitHub 适配检查与安装 | FR-17/18, NFR-2 |
| 12 | 主页 | `lib/home.js`、`renderer/home*.js` | 待办、任务记录与产物、热榜、音乐、收件箱 | FR-10 |
| 13 | 流水线 | `lib/pipeline.js`、`renderer/pipelines.js` | 按类型串联动作，规则式规划 | FR-11 |
| 14 | 自动任务 | `lib/automation.js`、`renderer/automation.js` | 规则校验、调度、文件夹监听、排队、补跑、通知 | FR-12, NFR-9 |
| 15 | 后台任务与通知 | `lib/background.js`、`lib/notify.js` | 插件周期检查（≥15 min，≤5 min）；系统通知 | FR-13/14, NFR-9 |
| 16 | 命令面板 / 桌宠 / 装饰 | `lib/palette.js`、`desk-pet.js`、`pet.js`、`decor.js` | 全局快捷搜索执行；桌宠窗口；壁纸、叠加层、皮肤 | FR-15/16 |
| 17 | 插件包 | `plugins/*`（49 个，默认侧栏 13 个） | 具体功能：开发面板、端口进程、朋友圈助手、重复文件、热榜、视频下载、语音转写等 | 业务价值 |
| 18 | 测试与 CI | `test/*`、`.github/workflows/portable-plugins.yml` | 单元、集成、Electron UI 测试；三平台矩阵 | NFR-7/11 |

## Task 2 指导设计的优先级（ppt：Design priorities and objectives）

| 优先级 | 设计目标 | 为什么排在这里 | 可度量目标 |
| --- | --- | --- | --- |
| 1 | **安全（Security）** | 系统的本质是"执行本机命令 + 加载第三方插件"，一旦失守就是任意代码执行 | 渲染进程零 Node 能力；插件 UI 不同源；路径不可穿越；危险操作必须二次确认 |
| 2 | **可靠性（Reliability）** | 用户把日常工作流交给它，崩溃或留下僵尸进程不可接受 | 单动作失败不影响主程序；安装可回滚；卸载前停进程 |
| 3 | **可移植性（Portability）** | 三平台用户，路径和编码差异大 | CI 三平台全绿；中文、空格、`&` 路径可用 |
| 4 | **可用性（Usability）** | 要覆盖非技术用户 | 3 步完成首次执行；双语；可读的错误提示 |
| 5 | **可维护性 / 可测试性** | 4 人团队、功能增长快 | 业务逻辑放在不依赖 Electron 的 lib 模块，可单测 |
| 6 | **效率（Efficiency）** | 桌面工具，主要瓶颈在外部程序本身 | 交互 < 200 ms，回显 < 500 ms |
| 7 | **可复用（Reusability）** | 插件生态的前提 | 清单纯数据；SDK 统一能力 |

**优先级冲突时如何取舍（举例）**

- **安全 > 可用性**：去掉了"一键导入"按钮，改为手动复制或走商店（多一步操作，换来不会误执行未知包）。从 GitHub 安装必须先"检查适配"再"下载安装"，分成两步。
- **可靠性 > 简单性**：商店安装用 staging + 校验 + 备份 + 回滚，代码比"直接覆盖"复杂得多，但不会把插件装坏一半。
- **可移植性 > 效率**：新插件尽量用 Node 脚本加 SDK，而不是 PowerShell 或 bash（`port-process` 的核心逻辑在 `actions.js`，通过 `plugin-system` 做跨平台）。
- **成本收益分析**（ppt：cost-benefit analysis）：便携运行时按需下载。收益是用户不必安装 Python，安装包也小；成本是下载逻辑、SHA-256 清单和离线时的失败处理。收益更大，所以采用。

## Task 3 设计概要：类图与描述，以及设计方法

### 3.1 设计方法

1. **自顶向下 + 自底向上结合**（ppt）：先自顶向下划分"界面 / 桥 / 主进程 / 操作系统"四层和各子系统；再自底向上先做可复用的底层模块（`resolve-run`、`action-spec`、`plugin-system`），上层功能在它们之上组合。
2. **面向对象分析 → 设计**（ppt 3.UML：OOA/OOD）：先画领域模型（工作区、动作、运行、规则……），再落成模块。JavaScript 代码主要用"工厂函数 + 闭包"实现对象（如 `createAutomation()`、`createSplugin()`），类图中的"类"对应这些模块对象。
3. **数据驱动设计**：插件行为全部由 `manifest.json` 声明，宿主不为某个插件写死逻辑（开闭原则）。
4. **契约式设计**（ppt：design by contract）：所有外部输入都先过校验函数（`validateManifest`、`validateAction`、`normalize`），把前置条件变成显式检查。
5. **增量演进**：每个冲刺交付一个可运行增量，设计随之扩展（v0.1 只有执行，v0.2 增加商店、自动化等）。

### 3.2 类图（逻辑设计模型）

```mermaid
classDiagram
direction LR
class Workbench {
  +workspaces: Workspace[]
  +listWorkspaces()
  +run(spec)
  +stop(runId)
}
class Workspace {
  +id: string
  +name: string
  +icon: string
  +version: string
  +dir: string
  +permissions: string[]
  +ui: UiSpec
  +background: BackgroundSpec
}
class Action {
  +title: string
  +command: string|PlatformMap
  +script: string
  +args: string[]
  +cwd: string
  +platforms: string[]
  +accepts: string[]
  +produces: string[]
}
class ManifestValidator {
  +validateManifest(m)
  +validateAction(a)
  +resolveAction(a)
  +scriptPath(ws,a)
}
class RunResolver {
  +resolveRun(opts) RunPlan
  +isAbsolutePath(p) bool
}
class Run {
  +runId: string
  +pid: int
  +status: Ready|Running|Success|Failed|Stopped
  +startedAt: Date
  +stopped: bool
}
class Executor {
  +runAction(spec) Run
  +runScript(ws,action,id) Run
  +killTree(pid)
}
class ScriptBridge {
  +onRequest(type,payload)
}
class PluginSDK {
  +request(type,payload)
  +capture(cmd)
  +integer(msg,min,max)
}
class PluginStore {
  +list(filter) StoreItem[]
  +install(id)
}
class StoreItem {
  +id
  +category
  +mode
  +platforms
  +zeroDep
  +dependency
}
class Installer {
  +stage()
  +validate()
  +replace()
  +restoreBackup()
}
class AutomationRule {
  +id
  +enabled: bool
  +workspaceId
  +actionId
  +notify: bool
  +catchUp: bool
}
class Trigger {
  <<abstract>>
  +type
}
class DailyTrigger { +time: HH:MM; +days: int[] }
class IntervalTrigger { +minutes: 5..10080 }
class FolderTrigger { +dir: abs path; +exts: string[] }
class StartTrigger
class Scheduler {
  +normalize(raw) AutomationRule
  +nextTime(rule,now)
  +drain(rule)
}
class Pipeline { +steps: Step[]; +plan() }
class Step { +workspaceId; +actionId }
class BackgroundJob { +everyMinutes>=15; +limit 5min }
class Notifier { +notify(title,body) }

Workbench "1" o-- "*" Workspace
Workspace "1" *-- "0..*" Action
Workbench ..> ManifestValidator : 校验
Workbench --> Executor
Executor ..> RunResolver
Executor "1" --> "*" Run : 管理
Run "*" --> "1" Action
Executor --> ScriptBridge
ScriptBridge <.. PluginSDK : IPC
PluginStore "1" o-- "75" StoreItem
PluginStore --> Installer
Installer ..> ManifestValidator
Installer ..> Workspace : 生成
Scheduler "1" o-- "*" AutomationRule
AutomationRule "1" *-- "1" Trigger
Trigger <|-- DailyTrigger
Trigger <|-- IntervalTrigger
Trigger <|-- FolderTrigger
Trigger <|-- StartTrigger
AutomationRule "*" --> "1" Action : 引用(不复制命令)
Scheduler ..> Executor
Pipeline "1" *-- "1..*" Step
Step --> Action
Workspace "1" o-- "0..1" BackgroundJob
Scheduler ..> Notifier
BackgroundJob ..> Notifier
```

**类图说明**（对应 ppt 类图要素）：

- **组合（Composition ◆）**
  - Workspace ◆— Action：动作不能脱离清单存在，删除工作区就删除了它的动作。
  - AutomationRule ◆— Trigger：触发器是规则的一部分。
  - Pipeline ◆— Step：同理。
- **聚合（Aggregation ◇）**
  - Workbench ◇— Workspace：工作区可以独立存在于磁盘，只是被工作台登记。
  - PluginStore ◇— StoreItem。
- **泛化（Generalization）**：Trigger 是抽象类，四种触发器是子类，对应 `normalize()` 中按 `type` 分支的四种结构。
- **关联与多重性**：一个 Executor 管理多个 Run；每个 Run 对应一个 Action（同一动作同时只能有一个运行实例，即防重复运行）。
- **关键设计点**：AutomationRule → Action 是"引用"关系，规则只保存 `workspaceId + actionId`，不复制命令（见 `automation.js` 注释："命令始终以插件清单为准"）。插件升级后，自动任务自动使用新命令，也避免了规则里藏一条过期或恶意命令。

### 3.3 顺序图：执行一个命令型动作（ppt 3.UML 顺序图）

```mermaid
sequenceDiagram
actor U as 用户
participant R as 渲染进程(界面)
participant P as preload(window.wb)
participant M as 主进程(IPC)
participant RR as resolveRun
participant OS as 操作系统进程
U->>R: 点击动作按钮
R->>P: wb.run({workspaceId, actionId, command, cwd})
P->>M: ipcRenderer.invoke('wb:run', spec)
M->>M: 查找工作区与动作（script? → runScript）
M->>RR: resolveRun({command, cwd, pkgDir, exists})
RR-->>M: {ok, cwd, source} / {ok:false, error}
alt 校验失败
  M-->>R: {ok:false, error}
  R-->>U: 显示可读错误
else 成功
  M->>OS: spawn(shell:true, cwd)
  M-->>R: {ok:true, runId}
  loop 进程输出
    OS-->>M: stdout / stderr
    M-->>R: send {type:'output', runId, text}
  end
  OS-->>M: exit(code)
  M-->>R: send {type:'exit', code, ms}
  R-->>U: 状态 ✓/✗ + 用时
end
```

## Task 4 主要设计问题：备选方案、最终决策与理由（ppt：Major design issues）

| # | 设计问题 | 备选方案 | 决策 | 理由（对应设计原则 / 优先级） |
| --- | --- | --- | --- | --- |
| D1 | 界面如何获得执行本机命令的能力？ | A. `nodeIntegration:true`，界面直接用 child_process；B. preload + contextBridge 暴露受控 API | **B** | 安全第一：界面一旦被 XSS 或恶意插件 UI 利用，A 等于任意代码执行。B 把能力收敛到白名单通道（降低耦合，防御式设计） |
| D2 | 插件自定义界面如何嵌入？ | A. 直接注入主窗口 DOM；B. BrowserView / 新窗口；C. sandbox iframe（只给 `allow-scripts`，不给 `allow-same-origin`）+ postMessage | **C** | iframe 不同源，拿不到宿主 DOM 和 `window.wb`；只能用约定的消息（run / notify / output），是数据耦合。B 窗口管理复杂，A 不安全 |
| D3 | 插件文件用什么 URL 加载？ | A. `file://`；B. 自定义协议 `wsp://` + 目录白名单 | **B** | `file://` 可读整个磁盘；`wsp://` 只映射到工作区目录，并拒绝 `..` 穿越 |
| D4 | 动作用什么形式表达？ | A. 只支持 shell 命令；B. 只支持脚本；C. 两者都支持：简单的用 command，复杂交互用 script + SDK | **C** | 兼顾简单（一行命令就是一个插件）和能力（脚本可弹输入框、选文件、跨平台）。command 还支持按平台分别写 |
| D5 | 默认运行目录？ | A. 软件安装目录；B. 用户主目录；C. 插件包目录；cwd 可覆盖（相对路径基于包目录） | **C** | 插件包能自带脚本并用相对路径引用，复制到任何电脑都能跑（可移植，P3/P4）。这一点由 `resolve-run` 单独实现，便于测试 |
| D6 | 插件怎么安装？ | A. "导入"按钮选文件夹后复制；B. 用户手动复制到工作区文件夹；C. 商店一键安装 | **B + C**，A 的后端保留 | 试用发现 A 容易误装未知包（安全 > 可用）；B 对作者最透明；C 对普通用户最友好，且目录由团队审核 |
| D7 | 安装失败怎么办？ | A. 直接覆盖；B. staging → 校验 → 备份 → 替换 → 失败回滚，启动时恢复残留备份 | **B** | 可靠性：不会出现装了一半的坏插件，也不会因为升级失败丢掉旧版本 |
| D8 | 数据怎么存？ | A. SQLite；B. JSON 文件，先写 `.tmp` 再 rename，损坏时保留 `.bak` | **B** | 数据量小（规则、待办、设置）；JSON 便于调试和迁移；不引入原生依赖，跨平台更简单（可移植 > 效率） |
| D9 | 插件依赖的 Python 或上游程序怎么解决？ | A. 要求用户自装；B. 全部打进安装包；C. 按需下载便携版 + SHA-256 校验 | **C** | A 挡住了非技术用户（P5）；B 会让安装包非常大；C 只下载用得到的，并且校验完整性 |
| D10 | AI 找插件怎么做？ | A. 关键词匹配；B. 全交给云端大模型；C. 本地小模型（Qwen3-4B + LoRA）只输出结构化检索词，检索与安装由确定性代码完成；云接口可选 | **C** | 隐私（需求不出本机）；结构化输出可测试；模型只做"理解"，不能直接执行或安装（安全）。代价是模型权重大，目前只在开发机运行 |
| D11 | 定时/自动任务放在哪里调度？ | A. 注册系统服务（Task Scheduler / cron / launchd）；B. 应用内调度，只在工作台开着时生效 | **B** | 三平台实现一致；不需要管理员权限；不在系统中留下难以清理的服务。代价是关闭后不运行，因此提供"补跑错过的任务" |
| D12 | 如何结束进程？ | A. 只 kill 主进程；B. Windows 用 `taskkill /T /F`，Unix 用进程组 SIGKILL | **B** | shell:true 时实际程序是孙进程，只 kill shell 会留下僵尸进程并占着端口 |
| D13 | 打包是否用 asar？ | A. asar 打包；B. `asar:false` | **B** | 插件需要以真实文件路径被 spawn 执行，并读取包内脚本；asar 中的文件不能直接被外部程序执行 |

## Task 5 使用的架构模式，以及如何符合设计原则

### 5.1 采用的架构模式（ppt 列出的五种模式中用到了四种，另外用了插件 / 微内核模式）

| 架构模式 | 在本项目中的体现 |
| --- | --- |
| **多层架构（Multi-layer）** | 界面层（renderer）→ 接口层（preload `window.wb`）→ 应用内核层（main + lib）→ 系统层（OS / 外部程序）。每层只调用下一层 |
| **客户端-服务器（Client-Server）** | 渲染进程是客户端，主进程是服务器，通过 IPC `invoke/handle`（`wb:run`、`wb:storeInstall`……）请求服务，服务器端集中做权限和校验。部分插件（glance、newsnow、ezbookkeeping）自己在本地起 HTTP 服务，工作台用 webview 当客户端 |
| **代理（Broker）** | 插件界面不能直接调用主进程。宿主页面充当代理：接收 iframe 的 postMessage `run`，转发给主进程执行，再把 `output / action-exit` 发回 iframe。脚本插件同理，由 script-bridge 代理 SDK 请求 |
| **消息导向（Message-oriented）** | 输出、退出、通知、自动任务状态都以异步消息推送（`send({type:'output'…})`、postMessage），发送方与接收方不必同步等待 |
| **面向服务（SOA，局部）** | 本地服务型插件以 HTTP 服务形式提供功能，宿主只按 URL 使用 |
| **插件 / 微内核（Plug-in / Microkernel）** | 内核只提供"发现、校验、执行、隔离、调度"等最小机制，所有业务功能都在插件里，用清单声明 |

### 5.2 与 11 条设计原则的对应（ppt Design Principles 1–11）

| # | 设计原则 | 本项目如何体现（证据） |
| --- | --- | --- |
| 1 | **分而治之（Divide and conquer）** | 四层 + 18 个子系统 + 49 个独立插件；每个 lib 模块一个职责（`resolve-run.js` 只算运行目录） |
| 2 | **提高内聚（Increase cohesion）** | 功能内聚：`automation.js` 只管自动任务，`resolve-run.js` 只管运行目录。层内聚：安全配置集中在 `createWindow`，对外能力集中在 preload |
| 3 | **降低耦合（Reduce coupling）** | 层间只有数据耦合（JSON spec / 消息）；用 contextIsolation 杜绝内容耦合（界面不能改主进程对象）；自动任务只存动作 id，不和命令文本耦合；外部耦合（对 OS 的依赖）集中在 `plugin-system.js` 和 `killTree` |
| 4 | **保持抽象（Keep abstraction high）** | 插件 = 清单抽象，界面不关心命令怎么执行；Trigger 抽象出四种触发器；SDK 把"弹输入框"抽象为 `request('input')` |
| 5 | **提高可复用性（Increase reusability）** | `resolve-run`、`action-spec` 被普通执行、流水线、自动任务、命令面板共同复用；SDK 被所有脚本插件复用 |
| 6 | **复用已有成果（Reuse existing designs and code）** | 基于 Electron、Node 内置模块；商店插件复用大量成熟开源项目（保留上游源码与许可证） |
| 7 | **为灵活性而设计（Design for flexibility）** | 清单字段可扩展且向后兼容；command 可按平台写；新增插件不改宿主代码（开闭原则） |
| 8 | **预见过时（Anticipate obsolescence）** | 便携运行时版本写在 `plugin-runtime-releases.json` 里，可升级；AI 接口兼容 Claude 和 OpenAI 两种协议，不绑定单一厂商；不依赖原生数据库 |
| 9 | **可移植设计（Design for portability）** | 三平台条件分支集中处理（`killTree`、`plugin-system`、`chcp 65001`）；`joinRelative` 同时处理 `/` 和 `\`；CI 三平台矩阵 |
| 10 | **可测试设计（Design for testability）** | 业务模块不依赖 Electron，可以直接 `node --test`；`resolveRun` 通过参数注入 `exists` 函数，测试时不碰磁盘；`createAutomation({ now, launch })` 注入时钟和启动函数；harness 用桩替换 electron |
| 11 | **防御式设计 / 契约式设计（Design defensively / by contract）** | 所有输入先校验（`validateManifest`、`validateAction`、`normalize`）；脚本路径用 realpath 检查在包内；结束进程前重新核对 PID 是否被复用（`port-process` 中的 `stop`）；卸载前先停进程 |

## Task 6 其它细节（ppt 设计文档 E. Other details）

1. **清单格式（manifest.json）**：`id, name, icon, description, version, permissions[], actions[{title, icon, command|script+args, cwd, mode, platforms, accepts, produces, web}], ui{entry}, home, decor, background{everyMinutes}`。缺省值：icon 📦、permissions `['exec']`、version 1.0.0；actions 可以为空，但这时必须有 `ui.entry`。
2. **IPC 通道一览**：`wb:listWorkspaces / workspaceDir / createWorkspace / run / stop / uninstall / exportPackage / openPath / openExternal / storeList / storeInstall / splugin* / auto* / home / pipe / openPalette / lang / setLang / win*` 等。`pickPackage / installPackage` 保留但不在 preload 中暴露。
3. **插件 UI 消息协议**：插件发 `ready` → 宿主回 `host-init`（主题、语言、动作列表）→ 插件发 `run` / `notify` → 宿主回 `action-started` / `output` / `action-exit`。
4. **安全清单**：sandbox、contextIsolation、关闭 nodeIntegration；webview 在 `will-attach-webview` 中删除 preload 并限制为 http/https；GitHub 源码页面禁止跳出自身目录（`will-frame-navigate`）；API Key 用 safeStorage 加密。
5. **错误处理约定**：所有 IPC 返回 `{ok, error}`，界面统一显示 `error`，不抛异常到界面。
6. **持久化**：userData 下的 JSON（已安装列表、自动任务、主页数据、设置），原子写入。
7. **国际化**：`renderer/i18n-dict.js` 提供中英文字典；插件英文文案集中在 `lib/bundled-english.json`。
8. **打包与发布**：electron-builder；Windows NSIS、macOS dmg/zip、Linux AppImage/deb；`asar:false`。
9. **目录结构**：`main.js / preload.js / lib/ / renderer/ / plugins/ / workspaces/ / test/ / docs/ / ai/`。

---

# Practice 3 敏捷开发（Scrum）

> ppt 依据：5.SoftwareProcess（敏捷宣言 4 条价值观、12 条原则、XP）、6.Scrum（角色、产品待办、冲刺、四个会议、任务板、燃尽图、完成定义）、11.Agile Testing（用户故事格式、CI/CD、结对、自动化测试）。

## 1. 敏捷团队中的角色

| 成员 | Scrum 角色 | 职责（ppt 定义 → 在本项目里具体做什么） |
| --- | --- | --- |
| **Rayes** | 产品负责人（Product Owner） | 拥有并排序产品待办列表；写用户故事和验收条件；决定每个冲刺做什么。例如决定"删除导入按钮""商店优先于 AI 安装"；在冲刺评审中验收增量 |
| **Emma** | Scrum Master | 主持四个会议；维护看板、燃尽图和完成定义；排除障碍（例如协调 Windows / Mac 测试环境、PR 合并冲突）；保护团队不被临时需求打断 |
| **Han** | 开发团队 | 执行层与插件 SDK、主进程、测试；冲刺计划中按容量领取任务 |
| **Suzy** | 开发团队 | 界面层（深浅色、导航横竖切换、AI 助手工作区、应用门户）、测试与文档 |

补充说明：
- ppt 建议开发团队 5–7 人；我们只有 4 人，因此 PO 和 SM 也参与开发与测试（小团队常见做法），但 PO 对待办排序有最终决定权的规则不变。
- 外部贡献者通过 Pull Request 参与：PR #1 朋友圈助手、PR #2 本地开发工具，相当于"利益相关者贡献的增量"。

## 2. 产品待办列表（Product Backlog）

> 按 PO 排序（价值、风险、依赖）。估算单位为故事点（斐波那契 1、2、3、5、8、13）。

| 排序 | ID | 待办项（Epic / 故事） | 故事点 | 冲刺 | 状态 |
| --- | --- | --- | --- | --- | --- |
| 1 | PB-01 | 工作区包格式 + 扫描列出 | 5 | S0 | Done |
| 2 | PB-02 | 动作卡片 + 执行 + 实时输出 | 8 | S0 | Done |
| 3 | PB-03 | 停止 / 全部停止 / 结束进程树 | 5 | S1 | Done |
| 4 | PB-04 | 运行目录规则（默认包目录） | 3 | S1 | Done |
| 5 | PB-05 | 安全基线（sandbox、preload、协议白名单） | 5 | S1 | Done |
| 6 | PB-06 | 窗口外壳、面板拖拽与记忆 | 3 | S1 | Done |
| 7 | PB-07 | AI 助手工作区、应用门户 | 8 | S2 | Done |
| 8 | PB-08 | 统一工作区管理、删除确认、主题 | 5 | S2 | Done |
| 9 | PB-09 | 脚本动作 + SDK（朋友圈助手驱动） | 8 | S2 | Done |
| 10 | PB-10 | 深浅色、导航横竖切换 | 3 | S3 | Done |
| 11 | PB-11 | 开发面板、端口进程插件 + 宿主 SDK 完善 | 8 | S3 | Done |
| 12 | PB-12 | 插件商店（目录、筛选、原子安装） | 13 | S3 | Done |
| 13 | PB-13 | 内置 6 个开箱即用的商店插件 + 13 个默认侧栏插件 | 8 | S3 | Done |
| 14 | PB-14 | 简易任务面板、通知、后台任务 | 8 | S3 | Done |
| 15 | PB-15 | 便携运行时 + 三平台 CI | 8 | S3 | 已实现，待合入 |
| 16 | PB-16 | 主页、命令面板、桌宠、装饰、双语 | 13 | S3 | 已实现，待合入 |
| 17 | PB-17 | 流水线 + 自动任务 | 13 | S3 | 已实现，待合入 |
| 18 | PB-18 | Splugin：AI 一句话找插件并安装 | 13 | S3→S4 | 部分完成 |
| 19 | PB-19 | Windows 安装包内置模型 / 模型下载器 | 8 | S4 | 待办 |
| 20 | PB-20 | 插件签名与安全扫描 | 13 | 未来 | 待办 |
| 21 | PB-21 | 性能测试与优化（NFR-4） | 3 | S4 | 待办 |

## 3. 用户故事（ppt 11：As a \<role\>, I want \<feature\>, so that \<value\> + 验收条件）

| ID | 用户故事 | 验收条件（Given / When / Then） | 点 |
| --- | --- | --- | --- |
| US-1 | 作为**开发者**，我想**点一下按钮就运行常用脚本**，以便不用再找路径、敲命令 | Given 已装插件，When 点击动作，Then 1 秒内状态变为"运行中"并开始显示输出 | 8 |
| US-2 | 作为**用户**，我想**看到实时输出和成败**，以便知道脚本有没有成功 | 输出按 stdout/stderr 区分颜色；结束后显示 ✓/✗ 和用时 | 5 |
| US-3 | 作为**用户**，我想**能中止卡住的任务**，以便释放端口和 CPU | 点击停止后整个进程树退出，端口被释放，状态为"已停止" | 5 |
| US-4 | 作为**插件作者**，我想**写一个 manifest.json 就做出插件**，以便同学复制文件夹就能用 | 复制到工作区文件夹并刷新后即可出现；相对路径脚本在另一台电脑也能运行 | 5 |
| US-5 | 作为**普通用户**，我想**在商店里一键安装开源工具**，以便不用配 Python 环境 | 点击安装后插件出现在侧栏；需要运行时则自动下载并校验；失败时不留残骸 | 13 |
| US-6 | 作为**用户**，我想**用一句话描述需求找插件**，以便不知道工具名字也能找到 | 输入"找一个 Word 转 PDF 插件"，返回候选及许可证；确认后才安装 | 13 |
| US-7 | 作为**用户**，我想**让某个动作每天定时或在下载文件夹来新文件时自动运行**，以便不用人盯着 | 规则校验不合法时提示原因；到点执行；完成后通知；工作台关闭期间错过的可补跑 | 13 |
| US-8 | 作为**开发者**，我想**一键查看并结束占用端口的进程**，以便快速解决"端口被占用" | 列出常用端口的占用进程；系统关键进程受保护；确认后结束；结束前重新核对 PID | 8 |
| US-9 | 作为**用户**，我想**把多个动作串成流水线**，以便"下载 → 转写 → 总结"一次完成 | 只有类型匹配的动作能串联；前一步产物作为后一步输入 | 13 |
| US-10 | 作为**Mac 用户**，我想**在 macOS 上也能用**，以便和 Windows 同学共享插件 | CI 三平台通过；跨平台插件在 macOS 上可以执行 | 8 |
| US-11 | 作为**非技术用户**，我想**界面有中文且错误提示看得懂**，以便自己解决问题 | 一键切换中英；错误信息说明原因 | 3 |
| US-12 | 作为**学生**，我想**在工作台里打开学校的 MUST/Moodle**，以便不用切换浏览器 | 应用门户中可添加入口；只允许 http/https | 5 |

**完成定义（Definition of Done）**：代码合入主分支（通过 PR 并经过评审）；有对应的自动化测试且全部通过；Windows 上手工走查通过（跨平台功能要求 CI 三平台通过）；README 或文档已更新；PO 验收通过。

## 4. 冲刺（Sprints）

> ppt：冲刺 2–4 周、时间盒固定、每个冲刺产出可交付增量。下表冲刺边界依据 Git 提交时间整理。

| 冲刺 | 时间 | 冲刺目标（Sprint Goal） | 完成的待办 | 可交付增量（证据） |
| --- | --- | --- | --- | --- |
| Sprint 0 | 10/12 – 10/25 | 做出能跑的骨架：导入包 → 出按钮 → 执行 → 看到输出 | PB-01, 02 | 10/25 首次提交 v0.1；README 团队分工 |
| Sprint 1 | 10/26 – 11/15 | 稳定执行层，补齐安全与测试 | PB-03–06 | `resolve-run` 等模块；《需求分析报告》《软件测试设计与执行报告》（11/15） |
| Sprint 2 | 11/16 – 11/29 | 从"执行器"变成"工作台"：多工作区、门户、脚本插件 | PB-07–09 | 11/26–27 AI 助手工作区、应用门户、统一工作区管理；11/28 合并 PR #1 朋友圈助手 |
| Sprint 3（进行中，今天 12/10 是第 11 天） | 11/30 – 12/13 | 插件生态与自动化：开发工具 + 商店 + 让工作台"自己干活" | PB-10–18 | 已提交：12/04 深浅色与导航；12/05–06 合并 PR #2 开发面板、端口进程，完善 SDK；12/07 插件商店；12/08 六个商店插件、任务面板、通知、后台任务、13 个默认插件。已实现但未提交：便携运行时、主页、命令面板、桌宠、流水线、自动任务、Splugin、三平台 CI |
| Sprint 4（计划） | 12/14 – 12/27 | 发布与验收 | PB-18 收尾、PB-19、PB-21 + 缺陷修复 | 安装包、最终报告 |

> 说明：Sprint 1 是 3 周（含期中周），其余都是 2 周，都在 ppt 规定的 2–4 周范围内。Sprint 3 的工作量明显偏大（PB-10–18 共 87 点），这本身就是一个估算问题，应在回顾会上讨论（见 Part 4 风险 R6）。

## 5. 每个冲刺的"敏捷四会"安排（ppt 6.Scrum 四个仪式）

| 会议 | 时间安排 | 时长（时间盒） | 参与者 | 输入 → 输出 |
| --- | --- | --- | --- | --- |
| **冲刺计划会（Sprint Planning）** | 冲刺第 1 天（周一）晚 | 2 周冲刺 ≤ 2 小时 | 全员，PO 讲目标 | 产品待办 + 团队容量 → 冲刺目标 + 冲刺待办（故事拆成 ≤ 1 天的任务） |
| **每日站会（Daily Stand-up）** | 每天 22:00 线上（课程项目，按课表调整为工作日每天） | ≤ 15 分钟 | 开发团队，SM 主持 | 三个问题：昨天做了什么 / 今天做什么 / 有什么障碍 → 更新看板和燃尽图 |
| **冲刺评审会（Sprint Review / Demo）** | 冲刺最后一天 | ≤ 1 小时 | 全员 + 邀请同学试用 | 现场演示增量 → PO 验收，收集反馈，调整产品待办 |
| **冲刺回顾会（Sprint Retrospective）** | 评审会之后 | ≤ 45 分钟 | 全员，SM 主持 | 做得好 / 待改进 / 行动项 → 下个冲刺的改进措施 |

**以 Sprint 3 为例的日程（截至 12/10）**

| 日期 | 事件 |
| --- | --- |
| 11/30（一） | 计划会：目标"插件生态"，领取 PB-10–14，共 40 点；冲刺中 PO 追加 PB-15–17（范围蔓延，见风险 R6） |
| 12/01 – 12/12 | 每日站会。例如站会上暴露的障碍"Mac 上打开终端失败"，12/06 提交 "Open macOS Terminal through Launch Services" 解决 |
| 12/13（日，计划） | 评审会：演示商店一键安装、端口进程插件、自动任务、Splugin；PO 验收并调整待办 |
| 12/13（日，计划） | 回顾会：建议的议题是"功能做完就提交，避免大量未提交改动""冲刺中途不再追加故事""修复 coverage 脚本在 macOS 上失效的问题" |

**当前冲刺的真实问题（可在答辩中如实说明）**：截至 12/10，有大量改动（97 个修改文件、104 个新增文件或目录）还没提交。这违背了"小步提交、持续集成"，应作为本次回顾会的重点。

## 6. 使用领歌（Leangoo）或 Trello 进行敏捷开发与测试

**看板设计（以 Trello 为例；领歌的"敏捷项目"模板结构相同）**

| 列表（List） | 放什么 | 规则 |
| --- | --- | --- |
| Product Backlog | PB-xx 卡片，按 PO 排序 | 只有 PO 能调整顺序 |
| Sprint Backlog | 本冲刺领取的故事及拆出的任务 | 计划会上确定 |
| To Do | 当天可开始的任务 | |
| In Progress | 正在做 | WIP 上限：每人 ≤ 2 张 |
| Code Review / PR | 已提交 PR，等评审 | 至少 1 人评审 |
| Testing | 写或跑测试、跨平台走查 | 测试卡片挂在对应故事下 |
| Done | 满足完成定义 | SM 每日更新燃尽图 |
| Bugs | 缺陷卡（标签：严重 / 一般 / 轻微） | 来自测试或评审会 |

**卡片要素**：标题（US-x）、描述（用户故事 + 验收条件）、清单（任务拆分）、标签（界面 / 执行 / 商店 / 测试 / 缺陷）、成员、截止日期、故事点（Trello 用自定义字段或 Power-Up；领歌自带故事点和燃尽图）、附件（PR 链接、截图）。

**测试如何在看板上运转（ppt 11 敏捷测试）**

1. 每张故事卡的验收条件就是验收测试用例的来源，例如 US-7 → 自动任务边界值用例。
2. 故事进入 Testing 列时，挂上对应测试文件（如 `test/automation.test.js`）和 CI 结果。
3. 发现缺陷就新建 Bug 卡，链接到原故事；修复后回到 Testing，回归通过后才进 Done。
4. 燃尽图（领歌自动生成）每天由站会更新，评审会上展示。

**Sprint 3 燃尽数据示例【估算口径】**（冲刺中途追加故事，所以 D6 的剩余点不降反升，这正是燃尽图暴露范围蔓延的典型样子）

| 天 | D0 | D2 | D4 | D6 | D8 | D10 | D12 | D14 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 理想剩余点 | 40 | 34 | 29 | 23 | 17 | 11 | 6 | 0 |
| 实际剩余点 | 40 | 37 | 31 | 62（+34 追加） | 45 | 29 | — | — |

> 答辩时建议放一张真实的看板截图。如果目前没有在用看板，请在答辩前把上面的待办和故事录进领歌或 Trello 再截图，不要伪造截图。

---

# Practice 4 项目管理

> ppt 依据：8.Managing Software Project —— 项目三约束（范围、时间、成本）；团队结构（无我型 Egoless、首席程序员 Chief programmer、严格层级 Strict hierarchy）；所需技能角色；挣值分析（BCWS / BCWP(EV) / ACWP）；甘特图（里程碑用 ◆）；PERT（关键路径）；项目计划结构；项目管理中的困难与风险。

## 1. 团队成员的详细分工与任务

### 1.1 角色与技能矩阵（ppt：Skills needed on a team）

| 成员 | Scrum 角色 | 兼任的技能角色（ppt） | 主责模块 | 备份 |
| --- | --- | --- | --- | --- |
| Rayes | PO | 项目经理、需求/文档专家 | 产品待办、用户故事与验收条件、需求文档、商店目录选品（75 项的价值与许可证评估） | Emma |
| Emma | SM | 配置管理员、测试负责人 | 看板与燃尽图、四个会议、Git 分支与 PR 规范、测试计划与测试报告、CI | Rayes |
| Han | 开发 | 架构师、技术专家（执行层） | 主进程、执行引擎、插件 SDK、跨平台进程管理、开发面板 / 端口进程插件、安全基线 | Suzy |
| Suzy | 开发 | UI 设计、技术专家（界面层） | 界面外壳、深浅色、导航、AI 助手工作区、应用门户、主页 / 桌宠 / 装饰、i18n | Han |

> Git 证据：`Suzy-create` 的提交是界面与 AI 助手、门户相关（11/26–12/04）；`Rayes` 补充了 README 团队分工；`Han-10` 有提交记录；PR #1、#2 来自外部贡献者。仓库中大部分提交集中在一个账号上，答辩前请按真实情况核对"账号 → 成员"的对应关系，以及上表中的主责分配。

### 1.2 按冲刺的任务分配（WBS 与负责人）

| WBS | 工作包 | 负责人 | 协作 | 预算工时【估算】 | 计划周 |
| --- | --- | --- | --- | --- | --- |
| 1 | 需求与领域分析、需求报告 | Rayes | 全员 | 40 | W1–W2 |
| 2 | 架构与安全设计 | Han | Suzy | 40 | W2–W3 |
| 3 | v0.1 外壳 + 执行 + 实时输出 | Han、Suzy | — | 80 | W2–W3 |
| 4 | 执行层稳定、运行目录、停止进程树、安全基线 | Han | Emma（测试） | 60 | W4–W6 |
| 5 | v0.1 测试设计与测试报告 | Emma | Han | 40 | W5–W6 |
| 6 | 多工作区、应用门户、AI 助手工作区、脚本 SDK | Suzy、Han | — | 80 | W6–W7 |
| 7 | 开发工具插件 + 宿主 SDK 完善 | Han | — | 40 | W8 |
| 8 | 插件商店 + 商店插件 | Han、Rayes（选品） | Suzy（界面） | 80 | W8–W9 |
| 9 | 自动任务、流水线、主页、桌宠、AI 安装 | Suzy、Han | — | 100 | W10–W11（原计划） |
| 10 | 三平台 CI + 便携运行时 | Emma、Han | — | 30 | W10 |
| 11 | 系统测试、回归、性能测试 | Emma | 全员 | 30 | W11–W12 |
| 12 | 发布、最终报告、答辩 | Rayes | 全员 | 20 | W12–W13 |
| | **合计（BAC）** | | | **640 人时** | W1=10/12 起 |

## 2. 项目管理中的风险与挑战

### 2.1 风险登记表（概率 / 影响：高 H、中 M、低 L）

| ID | 风险 | 概率 | 影响 | 应对措施 | 当前状态 |
| --- | --- | --- | --- | --- | --- |
| R1 | **安全风险**：工作台本质是执行本机命令，第三方插件可能有恶意命令 | M | H | 渲染进程沙箱、preload 白名单、iframe 不同源、协议防穿越、执行前展示命令、安装前确认；未来做签名 | 已控制，但发现纵深防御缺陷 D-7（见 Part 6&7） |
| R2 | **跨平台差异**：路径分隔符、编码、进程树、终端打开方式 | H | M | 集中封装（`plugin-system`、`killTree`）、CI 三平台矩阵 | 已发生并解决（如 macOS 终端打开问题） |
| R3 | **范围蔓延**：Sprint 3 中途追加流水线、自动任务、AI 等故事 | H | H | PO 守住冲刺目标，新需求进待办，下个冲刺再排 | **已发生**，燃尽图 D6 出现反弹 |
| R4 | **集成风险**：大量改动未提交（97 个修改文件、104 个新增项） | H | H | 小步提交、功能分支 + PR、每天合并 | **正在发生**，需立即处理 |
| R5 | **第三方开源依赖**：上游许可证、版本变化，下载源失效 | M | M | 只收录有明确许可证的项目；固定提交；SHA-256 校验；保留上游许可证 | 已控制 |
| R6 | **估算不准**：故事点经验不足，大故事（13 点）偏多 | H | M | 拆分为 ≤ 8 点；用历史速度校准 | 已发生 |
| R7 | **AI 模型体积与算力**：Qwen3-4B 权重大，Windows 安装包未包含 | H | M | 模型可选；云接口兜底；规划模型下载器（PB-19） | 部分缓解 |
| R8 | **人员可用性**：考试周、多门课冲突 | M | M | 冲刺计划按实际容量；关键模块设备份人 | 持续关注 |
| R9 | **测试覆盖不足**：main.js 行覆盖率只有 58.8%；Electron UI 测试需要图形环境 | M | M | 补主进程新增分支的测试；UI 测试纳入 CI | 待改进 |
| R10 | **体积与性能**：默认插件复制约 1 GB（测试脚手架注释中有记录），首次启动慢、占磁盘 | M | M | 默认插件按需安装；精简内置包 | 待改进 |

### 2.2 管理挑战（对应 ppt 中的 difficulties）

1. **估算难**：新技术栈（Electron 安全模型、三平台）没有历史数据，导致 Sprint 3 严重超载。
2. **需求变化快**：试用反馈不断带来新想法，PO 难以拒绝。
3. **沟通与协作**：课余时间不一致，线上站会出勤难保证。
4. **质量与进度的平衡**：功能推进快，测试和文档跟不上（v0.1 的测试报告已经过时）。
5. **AI 编程工具的管理**：仓库中有 AI 辅助生成的提交（如 `Codex`），需要人工评审和测试把关，工时统计口径也要统一。

## 3. 成本估算（挣值分析）

> ppt 定义：**BCWS**（计划工作的预算成本，PV）、**BCWP / EV**（已完成工作的预算成本，挣值）、**ACWP**（已完成工作的实际成本，AC）。
> 衍生指标：SV = EV − PV；CV = EV − AC；SPI = EV / PV；CPI = EV / AC；EAC = BAC / CPI。
> 成本单位用**人时**，按学生项目的参考价 ¥50/人时可换算成金额（BAC = 640 人时 ≈ ¥32,000）。
> **以下实际工时为估算/示例口径，答辩前请用团队真实工时记录替换。**

### 3.1 累计数据（W1 = 10/12；状态日期 W9 = 12/10）

| 周 | W1 | W2 | W3 | W4 | W5 | W6 | W7 | W8 | **W9** | W10 | W11 | W12 | W13 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| BCWS（PV） | 20 | 100 | 160 | 180 | 220 | 300 | 340 | 420 | **460** | 540 | 605 | 630 | 640 |
| BCWP（EV） | 20 | 95 | 160 | 175 | 215 | 300 | 345 | 450 | **564** | | | | |
| ACWP（AC） | 22 | 105 | 170 | 190 | 235 | 320 | 365 | 470 | **600** | | | | |

EV 在 W9 的构成：工作包 1–8 全部完成，合计 460；工作包 9 完成约 80%，计 80；工作包 10 完成约 80%，计 24。所以 EV = 564。

### 3.2 挣值图（三条曲线）

```mermaid
xychart-beta
  title "挣值分析（人时，累计）"
  x-axis [W1, W2, W3, W4, W5, W6, W7, W8, W9, W10, W11, W12, W13]
  y-axis "人时" 0 --> 700
  line [20, 100, 160, 180, 220, 300, 340, 420, 460, 540, 605, 630, 640]
  line [20, 95, 160, 175, 215, 300, 345, 450, 564]
  line [22, 105, 170, 190, 235, 320, 365, 470, 600]
```

> 三条线依次是 BCWS（计划）、BCWP（挣值）、ACWP（实际）。如果 Mermaid 不支持 xychart，可以把 3.1 的表格粘到 Excel 中画折线图。

### 3.3 指标计算与解读（状态日期 W9）

| 指标 | 计算 | 结果 | 含义 |
| --- | --- | --- | --- |
| SV 进度偏差 | 564 − 460 | **+104 人时** | 进度**超前**：W10–11 的自动化、AI 工作提前做了 |
| CV 成本偏差 | 564 − 600 | **−36 人时** | 成本**超支**：Sprint 3 加班，范围蔓延导致返工 |
| SPI | 564 / 460 | **1.23** | > 1，超前 |
| CPI | 564 / 600 | **0.94** | < 1，每投入 1 人时只挣到 0.94 人时的预算价值 |
| EAC 完工估算 | 640 / 0.94 | **≈ 681 人时** | 按现在的效率，完工总成本约 681 人时 |
| ETC 尚需 | 681 − 600 | ≈ 81 人时 | |
| VAC 完工偏差 | 640 − 681 | ≈ −41 人时（−6%） | 可以接受（< 10%）；后续冲刺要控制范围 |

**结论**：进度超前、成本略超，典型的"靠加班和提前抢做换来的超前"。这和风险 R3（范围蔓延）、R4（未提交改动）相互印证。措施是 Sprint 4 不加新功能，只做合入、测试、发布。

## 4. 进度与里程碑（甘特图与 PERT）

### 4.1 里程碑

| 里程碑 ◆ | 日期 | 交付物 | 状态 |
| --- | --- | --- | --- |
| M1 v0.1 原型 | 10/25 | 外壳 + 工作区包 + 执行 + 实时输出 | ✅ |
| M2 需求与测试基线 | 11/15 | 需求分析报告、测试设计与执行报告 | ✅ |
| M3 多工作区版本 | 11/29 | 应用门户、AI 助手工作区、脚本插件 | ✅ |
| M4 v0.2 插件生态 | 12/13 | 插件商店、开发工具插件、通知与后台任务、自动化 | 🟡 进行中（功能已实现，待合入） |
| M5 发布候选 RC | 12/27 | 三平台安装包、回归测试通过 | ⏳ |
| M6 最终交付 / 答辩 | 01/11 | 最终报告、演示 | ⏳ |

### 4.2 甘特图

```mermaid
gantt
  title 可插件化工作台 进度计划（基线）
  dateFormat YYYY-MM-DD
  axisFormat %m/%d
  section 需求与设计
  A 需求与领域分析        :done, A, 2026-10-12, 10d
  B 架构与安全设计        :done, B, after A, 7d
  section 开发
  C v0.1 外壳与执行       :done, C, after B, 7d
  D 执行层稳定与安全      :done, D, after C, 14d
  F 多工作区/门户/SDK     :done, F, after D, 14d
  G 开发工具插件          :done, G, after F, 7d
  H 插件商店              :done, H, after F, 10d
  I 自动化/主页/AI        :active, I, after H, 14d
  J 跨平台 CI/便携运行时  :active, J, after H, 7d
  section 测试与发布
  E 测试设计与报告(v0.1)  :done, E, after C, 10d
  K 系统测试与回归        :K, after I, 10d
  L 发布与答辩            :L, after K, 5d
  section 里程碑
  M1 v0.1 原型            :milestone, done, 2026-10-25, 0d
  M2 需求与测试基线       :milestone, done, 2026-11-15, 0d
  M3 多工作区版本         :milestone, done, 2026-11-29, 0d
  M4 v0.2 插件生态        :milestone, 2026-12-13, 0d
  M5 发布候选             :milestone, 2026-12-27, 0d
  M6 最终交付             :milestone, 2027-01-11, 0d
```

> 甘特图是计划基线。实际进度超前（SPI 1.23）：I、J 已大部分完成，K 可以提前开始。

### 4.3 PERT 图与关键路径

**活动表**（工期单位：天）

| 活动 | 名称 | 工期 | 紧前活动 | ES | EF | LS | LF | 时差 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | 需求与领域分析 | 10 | — | 0 | 10 | 0 | 10 | **0** |
| B | 架构与安全设计 | 7 | A | 10 | 17 | 10 | 17 | **0** |
| C | v0.1 外壳与执行 | 7 | B | 17 | 24 | 17 | 24 | **0** |
| D | 执行层稳定与安全 | 14 | C | 24 | 38 | 24 | 38 | **0** |
| E | 测试设计与报告 | 10 | C | 24 | 34 | 66 | 76 | 42 |
| F | 多工作区 / 门户 / SDK | 14 | D | 38 | 52 | 38 | 52 | **0** |
| G | 开发工具插件 | 7 | F | 52 | 59 | 69 | 76 | 17 |
| H | 插件商店 | 10 | F | 52 | 62 | 52 | 62 | **0** |
| I | 自动化 / 主页 / AI | 14 | H | 62 | 76 | 62 | 76 | **0** |
| J | 跨平台 CI / 便携运行时 | 7 | H | 62 | 69 | 69 | 76 | 7 |
| K | 系统测试与回归 | 10 | E, G, I, J | 76 | 86 | 76 | 86 | **0** |
| L | 发布与答辩 | 5 | K | 86 | 91 | 86 | 91 | **0** |

```mermaid
flowchart LR
  S((开始)) --> A[A 需求 10]
  A --> B[B 设计 7] --> C[C v0.1 7]
  C --> D[D 执行层 14] --> F[F 工作区/SDK 14]
  C --> E[E 测试设计 10]
  F --> G[G 开发工具 7]
  F --> H[H 商店 10]
  H --> I[I 自动化/AI 14]
  H --> J[J CI/运行时 7]
  E --> K[K 系统测试 10]
  G --> K
  I --> K
  J --> K
  K --> L[L 发布 5] --> T((结束))
  classDef crit fill:#ffd6d6,stroke:#c00,stroke-width:2px;
  class A,B,C,D,F,H,I,K,L crit;
```

**关键路径：A → B → C → D → F → H → I → K → L，总工期 91 天**（10/12 → 01/11）。
- 关键路径上的活动时差为 0，任何延误都会推迟最终交付。所以 PO 把"商店 H"和"自动化 I"放在最高优先级，并让最强的开发者负责。
- E（时差 42 天）、G（17 天）、J（7 天）有浮动时间，可以在人手紧张时后移。

## 5. 团队结构（Egoless / Chief programmer / Strict hierarchy）

| ppt 结构 | 特点 | 优点 | 缺点 | 本团队适用性 |
| --- | --- | --- | --- | --- |
| 无我型（Egoless / democratic） | 人人平等，集体决策，共同拥有代码 | 沟通充分、士气高、适合解决难题 | 决策慢，人多时沟通成本高（n(n−1)/2） | Scrum 自组织团队的理念与之一致；4 人时只有 6 条沟通线，成本可控 |
| 首席程序员型（Chief programmer） | 一位资深者负责架构和关键代码，其他人辅助 | 决策快，架构一致 | 依赖个人，首席成为瓶颈或单点风险 | 仓库提交明显集中在一个主力开发者身上，实际上带有首席程序员色彩 |
| 严格层级型（Strict hierarchy） | 层层汇报 | 适合大团队 | 层级多、反馈慢 | 不适合 4 人团队 |

**我们的选择：以"无我型（Scrum 自组织）"为基础的混合结构，在技术上设"首席架构"。**

- **日常工作采用无我型**：任务在站会上自主领取；代码通过 PR 互相评审，集体拥有；回顾会上平等讨论。这符合 ppt 中 Scrum "自组织、跨职能"的要求。
- **架构与安全决策由首席把关**：主进程、IPC 白名单、安全配置这类"一错就是安全事故"的代码，由主责开发者（首席）做最终评审，保证架构一致性（Part 2 的 D1–D3）。
- **PO 对"做什么"有最终决定权**，SM 对"怎么协作"负责，从而避免首席程序员结构下"一个人说了算"的问题。
- **如实反思**：目前提交过度集中在一个人身上，存在单点风险（R8）和巴士因子 = 1 的问题。改进措施是结对编程、轮换模块负责人，让 Han 和 Suzy 都能独立修改执行层和界面层。

---

# Practice 5 测试计划与等价类用例

> ppt 依据：7.Software Testing（V 模型、测试层次、测试计划内容、测试用例要素、问题报告流程、测试团队）、9.Black-box（等价类划分）、11.Agile Testing。

## 1. 完成 Part 1–4

Part 1–4 的内容见本文前四章：需求、设计、敏捷、项目管理。测试计划中的需求编号（FR / NFR）、子系统编号和冲刺安排都与前文一致，以保证可追溯。

## 2. 测试计划（Test Plan）

> 结构按 ppt 的测试计划要素：目标、范围、测试项、策略、环境、进度与后勤、进入/退出准则、用例、问题报告流程、角色、风险、交付物。

### 2.1 测试目标

1. **验证（Verification）**：系统是否正确实现了 FR-1 至 FR-20，即"我们是否正确地构造了产品"。
2. **确认（Validation）**：系统是否解决了 P1–P8，即"我们是否构造了正确的产品"，通过验收测试和用户试用完成。
3. 重点保证 NFR-1 安全、NFR-3 可靠性、NFR-5 跨平台。
4. 在发布前发现并修复所有"严重"级缺陷。

### 2.2 测试范围

| 范围内 | 范围外 |
| --- | --- |
| 清单校验、运行目录、执行与停止、脚本 SDK、商店安装与回滚、自动任务、流水线、主页、通知、自定义协议、IPC、插件 UI 协议、三平台兼容 | 第三方上游工具自身的功能正确性（如 yt-dlp 能否下载某网站）；AI 模型的回答质量（只测结构化输出格式）；操作系统本身的缺陷 |

### 2.3 测试层次与策略（V 模型）

| 层次 | 对应开发阶段 | 对象 | 方法 | 工具 / 文件 |
| --- | --- | --- | --- | --- |
| 单元测试 | 详细设计 | lib 模块：`resolve-run`、`action-spec`、`automation`、`pipeline`、`plugin-store`、`home`、`decor`、`ai`… | 白盒（逻辑覆盖、基本路径）+ 黑盒 | `node:test`、`test/*.test.js` |
| 集成测试 | 概要设计 | main.js 与 IPC、协议、安装、执行链路 | 桩 + 驱动；自顶向下 + 自底向上（三明治） | `test/lib/harness.js`、`test/integration.test.js` |
| 系统测试 | 需求分析 | 完整 Electron 应用 | 黑盒：功能、跨平台、安全、性能 | `test/electron-*.js`、CI 三平台矩阵、手工走查 |
| 验收测试 | 用户需求 | 用户故事的验收条件 | Alpha（组内）+ Beta（同学试用） | 验收清单、评审会演示 |
| 回归测试 | 每次修改 | 全部自动化用例 | 自动执行 | `node test/run-all.js`、CI |

**测试设计技术**：等价类划分、边界值分析、因果图、决策表（黑盒）；语句、判定、条件、判定/条件、条件组合、路径覆盖与基本路径法（白盒）。

**敏捷测试做法**（ppt 11）：每个用户故事的验收条件直接转成测试用例；新功能必须带测试才算 Done；CI 每次推送自动运行。

### 2.4 测试环境

| 环境 | 配置 |
| --- | --- |
| Windows | Windows 11 / Windows Server 2025（CI），Node ≥ 22.12，Electron 45 |
| macOS | macOS 15（CI）；本地 macOS（Darwin 25）+ Node v26.13.1（本次实测环境） |
| Linux | Ubuntu 24.04（CI） |
| 测试数据 | 临时用户数据目录（mkdtemp，测完删除）、样例工作区包、含中文 / 空格 / `&` 的路径 |

### 2.5 进度与后勤

| 时间 | 测试活动 | 负责人 |
| --- | --- | --- |
| 每个冲刺 | 新功能单元测试与集成测试（随开发进行） | 开发者本人 |
| 每个冲刺最后 2 天 | 回归测试 + 跨平台走查 | Emma |
| 12/14 – 12/20 | 系统测试（功能、安全、性能 NFR-4） | Emma + 全员 |
| 12/21 – 12/27 | 验收测试：Alpha 组内、Beta 邀请 5 位同学试用 | Rayes |
| 发布前 | 全量回归，三平台 CI 全绿 | Emma |

### 2.6 进入与退出准则

- **进入准则**：代码已提交到分支；能正常构建；被测功能的需求或验收条件已明确。
- **退出准则**：
  1. 全部自动化用例通过。
  2. 没有未关闭的"严重"缺陷，"一般"缺陷有处理计划。
  3. 核心模块 `resolve-run`、`action-spec`、`automation` 的判定覆盖率达到 100%；main.js 行覆盖率 ≥ 70%（当前 58.8%，未达标）。
  4. 三平台 CI 全绿。
  5. 所有用户故事的验收条件都已验证。

### 2.7 测试用例格式（ppt：用例要素）

`用例编号 | 测试项 | 前置条件 | 输入 / 步骤 | 预期结果 | 实际结果 | 通过 / 失败`

### 2.8 问题报告流程（缺陷生命周期）

```
新建 New → 确认 Open（SM 分级：严重 / 一般 / 轻微）→ 分配 Assigned → 修复 Fixed
   → 回归验证 Verified → 关闭 Closed
              └ 验证不通过 → 重新打开 Reopened → Assigned
```

缺陷卡片记录在看板的 Bugs 列，内容包括：编号、复现步骤、预期与实际、环境、严重程度、截图或日志、关联的用户故事。

### 2.9 角色、风险与交付物

- **角色**：测试负责人 Emma；开发者负责单元测试；PO 负责验收；邀请同学做 Beta 测试。
- **风险**：Electron UI 测试需要图形环境；三平台设备不足（用 CI 弥补）；上游下载源不稳定（用本地包测安装逻辑）。
- **交付物**：测试计划（本节）、测试用例集、自动化脚本、测试报告（执行结果 + 缺陷清单 + 覆盖率）。

## 3. 黑盒测试用例：等价类划分

> 被测对象：**自动任务规则校验** `normalize(raw)`（`lib/automation.js`），对应 FR-12、US-7、UC-15。
> 选择理由：它是用户直接填写的表单，输入种类多，适合等价类划分。

### 3.1 输入条件与等价类划分

| 输入条件 | 有效等价类 | 编号 | 无效等价类 | 编号 |
| --- | --- | --- | --- | --- |
| 规则对象 | 非空对象 | V1 | null / 非对象 | I1 |
| 插件动作 | workspaceId、actionId 都是非空字符串 | V2 | 缺 workspaceId | I2 |
| | | | actionId 为空串 | I3 |
| 触发类型 type | daily / interval / folder / start（4 个有效子类） | V3a–V3d | 其它值（如 weekly） | I4 |
| | | | 缺少 trigger | I5 |
| daily.time | `HH:MM`，00–23 : 00–59，两位数 | V4 | 小时只有一位（8:30） | I6 |
| | | | 小时越界（24:00） | I7 |
| | | | 分钟越界（12:60） | I8 |
| daily.days | 至少一个 0–6 的整数（会去重和排序） | V5 | 空数组 | I9 |
| | | | 全部不合法（7、−1、1.5） | I10 |
| interval.minutes | 5–10080 的整数 | V6 | 非数字（abc） | I11 |
| | | | 小数（2.5） | I12 |
| | | | < 5 或 > 10080（边界值见 Part 6&7） | I13 |
| folder.dir | 绝对路径 | V7 | 相对路径 | I14 |
| folder.exts | 可选；可用多种分隔符；会规范化（去掉 `*.`、转小写） | V8 | （无无效类：会被宽容规范化） | — |
| input | ≤ 2000 字符 | V9 | > 2000 字符（不报错，截断为 2000，属于健壮性处理） | V9' |

### 3.2 测试用例（覆盖有效类时一个用例尽量覆盖多个有效类；每个无效类单独一个用例）【实测：2026-12-10，全部符合预期】

| 用例 | 覆盖等价类 | 输入（trigger 部分；其余字段合法） | 预期结果 | 实际结果 | 结论 |
| --- | --- | --- | --- | --- | --- |
| EC-01 | V1 V2 V3a V4 V5 | daily, `08:30`, days [1,2,3,4,5] | 合法，原样保存 | `{type:'daily',time:'08:30',days:[1,2,3,4,5]}` | 通过 |
| EC-02 | V3b V6 | interval, 60 | 合法 | `{type:'interval',minutes:60}` | 通过 |
| EC-03 | V3c V7 V8 | folder, `/Users/x/Downloads`, exts `*.PDF, docx；.mp4` | 合法，扩展名规范化 | exts = `['pdf','docx','mp4']` | 通过 |
| EC-04 | V3d | start | 合法 | `{type:'start'}` | 通过 |
| EC-05 | V5（去重） | daily, days [1,1,'2',9] | 去重并过滤为 [1,2] | `[1,2]` | 通过 |
| EC-06 | V9' | start, input 长 2001 | 截断为 2000 | input.length = 2000 | 通过 |
| EC-07 | I1 | raw = null | 报错 Invalid automation | Invalid automation | 通过 |
| EC-08 | I2 | 缺 workspaceId | 报错 Choose a plugin action to run | 同预期 | 通过 |
| EC-09 | I3 | actionId = '' | 同上 | 同预期 | 通过 |
| EC-10 | I4 | type = weekly | 报错 Choose when to run | 同预期 | 通过 |
| EC-11 | I5 | 无 trigger | 同上 | 同预期 | 通过 |
| EC-12 | I6 | time = `8:30` | 报错 Enter a valid time | 同预期 | 通过 |
| EC-13 | I7 | time = `24:00` | 同上 | 同预期 | 通过 |
| EC-14 | I8 | time = `12:60` | 同上 | 同预期 | 通过 |
| EC-15 | I9 | days = [] | 报错 Choose at least one day | 同预期 | 通过 |
| EC-16 | I10 | days = [7,−1,1.5] | 同上 | 同预期 | 通过 |
| EC-17 | I11 | minutes = 'abc' | 报错 The interval must be between 5 minutes and 7 days | 同预期 | 通过 |
| EC-18 | I12 | minutes = 2.5 | 同上 | 同预期 | 通过 |
| EC-19 | I14 | folder, dir = `Downloads` | 报错 Choose a folder to watch | 同预期 | 通过 |

> 执行方式：脚本调用真实的 `normalize()`（与仓库中的 `test/automation.test.js` 互补）。建议把这批用例并入 `test/automation.test.js`，作为回归用例。

---

# Practice 6 & 7 黑盒、白盒、集成测试与 CMMI

> ppt 依据：9.Black-box（等价类、边界值 4n+1、决策表、因果图及约束 E/I/O/R/M）、10.White-box（控制流图、V(G)、逻辑覆盖六个层次、基本路径四步法）、7.Software Testing（集成策略、桩与驱动）、12.CMMI（五级分级）。

## 0. 本次实测的总体结果【实测 2026-12-10，macOS + Node v26.13.1】

| 测试集 | 用例数 | 结果 |
| --- | --- | --- |
| `node test/run-all.js`（课程测试套件：运行目录 10、等价类 + 边界值 38、因果图 + 决策表 14、白盒 25、桩 + 驱动集成 35、真实进程 3） | 125 | **125 / 125 通过** |
| `node --test`（plugin-store、simple-panel、reminders、local-tools、home、ypm、pipeline、ai、automation、decor、czkawka、pixel-agents、moments-agent） | 109 | **109 / 109 通过** |
| 本文新设计并执行的用例（下文 1–2 节：清单、自动任务、SDK 整数输入、resolveRun 路径） | 94 | **全部符合预期**（功能均符合预期；结合代码审查共发现 5 处缺陷，其中 1 处是安全设计缺陷，见第 5 节） |
| 覆盖率（修复版 coverage 脚本） | — | `lib/resolve-run.js` **100%**；`main.js` **58.8%**（686/1166 行）；`plugin-store.js` 68.9%；`workspace-install.js` 71.1% |
| Electron 界面自动化（`test:electron:*`） | — | 本次未运行（需要图形环境），列入系统测试计划 |

## 1. 四种黑盒方法与测试用例

### 1.1 等价类划分 —— 动作定义校验 `validateAction()`（`lib/action-spec.js`）

> Part 5 已用自动任务做了等价类，这里换一个对象：插件清单中的动作定义（FR-1/2，NFR-1 安全）。

| 输入条件 | 有效等价类 | 无效等价类 |
| --- | --- | --- |
| 动作形式 | ① command 是非空字符串；② command 是按平台写的对象，键属于 win32 / darwin / linux / default 且值非空；③ script 是包内相对路径 | ④ 两者都没有；⑤ command 只含空白；⑥ 对象的键不合法（android）；⑦ 对象的值为空；⑧ 空对象；⑨ 数组 |
| script 路径 | ③ 相对路径 `scripts/a.js` | ⑩ Unix 绝对路径；⑪ Windows 盘符路径；⑫ 含 `..`（`../x.js`）；⑬ 反斜杠形式的 `..`（`a\..\..\x.js`）；⑭ 只含空白 |
| args | ⑮ 字符串数组 | ⑯ 含非字符串元素 |
| platforms | ⑰ 未声明，或非空数组且元素 ∈ {win32, darwin, linux} | ⑱ 空数组；⑲ 含非法值（windows）；⑳ 不是数组（字符串 'win32'） |

| 用例 | 覆盖 | 输入 | 预期 | 实际 | 结论 |
| --- | --- | --- | --- | --- | --- |
| BB-EC-01 | ① ⑰ | `{command:'echo hi'}` | 合法 | valid | 通过 |
| BB-EC-02 | ② | `{command:{win32:'dir',darwin:'ls',default:'ls'}}` | 合法 | valid | 通过 |
| BB-EC-03 | ③ ⑮ | `{script:'scripts/a.js',args:['x']}` | 合法 | valid | 通过 |
| BB-EC-04 | ① ⑰ | `{command:'ls',platforms:['darwin','linux']}` | 合法 | valid | 通过 |
| BB-EC-05 ~ 10 | ④ ⑤ ⑥ ⑦ ⑧ ⑨ | 依次为：无命令 / `'   '` / `{android:'x'}` / `{win32:''}` / `{}` / `['ls']` | 报错 Missing command | 6 个都报 "Action 1:Missing command…" | 通过（文案缺空格，见缺陷 D-9） |
| BB-EC-11 ~ 15 | ⑩ ⑪ ⑫ ⑬ ⑭ | `/abs/a.js` / `C:\a.js` / `../x.js` / `a\..\..\x.js` / `'  '` | 报错 Script must be the relative path inside the package | 5 个都符合 | 通过（防目录穿越 ✔） |
| BB-EC-16 | ⑯ | `{script:'a.js',args:[1]}` | 报错 Args must be a string array | 同预期 | 通过 |
| BB-EC-17 ~ 19 | ⑱ ⑲ ⑳ | `platforms: []` / `['windows']` / `'win32'` | 报错 platforms must be a nonempty array… | 同预期 | 通过 |

### 1.2 边界值分析

**(a) 单变量：自动任务间隔 minutes ∈ [5, 10080]（7 天）**

按 ppt：取 min、min+、nom、max−、max（标准 BVA），健壮性 BVA 再加 min−、max+ 以及特殊值。

| 用例 | 取值 | 类型 | 预期 | 实际 | 结论 |
| --- | --- | --- | --- | --- | --- |
| BV-01 | 4 | min− | 拒绝 | 拒绝 | 通过 |
| BV-02 | 5 | min | 接受 | 接受 | 通过 |
| BV-03 | 6 | min+ | 接受 | 接受 | 通过 |
| BV-04 | 5040 | nom | 接受 | 接受 | 通过 |
| BV-05 | 10079 | max− | 接受 | 接受 | 通过 |
| BV-06 | 10080 | max | 接受 | 接受 | 通过 |
| BV-07 | 10081 | max+ | 拒绝 | 拒绝 | 通过 |
| BV-08 | 0 / −5 | 特殊值 | 拒绝 | 拒绝 | 通过 |
| BV-09 | `"30"`（字符串数字） | 类型边界 | 接受（转成 30） | 接受 | 通过 |

**(b) 双变量：每日时间 HH:MM（小时 h ∈ [0,23]，分钟 m ∈ [0,59]）—— 4n+1 = 9 个用例**

单缺陷假设：一个变量取边界值时，另一个变量取标称值（h = 12，m = 30）。

| 用例 | h | m | 输入 | 预期 | 实际 |
| --- | --- | --- | --- | --- | --- |
| BV-10 | 0 (min) | 30 | `00:30` | 接受 | 接受 ✔ |
| BV-11 | 1 (min+) | 30 | `01:30` | 接受 | 接受 ✔ |
| BV-12 | 12 (nom) | 30 | `12:30` | 接受 | 接受 ✔ |
| BV-13 | 22 (max−) | 30 | `22:30` | 接受 | 接受 ✔ |
| BV-14 | 23 (max) | 30 | `23:30` | 接受 | 接受 ✔ |
| BV-15 | 12 | 0 (min) | `12:00` | 接受 | 接受 ✔ |
| BV-16 | 12 | 1 (min+) | `12:01` | 接受 | 接受 ✔ |
| BV-17 | 12 | 58 (max−) | `12:58` | 接受 | 接受 ✔ |
| BV-18 | 12 | 59 (max) | `12:59` | 接受 | 接受 ✔ |
| 健壮性 BV-19 ~ 22 | −1 / 24 / 12 / 12 | 30 / 30 / −1 / 60 | `-1:30` `24:30` `12:-1` `12:60` | 拒绝 | 全部拒绝 ✔ |

**(c) SDK 整数输入 `sdk.integer(msg, min, max)` —— 端口号 [1, 65535]（端口进程插件真实调用）**

该函数在输入非法时会**循环重新提示**，直到用户给出合法值或取消。测试中用"桩"模拟宿主的输入框依次返回答案（见第 3 节驱动写法），记录提示次数。

| 用例 | 用户依次输入 | 预期 | 实际（返回值 / 提示次数） |
| --- | --- | --- | --- |
| BV-23 | `0` → `1` | 0 被拒绝并重新提示，最终返回 1 | 1 / 2 次 ✔ |
| BV-24 | `1` | 1 | 1 / 1 次 ✔ |
| BV-25 | `2` | 2 | 2 / 1 次 ✔ |
| BV-26 | `32768` | 32768 | ✔ |
| BV-27 | `65534` | 65534 | ✔ |
| BV-28 | `65535` | 65535 | 65535 / 1 次 ✔ |
| BV-29 | `65536` → `8080` | 拒绝后返回 8080 | 8080 / 2 次 ✔ |
| BV-30 | `" 8080 "` | 去掉空格后接受 | 8080 / 1 次 ✔ |
| BV-31 | `-1`、`80.5`、`abc`、`""`、`1e3`、`99999999999999999999`（各自后接 `80`） | 都被拒绝 | 都返回 80，每个提示 2 次 ✔ |
| BV-32 | 取消（null） | 返回 null，不再提示 | null / 1 次 ✔ |
| BV-33 | PID：`1` → `2`（min = 2） | 拒绝 1（保护系统进程） | 2 / 2 次 ✔ |
| BV-34 | PID：`2147483647` / `2147483648` → `3` | 接受 max，拒绝 max+ | ✔ / 3（2 次） ✔ |

### 1.3 因果图 —— 执行请求的分派（`ipcMain.handle('wb:run')` → `runScript` / `runAction` → `resolveRun`）

**原因（Causes）**

| 编号 | 原因 |
| --- | --- |
| C1 | 请求 spec 存在 |
| C2 | 所选动作是脚本型（`action.script`） |
| C3 | 动作在当前平台可用（`action.available`） |
| C4 | 同一脚本动作当前没有在运行 |
| C5 | spec.command 非空（命令型） |
| C6 | 运行目录存在 |

**结果（Effects）**

| 编号 | 结果 |
| --- | --- |
| E1 | 启动脚本进程 |
| E2 | 启动命令进程 |
| E3 | 报错"未指定命令" |
| E4 | 报错"当前平台不可用" |
| E5 | 报错"该动作已在运行" |
| E6 | 报错"运行目录不存在" |

**因果关系（布尔表达式）**

- E1 = C1 ∧ C2 ∧ C3 ∧ C4 ∧ C6
- E4 = C1 ∧ C2 ∧ ¬C3
- E5 = C1 ∧ C2 ∧ C3 ∧ ¬C4
- E2 = C1 ∧ ¬C2 ∧ C5 ∧ C6
- E6 = C1 ∧ [(C2 ∧ C3 ∧ C4) ∨ (¬C2 ∧ C5)] ∧ ¬C6
- E3 = ¬C1 ∨ (¬C2 ∧ ¬C5)

**约束**（ppt：原因之间有 E 互斥 / I 至少一个 / O 唯一 / R 要求；结果之间有 M 屏蔽）

- **M（结果屏蔽）**：E1–E6 两两屏蔽，一次请求只产生一个结果。
- **R（要求）**：C3、C4 只在 C2 = 1 时才会被检查（命令型动作在主进程中不检查平台和重复运行，这正是缺陷 D-7、D-8 的来源）。
- C5 对脚本型动作不起作用（脚本命令由清单生成），即 C2 = 1 时 C5 被忽略。

```mermaid
flowchart LR
  C1((C1)) --> A1{∧}
  C2((C2)) --> A1
  C3((C3)) --> A1
  C4((C4)) --> A1
  C6((C6)) --> A1 --> E1([E1 启动脚本])
  C2 --> A4{∧}
  C3 -. ¬ .-> A4 --> E4([E4 平台不可用])
  C4 -. ¬ .-> A5{∧}
  C2 --> A5
  C3 --> A5 --> E5([E5 已在运行])
  C2 -. ¬ .-> A2{∧}
  C5((C5)) --> A2
  C6 --> A2 --> E2([E2 启动命令])
  C6 -. ¬ .-> A6{∨/∧} --> E6([E6 目录不存在])
  C1 -. ¬ .-> O3{∨} --> E3([E3 未指定命令])
  C5 -. ¬ .-> O3
```

### 1.4 决策表

**决策表 1：由上述因果图转换而来（"—"表示无关项，已化简）**

| 条件 \ 规则 | R1 | R2 | R3 | R4 | R5 | R6 | R7 | R8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C1 spec 存在 | F | T | T | T | T | T | T | T |
| C2 脚本型 | — | T | T | T | T | F | F | F |
| C3 平台可用 | — | F | T | T | T | — | — | — |
| C4 未在运行 | — | — | F | T | T | — | — | — |
| C5 命令非空 | — | — | — | — | — | F | T | T |
| C6 目录存在 | — | — | — | T | F | — | T | F |
| **动作** | E3 | E4 | E5 | **E1** | E6 | E3 | **E2** | E6 |

由决策表得到的测试用例（R4、R7 来自真实进程测试，R5、R8 来自集成测试 I-16，R6 来自单元测试 P1）：

| 用例 | 规则 | 输入 | 预期 |
| --- | --- | --- | --- |
| DT-01 | R1 | `invoke('wb:run', null)` | `{ok:false}` 未指定命令 |
| DT-02 | R2 | 只支持 win32 的脚本动作，在 macOS 上执行 | `{ok:false}` "not available on macOS" |
| DT-03 | R3 | 同一脚本动作连续执行两次 | 第二次 "This action is already running" |
| DT-04 | R4 | 合法脚本动作 | 启动成功，返回 runId |
| DT-05 | R5 | 脚本动作 cwd 指向不存在的目录 | "Working directory does not exist" |
| DT-06 | R6 | 命令型，command 为空 | "This action does not declare a command." |
| DT-07 | R7 | 命令型 `echo hi` | 启动，输出 hi，exit 0 |
| DT-08 | R8 | 命令型，cwd 不存在 | 报目录不存在，且**不 spawn**（I-16 已验证） |

**决策表 2：商店安装 `installStorePlugin()`（`lib/plugin-store.js`）**

| 条件 \ 规则 | S1 | S2 | S3 | S4 | S5 | S6 |
| --- | --- | --- | --- | --- | --- | --- |
| 条目在目录中 | F | T | T | T | T | T |
| managedDir 已设置 | — | F | T | T | T | T |
| 有本地包（localSource 且其中有 manifest.json） | — | — | T | F | — | — |
| 要求保留原目录（preserveExisting，或同名目录属于别的插件） | — | — | F | F | T | F |
| 校验 validate 通过 | — | — | T | T | — | F |
| **动作** | 报"未找到条目" | 报错（文案错误，见 D-10） | 原子安装本地包 local-package | 生成 starter 包 github-starter | 装到带后缀的新目录（如 `id-2`），原目录不动 | 回滚，保持安装前状态，报错 |

> 对应自动化测试：`test/plugin-store.test.js`（7 个测试）与集成测试 I-17 ~ I-20 已覆盖 S1、S3、S4、S6；S2、S5 建议补充。

## 2. 两种白盒方法与测试用例

> 被测函数：`resolveRun()`（`lib/resolve-run.js`，决定命令在哪个目录运行，是执行链路的核心）。第二个例子是带循环的 `sdk.integer()`。

```js
function resolveRun(o) {
  const opts = o || {};                                         // ①
  const command = String(opts.command == null ? '' : opts.command);
  const pkgDir = opts.pkgDir ? String(opts.pkgDir) : '';
  const exists = opts.exists || (() => true);
  if (!command.trim())                                          // ② 判定 d1
    return { ok: false, error: 'This action does not declare a command.' };   // ③
  let cwd = pkgDir || undefined; let source = 'package';        // ④
  if (opts.cwd !== undefined && opts.cwd !== null && String(opts.cwd).trim() !== '') {  // ⑤ 判定 d2 (A∧B∧C)
    const p = String(opts.cwd).trim();
    cwd = isAbsolutePath(p)                                      // ⑥ 判定 d3
      ? p                                                        // ⑦
      : (pkgDir ? joinRelative(pkgDir, p) : p);                  // ⑧ 判定 d4 → ⑨ / ⑩
    source = 'cwd';                                              // ⑪
  }
  if (cwd && !exists(cwd))                                       // ⑫ 判定 d5 (D∧E)
    return { ok: false, error: 'Working directory does not exist: ' + cwd };  // ⑬
  return { ok: true, cwd, source };                              // ⑭
}
```

### 2.1 控制流图与环复杂度

```mermaid
flowchart TD
  n1((1)) --> n2{2 d1}
  n2 -- T --> n3((3 return 错))
  n2 -- F --> n4((4))
  n4 --> n5{5 d2}
  n5 -- T --> n6{6 d3}
  n5 -- F --> n12{12 d5}
  n6 -- T --> n7((7))
  n6 -- F --> n8{8 d4}
  n8 -- T --> n9((9))
  n8 -- F --> n10((10))
  n7 --> n11((11))
  n9 --> n11
  n10 --> n11
  n11 --> n12
  n12 -- T --> n13((13 return 错))
  n12 -- F --> n14((14 return ok))
  n3 --> X((出口))
  n13 --> X
  n14 --> X
```

- 节点 N = 15（含虚拟出口），边 E = 19，所以 **V(G) = E − N + 2 = 19 − 15 + 2 = 6**。
- 判定节点 P = 5（d1–d5），所以 V(G) = P + 1 = **6**。
- 区域数也是 6，三种算法结果一致。所以基本路径集包含 **6 条**独立路径。

### 2.2 方法一：逻辑覆盖（六个层次，由弱到强）

**语句覆盖**：每条语句至少执行一次。③、⑦、⑨、⑩、⑬ 互斥，所以至少需要 5 个用例。

| 用例 | 输入 | 经过 | 实际输出【实测】 |
| --- | --- | --- | --- |
| WB-S1 | `{command:'  ', pkgDir:'/pkg'}` | ①②③ | `{ok:false, error:'This action does not declare a command.'}` |
| WB-S2 | `{command:'echo', pkgDir:'/missing', exists:()=>false}` | ①②④⑤⑫⑬ | `{ok:false, error:'Working directory does not exist: /missing'}` |
| WB-S3 | `{command:'echo', cwd:'C:\\tools', pkgDir:'/pkg'}` | …⑤⑥⑦⑪⑫⑭ | `{ok:true, cwd:'C:\\tools', source:'cwd'}` |
| WB-S4 | `{command:'echo', cwd:'scripts', pkgDir:'/pkg'}` | …⑥⑧⑨⑪⑫⑭ | `{ok:true, cwd:'/pkg/scripts', source:'cwd'}` |
| WB-S5 | `{command:'echo', cwd:'scripts', pkgDir:''}` | …⑥⑧⑩⑪⑫⑭ | `{ok:true, cwd:'scripts', source:'cwd'}` |

**判定覆盖**：每个判定取真和取假各一次。WB-S1 到 S5 已满足：d1 由 S1 取 T、其它取 F；d2 由 S3 取 T、S2 取 F；d3 由 S3 取 T、S4 取 F；d4 由 S4 取 T、S5 取 F；d5 由 S2 取 T、S3 取 F。所以 **5 个用例同时满足语句覆盖和判定覆盖**。

**条件覆盖**：复合判定中的每个原子条件都取真和取假（注意 `&&` 短路）。

| 原子条件 | 取 T 的用例 | 取 F 的用例 |
| --- | --- | --- |
| A：cwd !== undefined | S3（cwd 给定） | S2（未给 cwd） |
| B：cwd !== null | S3 | WB-C1 `cwd:null` → 实测 `{ok:true, cwd:'/pkg', source:'package'}` |
| C：cwd.trim() !== '' | S3 | WB-C2 `cwd:'   '` → 实测 `{ok:true, cwd:'/pkg', source:'package'}` |
| D：cwd 为真值 | S2 | WB-C3 `{command:'echo', pkgDir:''}` → `{ok:true, source:'package'}`（cwd 为 undefined） |
| E：!exists(cwd) | S2 | S3 |

**判定 / 条件覆盖**：同时满足判定覆盖和条件覆盖，用例集为 {S1–S5, C1, C2, C3}，共 8 个。

**条件组合覆盖**：考虑短路后，d2 的可行组合是 (F,—,—)、(T,F,—)、(T,T,F)、(T,T,T)，共 4 种；d5 的可行组合是 (F,—)、(T,F)、(T,T)，共 3 种。上面 8 个用例已经覆盖全部 7 种组合。

**路径覆盖**：没有循环，全部路径共 1 + [1 + 3] × 2 = **9 条**，比基本路径数多。需要在 S1–S5 和 C3 的基础上补 3 条：

| 用例 | 路径 | 输入 | 实际输出【实测】 |
| --- | --- | --- | --- |
| WB-P7 | 绝对 cwd 但目录不存在 | `cwd:'/nope', exists:false` | `Working directory does not exist: /nope` |
| WB-P8 | 相对 cwd + 包目录，但目录不存在 | `cwd:'sub', pkgDir:'/pkg', exists:false` | `… /pkg/sub` |
| WB-P9 | 相对 cwd、无包目录，目录不存在 | `cwd:'sub', pkgDir:'', exists:false` | `… sub` |

**覆盖强度比较（ppt 结论）**：语句（5 例）< 判定（5 例）< 条件 / 判定条件（8 例）≤ 条件组合（8 例）< 路径（9 例）。用例越多，发现缺陷的能力越强。

### 2.3 方法二：基本路径法（ppt 四步法）

1. **画控制流图**：见 2.1。
2. **计算环复杂度**：V(G) = 6。
3. **确定基本路径集**（每条路径至少引入一条新边）：

| 路径 | 节点序列 | 新引入的边 |
| --- | --- | --- |
| P1 | 1-2-3 | 2→3 |
| P2 | 1-2-4-5-12-14 | 2→4、5→12、12→14 |
| P3 | 1-2-4-5-12-13 | 12→13 |
| P4 | 1-2-4-5-6-7-11-12-14 | 5→6、6→7 |
| P5 | 1-2-4-5-6-8-9-11-12-14 | 6→8、8→9 |
| P6 | 1-2-4-5-6-8-10-11-12-14 | 8→10 |

4. **为每条路径设计用例**【实测，全部通过】：

| 用例 | 路径 | 输入 | 预期输出 | 实际 |
| --- | --- | --- | --- | --- |
| BP-1 | P1 | `command:'  '` | ok:false，未声明命令 | ✔ |
| BP-2 | P2 | `command:'echo', pkgDir:'/pkg'` | ok:true，cwd:'/pkg'，source:'package' | ✔ |
| BP-3 | P3 | `pkgDir:'/missing', exists→false` | 目录不存在 | ✔ |
| BP-4 | P4 | `cwd:'C:\\tools'` | cwd:'C:\\tools'，source:'cwd' | ✔ |
| BP-5 | P5 | `cwd:'scripts', pkgDir:'/pkg'` | cwd:'/pkg/scripts' | ✔ |
| BP-6 | P6 | `cwd:'scripts', pkgDir:''` | cwd:'scripts' | ✔ |

**补充用例（辅助函数 `isAbsolutePath` / `joinRelative` 的分支）**

| 输入 | 输出 | 说明 |
| --- | --- | --- |
| `cwd:'\\\\srv\\share'` | 按绝对路径处理 | UNC 路径 ✔ |
| `cwd:'a/b', pkgDir:'C:\\pkg'` | `C:\pkg\a/b` | Windows 能接受混合分隔符；可改进为统一 `\` |
| `cwd:'/tools', pkgDir:'C:\\pkg'` | `/tools`（按绝对路径处理） | 旧缺陷 D-1 的设计取舍依然存在：Windows 包中写 `/tools` 会被当成根目录，而不是包内子目录（见第 5 节） |

**第二个白盒例子（带循环）：`sdk.integer()`**

```js
while (true) {                                    // 1
  const value = await request('input', …);        // 2
  if (value == null) return null;                 // 3 → 4
  const text = String(value).trim(); const number = Number(text);   // 5
  if (/^\d+$/.test(text) && Number.isSafeInteger(number) && number >= min && number <= max)  // 6
    return number;                                // 7
  message = `请输入 ${min}–${max} 之间的整数。`;     // 8 → 回到 1
}
```

- `while(true)` 是常量条件，不算判定。判定只有 3 和 6 两个，所以 V(G) = 2 + 1 = **3**。
- 基本路径有 3 条：
  1. 取消：1-2-3-4（BV-32）。
  2. 一次就合法：1-2-3-5-6-7（BV-24）。
  3. 先不合法再合法，循环一次：1-2-3-5-6-8-1-…-7（BV-29）。
- 复合判定 6 的条件覆盖：
  - `/^\d+$/` 取假：`-1`、`80.5`、`abc`、`""`、`1e3`。
  - isSafeInteger 取假：`99999999999999999999`。
  - `>= min` 取假：`0`。
  - `<= max` 取假：`65536`。
  - 都已在 BV-23 ~ BV-34 中实测通过。

## 3. 集成测试：桩（Stub）与驱动（Driver）

### 3.1 集成策略（ppt：大爆炸、自底向上、自顶向下、三明治、持续集成）

本项目采用**三明治（Sandwich）集成 + 持续集成**：

| 层 | 模块 | 策略 | 用什么替代缺失部分 |
| --- | --- | --- | --- |
| 顶层 | 渲染进程界面 | 自顶向下时用**驱动**代替界面发 IPC 请求 | 驱动 `invoke(channel, …)` |
| 中间目标层 | `main.js`（IPC、执行引擎、安装、协议） | 先集成、重点测试 | — |
| 底层 | Electron API、child_process、操作系统 | 自顶向下时用**桩**代替 | 假的 electron、假的 spawn / exec |
| 底层业务模块 | `resolve-run`、`action-spec`、`automation`、`plugin-store`… | **自底向上**：先用测试驱动单独测，再向上集成 | `node:test` 测试文件就是驱动 |

ppt 中的 Login → Home → User 例子在本项目里的对应关系：**界面（上）→ main.js（中）→ 操作系统 / Electron（下）**。测中间层时，上方用驱动，下方用桩。

### 3.2 桩与驱动的实现（`test/lib/harness.js`，不改 main.js 一个字节）

**桩（Stub）**：通过 `Module._load` 拦截 `require`，把 main.js 依赖的外部模块换成假的。

- 假 `electron`：`app`（生命周期事件）、`BrowserWindow`、`ipcMain`（收集注册的通道）、`dialog`（按脚本返回"确认 / 取消"）、`shell`、`protocol`（拿到 `wsp://` 处理器）。
- 假 `child_process`：`spawn` 返回假子进程（EventEmitter，可手动 emit stdout / exit），并记录命令和 cwd；`exec` 记录 killTree 发出的 `taskkill` 命令。
- 用户数据目录指向 mkdtemp 临时目录，测完删除。

**驱动（Driver）**：`boot()` 加载真正的 main.js，测试代码通过 `invoke('wb:run', spec)` 调用，等价于界面的调用。驱动还提供观测点：`events`（主进程推给界面的消息）、`children`（spawn 记录）、`execCalls`（结束进程树的命令）、`protocolHandler`（可直接喂 URL 测协议）。

```js
// 驱动示意（摘自集成测试的写法）
const h = boot();                                  // 加载真实 main.js + 桩
const r = await h.invoke('wb:run', { workspaceId, actionId, command: 'echo hi' });
// 断言：r.ok === true；h.children[0].cwd === 包目录
h.children[0].emitStdout('hi\n'); h.children[0].emitExit(0);
// 断言：h.events 的顺序为 started → output → exit
await h.invoke('wb:stop', r.runId);                // 断言：h.execCalls 含 taskkill /T /F（Windows）
```

**第二个桩 + 驱动的例子（本次新增）**：测试 `sdk.integer()` 时，用桩替代宿主的 IPC：伪造 `process.connected = true`，用 `process.send` 按脚本回复 `wb:reply`。驱动依次喂入答案，并统计提示次数（1.2 节 (c) 的 BV-23 ~ BV-34）。这说明插件脚本也能在没有 Electron 的情况下做集成测试。

### 3.3 集成测试用例与结果（35 / 35 通过【实测】）

| 组别 | 用例 | 验证内容 |
| --- | --- | --- |
| 启动与注册 | I-01 ~ I-04 | IPC 通道全部注册；`window-all-closed` 回收子进程；`wsp://` 已注册；预装包与新增包都能扫描到 |
| 执行链路 | I-05 ~ I-11 | run 返回 runId / pid；cwd 为包目录；Windows 加 `chcp 65001`；started、output（区分 stdout / stderr）、exit 的内容和顺序 |
| 停止 | I-12 ~ I-15 | stop 结束整棵进程树（taskkill / 进程组）；exit 中带 stopped:true；重复停止返回错误而不抛异常 |
| 异常 | I-16 | cwd 不存在时返回 ok:false，不 spawn，不发 started |
| 安装卸载 | I-17 ~ I-20 | 安装是复制（原目录仍在）；装完立即可扫描；删除弹窗点取消则文件仍在；卸载删除副本；预装包卸载后重启仍保持卸载 |
| 协议安全 | I-21 ~ I-24 | 正常读取 200；编码斜杠穿越返回 403；`%2e%2e` 返回 400；未知工作区返回 404；路径段不足返回 400 |
| 其它 IPC | I-25 ~ I-33 | 工作区文件夹；pickPackage 合法 / 非法；导出可再导入；openPath；窗口控制；createWorkspace 生成门户并拒绝非 http(s) 网址 |

## 4. 小组达到的 CMMI 等级及理由

### 4.1 结论

**我们评估为：CMMI 第 2 级（已管理级，Managed），部分过程域还不够扎实；具备若干第 3 级的实践，但尚未达到第 3 级（已定义级，Defined）。**

### 4.2 理由：对照第 2 级的过程域（ppt 12：第 2 级 = 项目级的过程已经计划、文档化、执行、监控和控制）

| 第 2 级过程域 | 我们的证据 | 满足程度 |
| --- | --- | --- |
| REQM 需求管理 | 需求分析报告、FR / NFR 编号、用例、需求变更记录（删除导入按钮、范围扩展） | 基本满足（但 v0.1 文档未随变更更新，所以本次重写） |
| PP 项目计划 | 产品待办、冲刺计划、WBS、甘特图 / PERT、里程碑 | 基本满足 |
| PMC 项目监控 | 每日站会、燃尽图、挣值分析、风险登记表 | 部分满足（工时与燃尽数据记录不够系统） |
| MA 度量与分析 | 测试用例数、通过率、覆盖率（100% / 58.8%）、SPI / CPI | 部分满足 |
| PPQA 过程与产品质量保证 | PR 评审、完成定义、CI 自动测试、测试报告 | 基本满足 |
| CM 配置管理 | Git、功能分支、Pull Request（#1、#2）、版本号（v0.1 → v0.2.0） | **薄弱**：当前有大量改动未提交 |
| SAM 供应商协议管理 | 第三方开源依赖：许可证审查、固定提交、SHA-256 校验 | 适用部分已满足 |

**为什么不是第 1 级（初始级）**：第 1 级的特征是过程不可预测、被动应对、依赖个人英雄主义。我们有明确的角色、计划、迭代节奏、需求和测试文档、版本控制与 CI，成功不是偶然的，项目是可重复的。

**为什么还不是第 3 级**：
1. **没有组织级的标准过程**：第 3 级要求在组织层面定义标准过程（OPD、OPF），各项目按标准裁剪。我们只有本项目自己的做法，没有形成可复用的过程资产库，例如统一的需求、设计、测试模板和检查单。
2. **工程类过程域不完整**：VER（同行评审）没有正式记录；RSKM（风险管理）只在本次整理，没有持续跟踪；DAR（决策分析）虽然有 Part 2 的设计决策表，但没有形成制度。
3. **度量还不够系统**：没有持续积累速度、缺陷密度等历史数据。
4. 第 4、5 级需要统计过程控制和持续优化，离我们更远。

**已具备的第 3 级"萌芽"**：统一的测试脚手架（`harness.js`，所有集成测试共用）、统一的插件 SDK 与清单规范、CI 三平台矩阵、本文使用的统一文档结构（需求 A–H、设计 A–E、测试计划模板）。

### 4.3 向第 3 级改进的计划

| 改进项 | 对应过程域 | 措施 |
| --- | --- | --- |
| 配置管理 | CM | 每个故事一个分支 + PR；每天至少合并一次；禁止长期不提交 |
| 同行评审 | VER | PR 必须有 1 人以上评审并记录检查单（安全、跨平台、测试） |
| 风险管理 | RSKM | 风险登记表每个冲刺在回顾会上更新 |
| 度量 | MA | 记录每个冲刺的速度、缺陷数、覆盖率，形成历史基线 |
| 过程资产 | OPD | 把需求、设计、测试模板和完成定义整理成团队标准，下个项目直接裁剪使用 |

## 5. 测试中发现的缺陷与改进建议（答辩加分项：如实呈现）

| ID | 发现方式 | 描述 | 严重程度 | 建议 |
| --- | --- | --- | --- | --- |
| D-7 | 代码审查 + 因果图 | `wb:run` 对命令型动作直接使用界面传来的 `spec.command` 和 `spec.cwd`，而不是清单中的命令。界面一旦被攻破，就可以借这条通道执行任意命令（纵深防御不足） | 严重（安全） | 主进程按 workspaceId / actionId 从清单重新解析命令（`resolveAction(action).command`），忽略界面传来的命令文本 |
| D-8 | 决策表 R6–R8 | 命令型动作在主进程中**不检查平台可用性**，也**不防重复运行**（旧缺陷 D-2 仍然存在）；只有脚本型动作检查 | 一般 | 让 `runAction` 复用 `runScript` 的 available 检查和重复运行检查 |
| D-9 | 等价类 BB-EC-05 | 报错文案 "Action 1:Missing command" 冒号后缺空格（其它报错都有空格） | 轻微 | 在 `action-spec.js` 中补空格 |
| D-10 | 决策表 2（S2） | `installStorePlugin` 在缺少 managedDir 时返回 "Cannot initialise Evolution's mail component."，与语义完全无关（疑似翻译或替换错误） | 一般（可用性） | 改为 "The workspace folder is not available." |
| D-11 | 运行覆盖率工具 | `test/coverage.js` 在 macOS / Linux 上统计不到数据：`script.url.replace('file:///','')` 丢掉了开头的 `/`（只在 Windows 上正确） | 一般（测试工具） | 改用 `url.fileURLToPath()`（本次已用修复版脚本验证可行） |
| D-1（遗留） | 白盒补充用例 | Windows 包中写 `cwd:"/tools"` 会被当作绝对路径，而不是包内子目录 | 轻微（设计取舍） | 在清单文档中写明"以 `/` 开头视为绝对路径"，或者在 Windows 上把 `/xxx` 视为包内相对路径 |
| 覆盖缺口 | 覆盖率 | main.js 行覆盖率只有 58.8%（v0.1 时代的报告写的是 95%，因为当时 main.js 只有 424 行）；新增的 AI、自动任务、商店相关 IPC 分支缺少集成测试 | — | 为新增 IPC 补集成用例，目标 ≥ 70% |

---

## 附：答辩讲述建议（每个 Practice 约 2–3 分钟）

1. **P1**：一句话问题陈述 → 痛点 → 范围（强调范围变更有记录）→ 用例图 → 只展开 UC-2。
2. **P2**：四层架构图 → 安全优先级 → 类图（指出组合、泛化、引用关系）→ 挑 3 个设计决策（D1 preload、D2 iframe、D7 原子安装）→ 11 条原则表。
3. **P3**：角色 → 待办 → 用户故事 + DoD → 冲刺与 Git 时间线对应 → 四会日程 → 看板截图。
4. **P4**：分工 → 风险（如实讲 R3、R4）→ 挣值（SPI 1.23 / CPI 0.94 的含义）→ 甘特与关键路径 → 团队结构的选择与反思。
5. **P5**：测试计划要点 → 自动任务等价类表。
6. **P6&7**：4 种黑盒各展示一张表 → resolveRun 控制流图与 V(G) = 6 → 覆盖强度对比 → 桩与驱动示意 → 实测结果（125 + 109 通过，覆盖率）→ 发现的缺陷 → CMMI 第 2 级的论证。
7. **演示**：`npm start` → 执行一个动作并看实时输出 → 停止 → 商店一键安装 → 配置一个自动任务。
