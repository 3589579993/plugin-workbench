# -*- coding: utf-8 -*-
"""Part 2 讲稿 / script, one entry per slide: (time, seconds, 中文, English).
【】/ [ ] mark actions on screen; they are not read aloud."""

SLIDES = [
('divider', 8,
 """第二部分讲系统设计。我用两个场景串起六个问题：点按钮运行命令，和从商店装插件。""",
 """Part 2 is the system design. Two scenarios connect all six tasks: clicking a button to run a command, and installing a plugin."""),

('sub_map', 30,
 """Task 1 讲子系统和职责。我们按功能把工作台分成九个子系统。中间是核心"动作执行与控制"，所有运行命令的请求最后都交给它。它上面是"安全与信任"：界面只能通过白名单接口提请求，插件自带的界面也只能发一个动作编号。其余子系统都围着核心工作：工作区管理提供校验过的动作，商店把插件装成新工作区，AI 助手帮用户找插件，自动化按规则替用户调用动作。""",
 """Task 1 covers the subsystems and what each is responsible for. We split the workbench by function into nine subsystems. In the middle is the core, action execution: every request to run a command ends up here. Above it is security and trust: the UI can only ask through a whitelist API, and a plugin's own UI can only send an action id. The others work around the core: the workspace manager supplies validated actions, the store installs plugins as new workspaces, the AI assistant helps users find plugins, and automation runs actions by rule."""),

('sub_base', 35,
 """前五个是基础子系统，对应 Part 1 的需求。重点看三个：动作执行要做到一键运行、输出实时显示、停止时连子进程一起结束，而且一个命令失败不能让整个软件崩溃；安全与信任对应"界面不能直接执行命令，只接受清单里声明过的动作"；工作区管理对应"坏的插件包跳过并提示，不影响其他插件"。""",
 """The first five are core subsystems, traced to Part 1 requirements. Three matter most. Action execution: one-click runs, live output, Stop that also ends child processes, and one failed command must never crash the app. Security and trust: the UI cannot run commands itself and only declared actions are accepted. The workspace manager: a broken package is skipped with a hint and never affects the others."""),

('sub_ext', 55,
 """后四个是扩展子系统。插件商店和 AI 助手对应 Part 3 新增的需求：先在商店里搜，搜不到再由 AI 去 GitHub 找；搜索不会自动安装，配置前一定要用户确认。自动化和个人首页是我们补充的需求：让多步任务自动衔接，常用功能一打开就能看到。

【演示 1，30 秒：切到工作台】
左边侧栏是界面外壳，每张卡片是一个动作。【点开插件商店】这是插件商店。【点开朋友圈助手】这是自定义界面子系统，插件界面运行在隔离的小窗口里。【切回 PPT】""",
 """The last four are extended subsystems. The store and the AI assistant come from requirements added in Part 3: search the store first, and only if nothing matches let the AI search GitHub; searching never installs anything, and setup always needs the user's consent. Automation and the home page are needs we added: multi-step jobs run on their own, and common functions are visible as soon as you open the app.

[DEMO 1, 30 s: switch to the workbench]
The sidebar is the UI shell; each card is an action. [Open the Plugin Store] This is the store. [Open Moments Assistant] This is the custom UI subsystem: the plugin's interface runs in an isolated window. [Back to slides]"""),

('priorities', 40,
 """Task 2 是指导设计的优先级。按课件的要求，我们把准则从高到低排好，每一项都配一个能检验的目标。
排第一的是安全：工作台要执行本机命令、还要加载别人写的插件，一旦出漏洞就会伤到用户的文件，所以目标是界面没有执行权限、只运行清单里声明过的动作。
第二是可靠：它操作的是真实的进程和文件，出错不能留下残局，所以单个命令失败不能让软件崩溃，停止后不能留下子进程，安装失败要恢复原样。
第三是易用，目标是新用户不看文档 3 分钟内跑通第一次。后面依次是效率、可维护、可扩展和可移植。""",
 """Task 2 is the priorities that guide the design. As the course asks, we rank them from top to bottom and give each one a checkable objective.
First is security: the workbench runs local commands and loads plugins written by others, so a hole would hurt the user's files. The objective: the UI has no execution rights and only declared actions run.
Second is reliability: it touches real processes and files, so one failed command must not crash the app, Stop must leave no child process, and a failed install must restore the old state.
Third is usability: a new user finishes the first run in 3 minutes without docs. Then efficiency, maintainability, extensibility and portability."""),

('classes', 85,
 """Task 3 是整体类图。先说怎么看：九个 UML 包对应 Task 1 的九个子系统，一共十九个关键类。上面一排是界面那边，界面外壳、自定义界面、个人首页；中间是整张图的骨架，左边"安全与信任"，右边"动作执行"；下面一排是围着动作转的扩展：AI 助手、插件商店、工作区管理和自动化。
里面最重要的是五个类。WbApi 是一个接口，界面能做的事全在它上面。IpcRouter 在主进程里接住请求、检查参数。Executor 是执行核心，负责启动和停止。Workspace 就是一个插件包，读的是它的 manifest。Action 是一个可以点的动作，也是整张图的中心，几乎每个包都连到它。
然后跟着一次点击看它们怎么配合，比如点"常用开发端口"。
第一步，WorkbenchUI 调 WbApi 的 run，只传工作区 id 和动作 id，界面碰不到进程。
第二步，IpcRouter 按 id 从 WorkspaceRegistry 取出 Action。自动化规则、流水线、首页也只存这个 id，所以改一个动作，这些地方一起变。
第三步，Action 是抽象类，ScriptAction 跑插件脚本，CommandAction 跑命令，Executor 不用区分。
第四步，Executor 和 Run 是组合：Run 只活在 Executor 里，同一个动作最多一个，进程退出就删，停止时杀整棵进程树。

【演示 2，30 秒】
【在端口进程插件点"常用开发端口"】这就是刚才说的一个 Run，输出一行行实时出来。【启动 Glance，再点停止】停止时 Executor 关掉整棵进程树，不留后台进程。【切回 PPT】""",
 """Task 3 is the overall class diagram. How to read it: nine UML packages match the nine subsystems from Task 1, with nineteen key classes. The top row is the UI side: the UI shell, plugin custom UI and the home page. The middle is the backbone: security and trust on the left, action execution on the right. The bottom row is the extensions built around actions: the AI assistant, the plugin store, workspace management and automation.
Five classes matter most. WbApi is an interface: everything the UI may do is on it. IpcRouter receives requests in the main process and checks arguments. Executor is the execution core that starts and stops things. Workspace is one plugin package, read from its manifest. Action is one clickable action and the centre of the diagram: almost every package links to it.
Now one click, say "Common development ports".
One, WorkbenchUI calls run on WbApi with just a workspace id and an action id; the UI never touches a process.
Two, IpcRouter uses the ids to get the Action from WorkspaceRegistry. Rules, pipelines and the home page store only that id, so changing an action updates all of them.
Three, Action is abstract: ScriptAction runs a plugin script, CommandAction runs a command, and Executor doesn't care which.
Four, Executor is composed of Runs: a Run lives only inside Executor, at most one per action, removed when the process exits, and Stop kills the whole tree.

[DEMO 2, 30 s]
[In Port Process, run "Common development ports"] That is one Run, and output streams in. [Start Glance, then click Stop] Executor closes the whole process tree, nothing left behind. [Back to slides]"""),

('method', 35,
 """设计方法上，我们按课件说的，自顶向下和自底向上结合。
自顶向下定结构：先定两个进程、谁有权限，再划九个子系统，然后定子系统之间的接口，最后才定类和清单格式这些细节。
自底向上做部件：先写动作校验、运行目录解析、脚本桥这些小工具，它们不依赖 Electron，能单独测试；再把它们拼成执行核心，商店、自动化、流水线都复用同一套。
一句话：结构从上往下定，零件从下往上造。""",
 """For the method, we combined top-down and bottom-up design, as the course recommends.
Top-down for structure: first the two processes and who holds the rights, then the nine subsystems, then their interfaces, and only then classes and the manifest format.
Bottom-up for parts: first small utilities such as action validation, folder resolution and the script bridge, which don't depend on Electron and are tested on their own; then we assembled them into the execution core, reused by the store, automation and pipelines.
In short: structure from the top down, parts from the bottom up."""),

('issues', 50,
 """Task 4 是主要设计问题。我们的做法是：每个问题列出几个备选方案，拿 Task 2 的优先级目标逐项对照，达不到的标 DNMO，排在前面的目标不达标就直接淘汰，剩下的再比代价。
问题 1，界面怎么执行命令：直接给界面权限最快，但安全不达标，淘汰；每次弹确认框安全，但太打扰，违背"3 分钟上手"；最后选白名单接口加主进程执行，只多一次 IPC。
问题 2，插件自带的界面怎么嵌入：直接注入宿主页面，插件代码就能碰到宿主接口；每个插件单开窗口，工作台就散了；所以选沙箱 iframe，宿主只转发约定好的消息。""",
 """Task 4 is the major design issues. For each issue we list alternatives and check them against the Task 2 objectives. A failure is marked DNMO; failing a higher priority rules an option out, and the rest are compared by cost.
Issue 1, how the UI runs commands: giving the UI full rights is fastest but fails security; a confirm dialog every time is safe but breaks the 3-minute first run; so we chose a whitelist API with the main process doing the work, at the cost of one IPC hop.
Issue 2, how a plugin's own UI is embedded: injecting it into the host page lets plugin code reach the host API; a separate window per plugin splits the workbench apart; so we chose a sandboxed iframe, and the host only relays agreed messages."""),

('install', 50,
 """问题 3，插件怎么安装。直接覆盖旧版本，中途失败会留下半个插件；先删旧版再装，失败了新旧都没了，这两个可靠都不达标。我们选左图的流程：放进临时目录、校验、给旧版本留备份、再改名替换，任何一步失败都退回原样，代价只是稍慢一点。

【演示 3，30 秒】
【在商店搜 oneko，点安装】几秒后它出现在左边，【点开】小猫开始追鼠标了。【切回 PPT】""",
 """Issue 3, installing plugins. Unpacking over the old version can leave half a plugin if it fails; deleting the old version first leaves nothing if it fails. Both fail reliability. We chose the flow on the left: staging folder, validate, back up the old version, then rename. Any failed step rolls back, at the cost of being slightly slower.

[DEMO 3, 30 s]
[Search "oneko" in the store and click Install] It appears on the left in seconds. [Open it] The cat chases the mouse. [Back to slides]"""),

('layers', 75,
 """Task 5 是架构模式。我们以多层架构为主，这张是完整架构图，五层，从上往下讲，每层说它为什么这样设计。
第一层表示层，就是渲染进程，开了沙箱、关了 Node，所以界面本身什么本机操作都做不了。这里最值得说的是两个黄框：插件自己写的界面，我们放进只允许运行脚本的沙箱 iframe，它只能用 postMessage 说"帮我运行哪个动作"；网页类插件用 webview 打开，只允许 http 和 https，挂载时还会把 preload 删掉。也就是说，别人写的界面再怎么写，也拿不到本机权限。
第二层接口层，就是 preload。它是两个世界之间唯一的门：往下是 window.wb 白名单，往上是 onEvent 收消息。
第三层应用层，是主进程，也是唯一有本机权限的地方。上面一排是核心：IPC 路由检查参数，工作区注册表读清单，执行引擎启动和停止，商店负责安装，还有自定义协议读取插件文件，防止目录穿越。下面一排是在核心之上加的扩展：自动任务、流水线、通知、AI。扩展都通过执行引擎去运行动作，不自己起进程。
第四层插件层，插件有三种形态：只有清单的插件包；用 Node 跑的脚本进程，它要弹框就通过插件 SDK 请求宿主；还有自己起本地 HTTP 服务的，比如 Glance。
第五层是操作系统。
看箭头：灰色虚线都是向下调用，绿色都是向上发消息，没有一条是下层直接调上层。另外三个辅助模式都能在图里找到：Broker 是黄框里的插件界面只发动作编号；消息导向就是这些绿色箭头；客户端-服务器是第四层右边的本地服务插件。""",
 """Task 5, the architectural pattern. Our main pattern is a multi-layer architecture. This is the full diagram: five layers, top to bottom, and why each is designed this way.
Layer one, presentation, is the renderer process, sandboxed with Node turned off, so the UI itself can't touch the machine. The two yellow boxes matter most. A plugin's own UI runs in a sandboxed iframe that only allows scripts; it can only post a message saying "please run this action". Web plugins open in a webview limited to http and https, and their preload is removed when attached. So however a third-party UI is written, it never gets local rights.
Layer two, interface, is preload: the only door between the two worlds, with the window.wb whitelist going down and onEvent receiving messages coming up.
Layer three, application, is the main process, the only place with local rights. The top row is the core: the IPC router checks arguments, the workspace registry reads manifests, the execution engine starts and stops, the store installs, and custom protocols serve plugin files while blocking path traversal. The bottom row is extensions built on the core: automation, pipelines, notifications and AI. They all run actions through the execution engine rather than spawning processes themselves.
Layer four, plugins, come in three forms: manifest-only packages; script processes run by Node, which ask the host for dialogs through the plugin SDK; and plugins that start a local HTTP service, like Glance.
Layer five is the operating system.
Look at the arrows: grey dashed ones always call downward, green ones always send messages upward; no lower layer calls an upper one. The three supporting patterns are all in the picture: the broker is the plugin UI in the yellow box sending only an action id; message-oriented is the green arrows; client-server is the local service plugins on the right of layer four."""),

('patterns', 55,
 """这页左边是按课件格式，把十一条设计原则逐条对上，我就不一条条念了，挑三条讲它们在代码里到底落在哪。
第一条，"杀进程"只写一次。Windows 和 macOS 杀进程的方法完全不一样，但整个项目里只有 killTree 一个函数知道这个区别。停止按钮、插件的后台任务都只调用它，界面更是只知道 wb.stop。这一个函数同时体现了提高抽象和可移植；以后要支持新平台，也只改这一处，这就是预见过时。
第二条，不开窗口也能测。我们把逻辑都写在 lib 里的普通模块里，三十二个模块只有四个引用了 Electron，所以二十一个测试文件不用启动应用，直接 node --test 就能跑。分层带来了可测试，也让这些模块可以复用。
第三条，每过一层查一次，也就是防御式设计。插件界面发来的消息先查来源，preload 只给白名单，主进程再按 id 查动作、校验清单、拒绝带 .. 的路径，真要杀进程前还要查保护名单。这样任何一层漏了，下一层还能挡住。""",
 """On the left, all eleven principles are mapped in the course format; I won't read them. Instead, three of them and where they actually live in the code.
First, killing a process is written once. Windows and macOS kill processes completely differently, yet only one function, killTree, knows that. The Stop button and plugin background jobs just call it, and the UI only knows wb.stop. That one function gives us abstraction and portability, and a new platform means changing one place: anticipating obsolescence.
Second, testing without a window. Logic lives in plain lib modules; only four of thirty-two import Electron, so twenty-one test files run with node --test without starting the app. Layering gives testability and makes those modules reusable.
Third, a check at every layer, which is defensive design. Messages from plugin UIs are checked for their source, preload exposes only a whitelist, the main process looks actions up by id, validates manifests and refuses paths with dot-dot, and before killing a process it checks a protect list. If one layer slips, the next still holds."""),

('details', 30,
 """Task 6 讲几个前面没提到、比较有特色的细节，挑三个说。
第一，一句话拼流水线：比如说"把这个视频链接转成 Word 笔记"，系统按每个步骤"吃什么、产出什么"，在文件类型之间找一条最短的路，自动把几个插件串起来，不联网也能做。
第二，运行环境按需下载：插件要用的工具第一次用时自动下，边下边校验，用户不用自己装 Python。
第三，防止误杀：结束进程前先查保护名单，系统关键进程和工作台自己都不会被杀。
其余几条写在页面上。我的部分就到这里，谢谢。""",
 """Task 6 covers distinctive details not mentioned yet. Three of them.
One, a pipeline from one sentence: say "turn this video link into Word notes", and the system uses what each step takes and produces to find the shortest path between file types, chaining plugins automatically, even offline.
Two, runtimes on demand: tools a plugin needs are downloaded and verified on first use, so users never install Python themselves.
Three, no accidental kills: before killing a process we check a protect list, so system processes and the workbench itself are safe.
The rest are on the slide. That's my part, thank you."""),

('seq1', 0,
 """备用页，被问到再讲：顺序图上半部分。后台先找到命令和运行目录，找不到就把错误返回界面，找到了才启动程序。""",
 """Backup, only if asked: first half of the sequence. The back end finds the command and its folder; if that fails the error goes back, otherwise the program starts."""),

('seq2', 0,
 """备用页，被问到再讲：顺序图下半部分。输出实时推给界面；停止时关掉整棵进程树，因为很多命令会带起子程序，只关外层会留下占端口的后台进程。""",
 """Backup, only if asked: second half. Output is pushed live; Stop closes the whole process tree, because closing only the outer program leaves children holding ports."""),
('broker', 0,
 """备用页，被问到再讲：Broker 的例子：插件界面只能说"我要运行第几个功能"，命令由宿主自己从清单里查出来再执行。所以插件就算被篡改，也没法让宿主执行清单外的命令。""",
 """Backup, only if asked: the broker in practice: the plugin UI can only say which function it wants; the host looks up the command in its own list and runs it. Even a tampered plugin can't make the host run anything else."""),
]

KEYS = [s[0] for s in SLIDES]


def timings():
    t, out = 0, {}
    for key, sec, *_ in SLIDES:
        out[key] = (t, t + sec) if sec else None
        t += sec
    return out, t


def fmt(sec):
    return f'{sec // 60:02d}:{sec % 60:02d}'


def notes(key, lang):
    rng = timings()[0][key]
    zh, en = next((s[2], s[3]) for s in SLIDES if s[0] == key)
    head = (f'{fmt(rng[0])}–{fmt(rng[1])}（{rng[1] - rng[0]} 秒）' if lang == 'zh' else
            f'{fmt(rng[0])}–{fmt(rng[1])} ({rng[1] - rng[0]} s)') if rng else ('备用页' if lang == 'zh' else 'Backup')
    return head + '\n' + (zh if lang == 'zh' else en)


if __name__ == '__main__':
    import re
    _, total = timings()
    zh = sum(len(re.sub(r'\s', '', re.sub(r'【[^】]*】', '', s[2]))) for s in SLIDES if s[1])
    en = sum(len(re.sub(r'\[[^\]]*\]', '', s[3]).split()) for s in SLIDES if s[1])
    print('planned', fmt(total), '| zh chars', zh, f'(~{zh / 4 / 60:.1f} min at 4/s)', '| en words', en,
          f'(~{en / 2.5 / 60:.1f} min at 150 wpm)')
