# -*- coding: utf-8 -*-
"""Part 2 figures. Run: python3 figs.py && ./render.sh  → *.svg here, *.png in png/."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import uml
from uml import Diagram, GRAY, LINE, tw

OUT = os.path.dirname(os.path.abspath(__file__))
GREEN = '#2E7D32'
PKG = [True]   # fig 2-7: draw subsystems as UML packages


def block(d, x, y, w, h, title, sub=None, req=None, fill='#FFFFFF', stroke='#3D5A80'):
    d.rect(x, y, w, h, fill=fill, stroke=stroke, sw=1.5, rx=8)
    d.text(x + w / 2, y + 26, title, 16, 'middle', bold=True)
    yy = y + 26
    for s in (sub or []):
        yy += 21
        d.text(x + w / 2, yy, s, 13, 'middle', color=GRAY)


# ─────────────────────────── 图 2-1 分层架构 ───────────────────────────
def fig21():
    d = Diagram(1800, 1100, '图 2-1  系统分层架构与子系统',
                '多层架构：每层只调用下一层；向上只通过异步消息（wb:event、postMessage、IPC 回复）通知，不反向调用')
    X0, W = 30, 1740
    for y, h, lab, fill in [
        (90, 262, '① 表示层 · 渲染进程　sandbox:true · contextIsolation:true · nodeIntegration:false', '#F3F8FD'),
        (372, 100, '② 接口层 · preload.js（contextBridge）', '#F6F3FD'),
        (492, 300, '③ 应用层 · 主进程（唯一有本机权限的进程）', '#F2FAF4'),
        (822, 124, '④ 插件层 · 插件包与插件进程', '#FDF8F0'),
        (976, 110, '⑤ 系统层 · 操作系统 / 外部程序（Windows · macOS · Linux）', '#F5F5F5')]:
        d.band(X0, y, W, h, lab, fill)

    bw = 255
    for i, (t, s, r) in enumerate([
            ('界面外壳', ['工作区列表·动作卡片', '输出面板·窗口外壳'], 'FR-1/2/3/20'),
            ('插件商店界面', ['搜索·分类·筛选', '一键安装'], 'FR-7'),
            ('Splugin 对话', ['一句话找插件', 'GitHub 适配检查'], 'FR-18'),
            ('流水线 / 自动任务', ['编排·触发规则', '运行记录'], 'FR-11/12'),
            ('主页·桌宠·装饰', ['待办·热榜·音乐', '命令面板 ⌘K'], 'FR-10/15/16')]):
        block(d, 50 + i * (bw + 12), 128, bw, 108, t, s, r)
    block(d, 50, 252, 640, 84, '插件自定义界面（sandbox iframe，只给 allow-scripts）',
          ['经 postMessage 与宿主通信：ready / run / notify ⇄ host-init / output / action-exit'], 'FR-9',
          fill='#FFF7E8', stroke='#D08C2E')
    block(d, 702, 252, 600, 84, '网页插件 / 应用门户（<webview>）',
          ['只允许 http/https；挂载时删除 preload、强制沙箱'], 'FR-19', fill='#FFF7E8', stroke='#D08C2E')
    d.text(1400, 160, 'i18n 中/英 · 深浅色主题', 14, color=GRAY)

    block(d, 50, 404, 880, 58, 'window.wb —— 受控 API 白名单（run / stop / listWorkspaces / storeInstall / autoSave / pipe / …）',
          None, 'NFR-1')
    block(d, 950, 404, 800, 58, "onEvent(cb) ← 'wb:event'：started / output / exit / automation-changed …", None, '消息导向')

    bw3 = 330
    for i, (t, s, r) in enumerate([
            ("IPC 路由 ipcMain.handle('wb:*')", ['参数检查 · 统一返回 {ok, error}'], 'NFR-3'),
            ('工作区注册表 + 清单校验', ['scanDir · readPackage', 'validateManifest · action-spec'], 'FR-1/2 NFR-8'),
            ('执行引擎', ['runAction · runScript · killTree', 'resolveRun（运行目录）'], 'FR-3/4/5'),
            ('商店与原子安装', ['plugin-store · workspace-install', '便携运行时 SHA-256'], 'FR-7/8'),
            ('自定义协议', ['wsp:// 插件文件 · wbm:// 音乐', 'wbg:// 装饰（防目录穿越）'], 'FR-9 NFR-1')]):
        block(d, 50 + i * (bw3 + 15), 530, bw3, 104, t, s, r)
    for i, (t, s, r) in enumerate([
            ('自动任务 · 后台任务', ['automation · background', '定时 / 间隔 / 文件夹 / 启动'], 'FR-12/13'),
            ('流水线', ['按 accepts/produces 串联', '规则式 plan()'], 'FR-11'),
            ('通知 · 主页数据', ['notify · home', '任务记录与产物'], 'FR-10/14'),
            ('AI · Splugin', ['Claude / OpenAI 兼容接口', '本地 Qwen3-4B + LoRA'], 'FR-17/18'),
            ('窗口 · 命令面板 · 桌宠', ['BrowserWindow 安全配置', 'palette · desk-pet'], 'FR-15/16/20')]):
        block(d, 50 + i * (bw3 + 15), 652, bw3, 104, t, s, r)

    block(d, 50, 862, 470, 72, '49 个插件包（文件夹 + manifest.json）', ['13 个默认侧栏插件 · 商店 75 项目录'], '可扩展')
    block(d, 540, 862, 470, 72, '插件脚本进程（Node · ELECTRON_RUN_AS_NODE）', ['经插件 SDK request() 请求宿主能力'], 'FR-4')
    block(d, 1030, 862, 470, 72, '本地服务型插件（HTTP）', ['glance · newsnow · ezbookkeeping，由 webview 访问'], 'SOA')

    for i, (t, s) in enumerate([('进程', 'spawn · taskkill /T /F · 进程组 SIGKILL'),
                                ('文件系统', 'userData JSON · 工作区文件夹'),
                                ('系统对话框 / 通知', 'dialog · Notification'),
                                ('网络', '下载运行时 · GitHub · AI 接口')]):
        block(d, 50 + i * 430, 1010, 415, 64, t, [s])

    # 向下调用（虚线 + 开放箭头 = 依赖）
    d.dep([(560, 352), (560, 404)], 'window.wb.*()', (570, 384), anchor='start')
    d.dep([(560, 472), (560, 530)], "ipcRenderer.invoke('wb:*')", (570, 506), anchor='start')
    d.dep([(450, 792), (450, 862)], '扫描并读取 manifest.json', (460, 816), anchor='start')
    d.dep([(700, 792), (700, 862)], 'spawn(process.execPath, 脚本)', (710, 816), anchor='start')
    d.dep([(1610, 792), (1610, 1010)], '主进程：spawn · fs ·', (1620, 900), anchor='start')
    d.text(1620, 920, 'dialog · Notification', 13, color=GRAY)
    d.dep([(775, 934), (775, 1010)], '子进程 / 文件 / 网络', (785, 966), anchor='start')
    # 向上异步消息（绿色）
    d.edge([(1350, 492), (1350, 462)], end='filled', dash=True, color=GREEN)
    d.text(1362, 486, "send() → 'wb:event'", 13, color=GREEN)
    d.edge([(960, 862), (960, 792)], end='filled', dash=True, color=GREEN)
    d.text(970, 846, 'wb:request / wb:reply', 13, color=GREEN)
    d.save(os.path.join(OUT, 'fig2-1-architecture.svg'))


# ─────────────────────── 图 2-2a 系统领域模型（一） ───────────────────────
def fig22a():
    d = Diagram(1600, 1060, '图 2-2a  系统领域模型（一）：插件、动作与运行',
                '只含领域类与属性（课件：System domain model）；Platform = win32 | darwin | linux')
    d.cls('item', 60, 270, 'StoreItem', ['id: String', 'name: String', 'mode: String', 'platforms: Platform[1..3]',
                                         'zeroDep: Boolean', 'dependency: String'], w=300)
    d.cls('cat', 120, 110, 'Category', ['id: String', 'label: String'], w=180)
    d.cls('ws', 60, 560, 'Workspace', ['id: String {unique}', 'name: String', 'icon: String = "📦"',
                                       'version: String = "1.0.0"', 'permissions: String[*] = ["exec"]', 'dir: Path'], w=300)
    d.cls('ui', 40, 870, 'PluginUI', ['entry: RelativePath', 'allowDownloads: Boolean', 'isolated: Boolean'], w=240)
    d.cls('bg', 310, 870, 'BackgroundJob', ['script: RelativePath', 'args: String[*]', 'everyMinutes: Integer {≥ 15}'], w=260)
    d.cls('act', 660, 490, 'Action', ['title: String', 'icon: String [0..1]', 'id: String [0..1]', 'cwd: Path [0..1]',
                                      'mode: String [0..1]', 'platforms: Platform[*]', 'accepts: String[*]',
                                      'produces: String [0..1]'], abstract=True, w=300)
    d.cls('cmd', 600, 850, 'CommandAction', ['command: String | Map<Platform, String>', 'web: URL [0..1]'], w=340)
    d.cls('scr', 1000, 850, 'ScriptAction', ['script: RelativePath', 'args: String[*]'], w=250)
    d.cls('run', 1130, 490, 'Run', ['runId: String', 'pid: Integer', 'startedAt: Time', 'stopped: Boolean',
                                    '/status: RunStatus'], w=250)
    d.enum('st', 1420, 490, 'RunStatus', ['Running', 'Success', 'Failed', 'Stopped'], w=150)

    cx = 210  # Category / StoreItem / Workspace share x = 210
    d.assoc([(cx, d.B('cat')[1]), (cx, 270)], '1', '*', m1_off=(10, 20), m2_off=(10, -8))
    d.text(cx - 10, 230, '属于 ▲', 14, 'end', italic=True)
    d.assoc([(cx, d.B('item')[1]), (cx, 560)], '0..1', '*', m1_off=(10, 20), m2_off=(10, -8))
    d.text(cx - 10, 512, '安装为 ▼', 14, 'end', italic=True)
    y = 620
    d.assoc([(360, y), (660, y)], '1', '*', start='dia', m1_off=(30, -8), m2_off=(-22, -8))
    d.text(650, y + 22, 'actions', 13, 'end', color=GRAY)
    x = 160
    d.assoc([(x, d.B('ws')[1]), (x, 870)], '1', '0..1', start='dia', m1_off=(12, 34), m2_off=(10, -8))
    d.text(x - 8, 862, 'ui', 13, 'end', color=GRAY)
    d.assoc([(300, d.B('ws')[1]), (300, 810), (440, 810), (440, 870)], '1', '0..1', start='dia',
            m1_off=(12, 34), m2_off=(10, -8))
    d.text(432, 862, 'background', 13, 'end', color=GRAY)
    d.gen('act', ['cmd', 'scr'], 800, '执行方式（判别标签）')
    y = 550
    d.assoc([(960, y), (1130, y)], '1', '0..1', m1_off=(8, -8), m2_off=(-38, -8))
    d.text(1045, y + 24, '当前运行 ▶', 14, 'middle', italic=True)

    n = d.note(380, 330, ['{ actions->notEmpty() or ui->notEmpty() }', '清单至少有一个动作或自定义界面'])
    d.line([(510, n[1] + n[3]), (510, 620)], dash=True, sw=1.2, color=GRAY)
    n = d.note(860, 300, ['同一动作同时至多 1 个运行实例；运行结束即从 runs 表删除。',
                          '"运行"建模为类而不是关联（课件：Actions versus associations）'])
    d.line([(1045, n[1] + n[3]), (1045, 550)], dash=True, sw=1.2, color=GRAY)
    d.note(600, 960, ['有 web 时在内嵌网页中打开，不执行命令'], attach=[(700, 960), (700, d.B('cmd')[1])])
    d.note(1000, 960, ['包内相对路径，不含 ".."（防目录穿越）'], attach=[(1100, 960), (1100, d.B('scr')[1])])
    d.note(310, 990, ['单次运行 ≤ 5 分钟，只能发通知'], attach=[(400, 990), (400, d.B('bg')[1])])
    d.save(os.path.join(OUT, 'fig2-2a-domain-core.svg'))


# ─────────────────────── 图 2-2b 系统领域模型（二） ───────────────────────
def fig22b():
    d = Diagram(1600, 1000, '图 2-2b  系统领域模型（二）：自动任务与流水线',
                'Action 见图 2-2a；自动任务和流水线都只"引用"动作，不复制命令')
    d.cls('act', 640, 100, 'Action', abstract=True, tag='{见图 2-2a}', collapsed=True, w=240)
    ay = 100 + 48 / 2 + 2
    d.cls('rule', 60, 250, 'AutomationRule', ['id: UUID', 'enabled: Boolean = true', 'input: String {≤ 2000 字}',
                                              'notify: Boolean = true', 'catchUp: Boolean = true', 'lastRun: Time',
                                              'lastStatus: String', '/next: Time'], w=320)
    d.assoc([(300, 250), (300, ay), (640, ay)], '*', '1', m1_off=(10, -10), m2_off=(-20, -8))
    d.text(470, ay - 8, '运行 ▶', 14, 'middle', italic=True)
    n = d.note(330, 150, ['只存 workspaceId + actionId；', '运行时 findAction() 再读清单'])
    d.line([(450, n[1]), (450, ay)], dash=True, sw=1.2, color=GRAY)

    d.cls('trig', 110, 540, 'Trigger', [], abstract=True, w=220)
    d.assoc([(220, d.B('rule')[1]), (220, 540)], '1', '1', start='dia', m1_off=(12, 34), m2_off=(10, -8))
    d.text(212, 532, 'trigger', 13, 'end', color=GRAY)
    x = 20
    keys = []
    for k, nm, at in [('daily', 'DailyTrigger', ['time: String {HH:MM}', 'days: Integer[1..7] {0–6}']),
                      ('iv', 'IntervalTrigger', ['minutes: Integer {5..10080}']),
                      ('fold', 'FolderTrigger', ['dir: Path {绝对路径}', 'exts: String[*]']),
                      ('start', 'StartTrigger', [])]:
        b = d.cls(k, x, 690, nm, at)
        x += b[2] + 22
        keys.append(k)
    d.gen('trig', keys, 655, '触发方式（判别标签）')
    d.note(20, 820, ['只在工作台运行时触发；错过的定时点可补跑（catchUp）；', '同一规则排队执行，队列上限 20'],
           attach=[(120, 820), (120, d.B('daily')[1])])

    d.cls('pipe', 900, 250, 'Pipeline', ['id: UUID', 'name: String {≤ 40 字}', 'icon: String [0..1]',
                                         'desc: String {≤ 80 字}'], w=280)
    d.cls('step', 1300, 250, 'PipelineStep', ['ref: String', 'label: String', 'in: DataType[1..*]', 'out: DataType',
                                               'cost: Real'], w=250)
    d.assoc([(1180, 300), (1300, 300)], '*', '1..8', m1_off=(8, -8), m2_off=(-42, -8))
    d.text(1292, 322, '{ordered} steps', 13, 'end', color=GRAY)
    d.assoc([(1420, 250), (1420, ay), (880, ay)], '*', '0..1', m1_off=(10, -10), m2_off=(10, -8))
    d.text(1150, ay - 8, '◀ 调用', 14, 'middle', italic=True)
    n = d.note(1000, 150, ['内置步骤 host:tidy、host:ai-notes', '不对应任何插件动作'])
    d.line([(1100, n[1]), (1100, ay)], dash=True, sw=1.2, color=GRAY)
    d.enum('dt', 1420, 470, 'DataType', ['url', 'audio', 'video', 'text', 'markdown', 'docx', 'srt', 'html', 'epub',
                                         'project'], w=150)

    d.cls('prun', 900, 560, 'PipelineRun', ['id: UUID', 'name: String', 'status: running | ok | fail | stopped',
                                             'current: Integer', 'input: String'], w=300)
    d.assoc([(1040, d.B('pipe')[1]), (1040, 560)], '0..1', '*', m1_off=(10, 20), m2_off=(10, -8))
    d.text(1030, 520, '运行记录 ▼', 14, 'end', italic=True)
    d.cls('srun', 900, 800, 'StepRun', ['status: wait | run | ok | fail | stopped', 'value: String', 'product: Path',
                                         'note: String'], w=300)
    d.assoc([(1040, d.B('prun')[1]), (1040, 800)], '1', '1..8', start='dia', m1_off=(12, 34), m2_off=(10, -8))
    d.text(1030, 792, '{ordered}', 13, 'end', color=GRAY)
    d.assoc([(1200, 860), (1350, 860), (1350, d.B('step')[1])], '*', '1', m1_off=(8, -8), m2_off=(8, 22))
    d.text(1342, 640, '对应 ▲', 14, 'end', italic=True)
    d.save(os.path.join(OUT, 'fig2-2b-domain-automation.svg'))


# ─────────────────────── 图 2-3a 系统模型：执行主链路 ───────────────────────
def fig23a():
    d = Diagram(1800, 1220, '图 2-3a  系统模型（一）：执行主链路的设计类（含界面类与架构类）',
                '课件：System model = 领域模型 + 界面类 + 架构类；{ } 中为对应源文件；虚线箭头为依赖，虚线空心三角为实现')
    d.band(30, 90, 1740, 250, '渲染进程（表示层）', '#F3F8FD')
    d.band(30, 360, 1740, 250, '预加载脚本（接口层）', '#F6F3FD')
    d.band(30, 630, 1740, 390, '主进程（应用层 · 特权）', '#F2FAF4')
    d.band(30, 1040, 1740, 160, '插件脚本进程', '#FDF8F0')
    S = 13
    d.cls('ui', 70, 130, 'WorkbenchUI', ['− runOf: Map<actionId, runId>'],
          ['+ renderSidebar()', '+ startAction(w, a, aid)', '+ onEvent(msg)', '− log(text)'], tag='{renderer/index.html}', size=S)
    d.cls('host', 560, 130, 'PluginHost', [], ['+ renderCustomUI(w)', '+ postInitToPlugin(w)', '+ postToPlugin(msg)',
                                                '− onMessage(ev)'], tag='{renderer/index.html}', size=S, w=260)
    d.cls('frame', 1050, 130, 'PluginFrame', [], ['+ postMessage(ready | run | notify)'], stereo='«sandbox iframe»',
          tag='{wsp://local/<id>/<ui.entry>}', size=S)
    y = 180
    d.assoc([(d.R('ui')[0], y), (560, y)], '1', '0..1', start='dia', m1_off=(30, -8), m2_off=(-34, -8), size=S)
    d.assoc([(820, y), (1050, y)], '1', '0..1', m1_off=(8, -8), m2_off=(-34, -8), size=S)
    d.text(935, y + 22, 'postMessage ⇄', S, 'middle', italic=True)
    n = d.note(1050, 252, ['sandbox 只给 allow-scripts，不给 allow-same-origin；', '宿主只接收 ev.source 为该 iframe 的消息'], size=12)
    d.line([(1150, n[1]), (1150, d.B('frame')[1])], dash=True, sw=1.2, color=GRAY)

    d.cls('api', 70, 392, 'WbApi', None, ['+ listWorkspaces()', '+ run(spec)', '+ stop(runId)', '+ storeInstall(itemId)',
                                         '+ autoSave(rule)', '+ onEvent(cb)', '…'], stereo='«interface»', tag='{window.wb}',
          size=S, w=240)
    d.cls('pre', 560, 440, 'PreloadBridge', None, ["+ exposeInMainWorld('wb', api)"], tag='{preload.js}', size=S)
    d.realize([(560, 480), (d.R('api')[0], 480)])
    d.dep([(260, d.B('ui')[1]), (260, 392)], '«use»', (270, 330), anchor='start')
    n = d.note(900, 410, ['反向通道（消息导向）：主进程 send() → \'wb:event\' →', 'onEvent(cb)，推送 started / output / exit'], size=12)
    d.line([(900, 440), (d.R('pre')[0], 440)], dash=True, sw=1.2, color=GRAY)

    d.cls('ipc', 70, 670, 'IpcRouter', None, ["+ handle('wb:run', spec)", "+ handle('wb:stop', runId)",
                                             "+ handle('wb:storeInstall', id)", '+ send(msg)'], tag='{main.js}', size=S, w=260)
    d.cls('reg', 560, 670, 'WorkspaceRegistry', None, ['+ allWorkspaces(): Workspace[*]', '− scanDir(dir)',
                                                        '− readPackage(dir)', '− validateManifest(m)'], tag='{main.js}', size=S)
    d.cls('spec', 1050, 670, 'ActionSpec', None, ['+ validateAction(a, i)', '+ resolveAction(a, platform)',
                                                   '+ scriptPath(pkgDir, script)', '+ actionId(ws, a, i)'],
          tag='{lib/action-spec.js}', size=S)
    d.cls('proto', 1460, 670, 'WorkspaceProtocol', None, ['+ registerWorkspaceProtocol()'], tag='{main.js · wsp://}',
          size=S)
    p = d.B('pre')
    d.dep([(640, p[1]), (640, 622), (300, 622), (300, 670)], "«ipcRenderer.invoke('wb:*')»", (450, 616))
    d.dep([(d.R('ipc')[0], 720), (560, 720)], None)
    d.dep([(d.R('reg')[0], 720), (1050, 720)], '«validateAction()»', (d.R('reg')[0] + 4, 712), anchor='start', size=12)
    fr = d.R('frame', .3)
    d.dep([fr, (1620, fr[1]), (1620, 670)], '«加载 wsp://»', (1630, 330), anchor='start')

    d.cls('exe', 70, 850, 'Executor', ['− runs: Map<runId, RunRecord>'], ['+ runAction(spec, opts)',
                                       '+ runScript(ws, action, uid)', '+ stopRun(runId)', '− killTree(pid)'],
          tag='{main.js}', size=S, w=280)
    d.cls('res', 560, 850, 'RunResolver', None, ['+ resolveRun(opts): RunPlan', '+ isAbsolutePath(p): Boolean'],
          tag='{lib/resolve-run.js}', size=S)
    d.cls('br', 1050, 850, 'ScriptBridge', ['− handlers: folder | file | input | confirm | …'],
          ['+ attachScriptBridge({child, dialog, shell, …})'], tag='{lib/script-bridge.js}', size=S)
    d.dep([(200, d.B('ipc')[1]), (200, 850)], '«runAction / runScript»', (210, 836), anchor='start', size=12)
    d.dep([(d.R('exe')[0], 900), (560, 900)], '«resolveRun()»', (d.R('exe')[0] + 6, 892), anchor='start', size=12)
    d.dep([(d.R('exe')[0], 990), (1100, 990), (1100, d.B('br')[1])], '«attachScriptBridge()»', (700, 984), size=12)

    d.cls('script', 560, 1080, 'PluginScript', None, ['+ （插件自己的业务代码）'], tag='{plugins/<id>/scripts/*.js}', size=S)
    d.cls('sdk', 1050, 1074, 'PluginSDK', None, ['+ request(method, params)', '+ integer(msg, min, max)', '+ main(fn)'],
          tag='{lib/plugin-sdk.js}', size=S)
    d.dep([(200, d.B('exe')[1]), (200, 1120), (560, 1120)], '«spawn(execPath) · ELECTRON_RUN_AS_NODE»', (210, 1150),
          anchor='start', size=12)
    d.dep([(d.R('script')[0], 1120), (1050, 1120)], '«require»', (d.R('script')[0] + 8, 1112), anchor='start', size=12)
    d.dep([(1200, 1074), (1200, d.B('br')[1])], '«IPC wb:request / wb:reply»', (1210, 1040), anchor='start', size=12)
    d.save(os.path.join(OUT, 'fig2-3a-system-core.svg'))


# ─────────────────────── 图 2-3b 系统模型：扩展子系统 ───────────────────────
def fig23b():
    d = Diagram(1800, 960, '图 2-3b  系统模型（二）：商店、自动任务、流水线、后台任务',
                '业务模块用工厂函数 create…() 构造，所需能力（launch / runStep / now / validate）由 main.js 注入')
    S = 13
    d.cls('ipc', 760, 96, 'IpcRouter', tag='{main.js · 见图 2-3a}', collapsed=True, size=S, w=240)
    d.cls('store', 40, 270, 'PluginStore', ['− STORE_CATALOG: StoreItem[75]'],
          ['+ listStoreItems(…)', '+ installStorePlugin({itemId, managedDir, validate})'], tag='{lib/plugin-store.js}', size=S)
    d.cls('auto', 500, 270, 'Automation', ['− rules: AutomationRule[*]'],
          ['+ normalize(raw)', '+ nextTime(rule, now)', '+ save(raw)', '+ runNow(id)', '+ tick()'],
          tag='{lib/automation.js}', size=S, w=300)
    d.cls('pipes', 900, 270, 'Pipelines', ['− data: {items: Pipeline[*], runs: PipelineRun[*]}'],
          ['+ plan(text, steps)', '+ start({steps, input})', '+ resume(runId)', '+ stop(runId)'],
          tag='{lib/pipeline.js}', size=S)
    d.cls('bg', 1400, 270, 'Background', ['− running: Map<wsId, child>'], ['+ specOf(ws)', '+ tick()', '+ stop()'],
          tag='{lib/background.js}', size=S, w=300)
    top = d.B('ipc')[1]
    d.line([(880, top), (880, 210)], dash=True)
    xs = {'store': 200, 'auto': 650, 'pipes': 1080, 'bg': 1550}
    d.line([(200, 210), (1550, 210)], dash=True)
    for k, lab in [('store', "«wb:storeInstall»"), ('auto', "«wb:auto*»"), ('pipes', "«wb:pipe»"),
                   ('bg', '«createBackground() · tick()»')]:
        d.dep([(xs[k], 210), (xs[k], 270)], lab, (xs[k] + 8, 245), anchor='start', size=12)

    d.cls('inst', 40, 560, 'WorkspaceInstaller', None, ['+ installWorkspace(target, populate, validate)',
                                                         '+ restoreWorkspaceBackups(root)'],
          tag='{lib/workspace-install.js}', size=S)
    d.cls('reg', 40, 800, 'WorkspaceRegistry', tag='{main.js · 见图 2-3a}', collapsed=True, size=S, w=260)
    d.dep([(200, d.B('store')[1]), (200, 560)], '«atomicInstallDir → installWorkspace()»', (210, 470), anchor='start', size=12)
    d.dep([(170, d.B('inst')[1]), (170, 800)], '«validate(staged)»', (180, 740), anchor='start', size=12)
    n = d.note(330, 800, ['staging → validate → 旧版改名为备份 → rename 新版；', '失败用备份恢复；finally 删除 staging。',
                          'validate = validateStagedPackage → readPackage'], size=12)
    d.line([(360, 800), (360, d.B('inst')[1])], dash=True, sw=1.2, color=GRAY)

    d.cls('notify', 520, 600, 'Notifier', None, ['+ notify({title, body})'], tag='{lib/notify.js}', size=S, w=240)
    d.cls('exe', 900, 600, 'Executor', None, ['+ runAction(spec, opts)', '+ runScript(ws, action, uid)'],
          tag='{main.js · 见图 2-3a}', size=S, w=280)
    d.cls('bridge', 1420, 600, 'ScriptBridge', tag='{lib/script-bridge.js}', collapsed=True, size=S, w=240)
    ab, pb = d.B('auto')[1], d.B('pipes')[1]
    d.dep([(600, ab), (600, 600)], '«notify()»', (608, 570), anchor='start', size=12)
    d.dep([(760, ab), (760, 530), (950, 530), (950, 600)], '«launch()：findAction → 校验 → run…»', (770, 520), anchor='start', size=12)
    d.dep([(1040, pb), (1040, 600)], '«runStep()»', (1048, 570), anchor='start', size=12)
    d.dep([(1220, pb), (1220, 760), (700, 760), (700, d.B('notify')[1])], '«notify()»', (960, 752), size=12)
    d.dep([(d.R('auto')[0], 330), (900, 330)], None)
    d.text(860, 322, '«触发流水线»', 12, 'middle', color=GRAY)
    d.dep([(1550, d.B('bg')[1]), (1550, 600)], '«launch()：spawn 脚本 + 只开放 notify»', (1558, 540), anchor='start', size=12)
    d.note(1000, 820, ['依赖注入：launch / runStep / now / validate 由 main.js 传入，',
                       '业务模块不 require(\'electron\')，可直接 node --test（可测试性原则）'], size=12)
    d.save(os.path.join(OUT, 'fig2-3b-system-ext.svg'))


# ─────────────────────── 顺序图 helpers ───────────────────────
class Seq:
    def __init__(self, d, lanes, top, bottom, size=14):
        self.d, self.lanes, self.size, self.bottom = d, {}, size, bottom
        for key, x, label, kind in lanes:
            self.lanes[key] = x
            if kind == 'actor':
                cy = top + 4
                d.out.append(f'<circle cx="{x}" cy="{cy + 8}" r="8" fill="#fff" stroke="{LINE}" stroke-width="1.5"/>')
                d.line([(x, cy + 16), (x, cy + 34)])
                d.line([(x - 14, cy + 22), (x + 14, cy + 22)])
                d.line([(x - 12, cy + 48), (x, cy + 34), (x + 12, cy + 48)])
                d.text(x, cy + 66, label, size, 'middle')
                start = cy + 72
            elif kind == 'late':
                continue
            else:
                lines = label.split('\n')
                w = max(tw(l, size) for l in lines) + 28
                h = 14 + 20 * len(lines)
                d.rect(x - w / 2, top, w, h, fill='#DCE9F7')
                for i, l in enumerate(lines):
                    d.text(x, top + 22 + 20 * i, l, size, 'middle', underline=(i == 0))
                start = top + h
            d.line([(x, start), (x, bottom)], dash=True, sw=1, color=GRAY)

    def create(self, key, x, y, label):
        self.lanes[key] = x
        w = tw(label, self.size) + 28
        self.d.rect(x - w / 2, y - 18, w, 36, fill='#DCE9F7')
        self.d.text(x, y + 5, label, self.size, 'middle', underline=True)
        self.d.line([(x, y + 18), (x, self.bottom)], dash=True, sw=1, color=GRAY)
        return x - w / 2

    def act(self, key, y1, y2):
        x = self.lanes[key]
        self.d.rect(x - 6, y1, 12, y2 - y1, fill='#F2F2F2', sw=1.2)

    def msg(self, y, a, b, text, kind='sync', end_x=None):
        d, xa, xb = self.d, self.lanes[a], self.lanes[b]
        if a == b:
            d.line([(xa + 6, y), (xa + 46, y), (xa + 46, y + 24)])
            d.edge([(xa + 46, y + 24), (xa + 7, y + 24)], end='filled')
            d.text(xa + 54, y + 16, text, self.size - 1)
            return
        s = 1 if xb > xa else -1
        p1, p2 = (xa + 6 * s, y), (end_x if end_x is not None else xb - 6 * s, y)
        if kind == 'sync':
            d.edge([p1, p2], end='filled')
        elif kind == 'async':
            d.edge([p1, p2], end='arrow', color='#1F4E79')
        else:
            d.edge([p1, p2], end='arrow', dash=True)
        mid = (min(xa, xb) + 14) if s > 0 else (min(xa, xb) + 14)
        d.text(mid, y - 7, text, self.size - 1, color='#1F4E79' if kind == 'async' else LINE)

    def frag(self, x1, y1, x2, y2, op, guard=None, seps=()):
        d = self.d
        d.rect(x1, y1, x2 - x1, y2 - y1, fill='none', sw=1.2)
        w = tw(op, 14) + 22
        d.poly([(x1, y1), (x1 + w, y1), (x1 + w, y1 + 16), (x1 + w - 8, y1 + 24), (x1, y1 + 24)], '#fff', sw=1.2)
        d.text(x1 + 8, y1 + 18, op, 14, bold=True)
        if guard:
            d.text(x1 + w + 10, y1 + 18, guard, 13, bold=True, color='#7A3E00')
        for sy, g in seps:
            d.line([(x1, sy), (x2, sy)], dash=True, sw=1.2)
            d.text(x1 + 10, sy + 18, g, 13, bold=True, color='#7A3E00')


# ─────────────────────── 图 2-4 顺序图：执行命令型动作 ───────────────────────
def fig24():
    d = Diagram(1640, 1430, '图 2-4  顺序图：执行一个命令型动作',
                '实线实心箭头 = 同步调用；实线开放箭头（蓝）= 异步消息；虚线 = 返回；名称与 main.js / renderer 中一致')
    s = Seq(d, [('user', 80, '用户', 'actor'), ('ui', 280, ':WorkbenchUI', 'box'), ('wb', 500, ':WbApi\n(preload)', 'box'),
                ('ipc', 720, ':IpcRouter\n(main.js)', 'box'), ('exe', 960, ':Executor\n(main.js)', 'box'),
                ('res', 1290, ':RunResolver', 'box')], 96, 1410)
    s.act('ui', 186, 1384); s.act('wb', 268, 808); s.act('wb', 1047, 1092); s.act('ipc', 304, 772); s.act('ipc', 1083, 1128)
    s.act('exe', 386, 1340); s.act('res', 422, 460)
    s.msg(190, 'user', 'ui', '1: 点击动作卡片')
    s.msg(222, 'ui', 'ui', '2: startAction(w, a, aid)　[未在运行且可用]')
    s.msg(272, 'ui', 'wb', '3: run({workspaceId, actionId, command, cwd})')
    s.msg(308, 'wb', 'ipc', "4: invoke('wb:run', spec)")
    s.msg(340, 'ipc', 'ipc', '5: 查找动作；非 script → 命令型')
    s.msg(390, 'ipc', 'exe', '6: runAction(spec)')
    s.msg(426, 'exe', 'res', '7: resolveRun({command, cwd, pkgDir, exists})')
    s.msg(458, 'res', 'exe', '8: {ok, cwd, source}', 'return')
    s.frag(40, 478, 1600, 1395, 'alt', '[ok = false]', [(650, '[ok = true]')])
    s.msg(516, 'exe', 'ipc', '9: {ok:false, error}', 'return')
    s.msg(552, 'ipc', 'wb', '{ok:false, error}', 'return')
    s.msg(588, 'wb', 'ui', '{ok:false, error}', 'return')
    s.msg(624, 'ui', 'user', '显示 "Could not start: …"', 'return')
    left = s.create('child', 1510, 700, 'child:ChildProcess')
    s.msg(700, 'exe', 'child', '10: «create» spawn(cmd, {cwd, shell:true})', end_x=left)
    s.act('child', 718, 1300)
    s.msg(742, 'exe', 'ipc', '11: {ok:true, runId, pid}', 'return')
    s.msg(772, 'ipc', 'wb', '{ok:true, runId, pid}', 'return')
    s.msg(804, 'wb', 'ui', '{ok:true, runId, pid}', 'return')
    s.msg(846, 'exe', 'ui', "12: send({type:'started', runId, pid, cwd})  经 'wb:event'", 'async')
    s.frag(240, 866, 1580, 960, 'loop', '[进程仍有输出]')
    s.msg(910, 'child', 'exe', '13: stdout / stderr 数据', 'async')
    s.msg(944, 'exe', 'ui', "14: send({type:'output', stream, text})", 'async')
    s.frag(60, 970, 1580, 1236, 'opt', '[用户点击停止]')
    s.msg(1024, 'user', 'ui', '15: 点击 ■ 停止')
    s.msg(1050, 'ui', 'wb', '16: stop(runId)')
    s.msg(1086, 'wb', 'ipc', "17: invoke('wb:stop', runId)")
    s.msg(1122, 'ipc', 'exe', '18: stopRun(runId)')
    s.msg(1154, 'exe', 'exe', '19: rec.stopped = true；killTree(pid)')
    s.msg(1214, 'exe', 'child', '20: Windows taskkill /T /F；其它系统 进程组 SIGKILL', 'async')
    s.msg(1272, 'child', 'exe', '21: exit(code, signal)', 'async')
    d.line([(1498, 1300), (1522, 1324)], sw=2.5); d.line([(1522, 1300), (1498, 1324)], sw=2.5)
    s.msg(1336, 'exe', 'ui', "22: send({type:'exit', code, stopped, duration})", 'async')
    s.msg(1372, 'ui', 'user', '23: ✓ 成功 / ✗ 失败 / ■ 已停止 + 用时', 'return')
    d.note(1360, 560, ['Windows 下命令前加', "'chcp 65001>nul & '", '避免中文输出乱码'], size=12,
           attach=[(1400, 643), (1400, 700)])
    d.save(os.path.join(OUT, 'fig2-4-seq-run.svg'))


# ─────────────────────── 图 2-5 顺序图：插件界面经宿主代理执行（Broker） ───────────────────────
def fig25():
    d = Diagram(1560, 860, '图 2-5  顺序图：插件自定义界面请求执行动作（Broker 代理 + 消息导向）',
                'iframe 拿不到 window.wb 和宿主 DOM；命令文本取自宿主自己的动作列表，iframe 只能给出 actionId')
    s = Seq(d, [('fr', 130, ':PluginFrame\n«sandbox iframe»', 'box'), ('host', 720, ':PluginHost', 'box'),
                ('ui', 1000, ':WorkbenchUI', 'box'), ('wb', 1200, ':WbApi', 'box'),
                ('main', 1420, ':IpcRouter / Executor\n(主进程)', 'box')], 96, 760)
    s.act('host', 176, 690); s.act('fr', 176, 690); s.act('ui', 376, 690); s.act('wb', 412, 524); s.act('main', 448, 590)
    s.msg(180, 'fr', 'host', "1: postMessage({type:'ready'})", 'async')
    s.msg(212, 'host', 'host', '2: 校验 ev.source')
    s.msg(262, 'host', 'fr', "3: postMessage({type:'host-init', workspace, actions, theme})", 'async')
    s.msg(298, 'fr', 'host', "4: postMessage({type:'run', actionId})", 'async')
    s.msg(330, 'host', 'host', '5: 查宿主动作列表；运行中则忽略')
    s.msg(380, 'host', 'ui', '6: startAction(w, a, actionId)')
    s.msg(416, 'ui', 'wb', '7: run({…, command: a.command})')
    s.msg(452, 'wb', 'main', "8: invoke('wb:run', spec)")
    s.msg(488, 'main', 'wb', '9: {ok:true, runId}', 'return')
    s.msg(520, 'wb', 'ui', '{ok:true, runId}', 'return')
    s.frag(60, 540, 1520, 700, 'loop', '[每个 started / output / exit 事件]')
    s.msg(584, 'main', 'ui', "10: 'wb:event' {type}", 'async')
    s.msg(620, 'ui', 'host', '11: postToPlugin(msg)')
    s.msg(660, 'host', 'fr', "12: postMessage({type: 'action-started' | 'output' | 'action-exit'})", 'async')
    d.note(60, 772, ['Broker：PluginHost 是插件界面与主进程之间唯一的代理；插件界面只发约定消息（ready / run / notify），',
                     '收到的只有约定消息（host-init / action-started / output / action-exit）。'], size=13)
    d.save(os.path.join(OUT, 'fig2-5-seq-broker.svg'))


# ─────────────────────── 图 2-6 活动图：商店原子安装 ───────────────────────
def fig26():
    d = Diagram(1320, 1360, '图 2-6  活动图：商店一键安装的原子安装流程（设计决策 D7）',
                '对应 installStorePlugin() → atomicInstallDir() → installWorkspace()')
    X = 430

    def act(cx, cy, text, w=520):
        lines = text.split('\n')
        h = 20 + 20 * len(lines)
        d.rect(cx - w / 2, cy - h / 2, w, h, fill='#EEF5FC', rx=18)
        for i, l in enumerate(lines):
            d.text(cx, cy - h / 2 + 25 + 20 * i, l, 14, 'middle')
        return (cx - w / 2, cy - h / 2, w, h)

    def dec(cx, cy, label=None):
        d.poly([(cx, cy - 20), (cx + 20, cy), (cx, cy + 20), (cx - 20, cy)], '#fff')
        if label:
            d.text(cx - 30, cy + 5, label, 13, 'end', color=GRAY)

    def final(cx, cy):
        d.out.append(f'<circle cx="{cx}" cy="{cy}" r="13" fill="#fff" stroke="{LINE}" stroke-width="1.5"/>')
        d.out.append(f'<circle cx="{cx}" cy="{cy}" r="8" fill="{LINE}"/>')

    def flow(pts, guard=None, at=None):
        d.edge(pts, end='arrow')
        if guard:
            d.text(at[0], at[1], guard, 13, color='#7A3E00')

    d.out.append(f'<circle cx="{X}" cy="100" r="11" fill="{LINE}"/>')
    flow([(X, 111), (X, 140)])
    act(X, 160, '在商店目录 STORE_CATALOG 中查找 itemId')
    flow([(X, 180), (X, 220)])
    dec(X, 240, '找到条目？')
    flow([(X + 20, 240), (840, 240)], '[否]', (X + 30, 232))
    act(1040, 240, '返回 {ok:false, error}', w=380); flow([(1040, 260), (1040, 290)]); final(1040, 304)
    flow([(X, 260), (X, 300)], '[是]', (X + 8, 286))
    act(X, 330, '确定目标目录 target\n（同名目录属于别的插件或要求保留 → 改用 id-2、id-3…）')
    flow([(X, 360), (X, 392)])
    act(X, 412, '若有上次残留的 .workbench-backup-*，先恢复或清理')
    flow([(X, 432), (X, 464)])
    act(X, 484, '在同级创建临时目录 .workbench-stage-*')
    flow([(X, 504), (X, 540)])
    dec(X, 560)
    d.text(X + 28, 598, '有本地插件包？', 13, color=GRAY)
    flow([(X - 20, 560), (190, 560), (190, 620)], '[是]', (240, 552))
    flow([(X + 20, 560), (690, 560), (690, 620)], '[否]', (600, 552))
    act(190, 650, '复制本地插件包\n（跳过 node_modules、.git 等）', w=340)
    act(690, 650, '生成 starter 包：manifest.json\nmeta.json · README.md · scripts/helper.js', w=380)
    flow([(190, 680), (190, 740), (X - 20, 740)])
    flow([(690, 680), (690, 740), (X + 20, 740)])
    dec(X, 740)
    flow([(X, 760), (X, 792)])
    act(X, 812, 'validate(staged)：readPackage → validateManifest')
    flow([(X, 832), (X, 870)])
    dec(X, 890, '校验通过？')
    flow([(X + 20, 890), (840, 890)], '[否]', (X + 30, 882))
    act(1040, 890, '删除临时目录，返回错误\n（已安装的旧版本不受影响）', w=380); flow([(1040, 920), (1040, 950)]); final(1040, 964)
    flow([(X, 910), (X, 950)], '[是]', (X + 8, 936))
    act(X, 970, '若 target 已存在：改名为 .workbench-backup-<id>')
    flow([(X, 990), (X, 1022)])
    act(X, 1042, 'rename(staging/<id> → target)')
    flow([(X, 1062), (X, 1100)])
    dec(X, 1120, '改名成功？')
    flow([(X + 20, 1120), (840, 1120)], '[否]', (X + 30, 1112))
    act(1040, 1120, '用备份恢复旧版本\n删除临时目录，返回错误', w=380); flow([(1040, 1140), (1040, 1170)]); final(1040, 1184)
    flow([(X, 1140), (X, 1180)], '[是]', (X + 8, 1166))
    act(X, 1200, '删除备份，返回 {ok:true, workspace}')
    flow([(X, 1220), (X, 1252)])
    act(X, 1272, 'finally：删除临时目录 .workbench-stage-*', w=420)
    flow([(X, 1292), (X, 1318)])
    final(X, 1332)
    d.save(os.path.join(OUT, 'fig2-6-activity-install.svg'))


# ─────────────────────── 图 2-7 整体类图 ───────────────────────
def fig27():
    d = Diagram(1500, 620 if uml.BARE[0] else 700, '图 2-7  整体类图：九个子系统的关键类',
                '虚线框 = 子系统；实线 = 关联；◆ = 组合；△ = 泛化；虚线箭头 = 依赖')
    o = 0 if uml.BARE[0] else 80
    S = 16

    def band(x, y, w, h, label, core=False):
        fill, stroke, ink = ('#E6F2EF', '#5E9A90', '#0B6E63') if core else ('#F5F8FB', '#8A9BAE', '#3D5A80')
        if PKG[0]:   # UML package: name in the tab, solid outline
            th, tw_ = 24, tw(label, 15) + 26
            d.rect(x, y + o, tw_, th + 2, fill=fill, stroke=stroke, sw=1.4)
            d.rect(x, y + o + th, w, h - th, fill=fill, stroke=stroke, sw=1.4)
            d.rect(x + 1, y + o + th - 1, tw_ - 2, 4, fill=fill, stroke=fill, sw=0)
            d.text(x + 13, y + o + 18, label, 15, bold=True, color=ink)
            return
        d.rect(x, y + o, w, h, fill=fill, stroke=stroke, sw=1.4, rx=10, dash='6 4')
        d.text(x + 12, y + o + 22, label, 15, bold=True, color=ink)

    band(10, 8, 204, 144, '界面外壳')
    band(230, 8, 534, 144, '自定义界面')
    band(780, 8, 710, 144, '个人首页')
    band(10, 164, 530, 165, '安全与信任')
    band(556, 164, 934, 165, '动作执行与控制（核心）', core=True)
    band(10, 341, 216, 268, 'AI 助手')
    band(241, 341, 205, 268, '插件商店')
    band(461, 341, 654, 268, '工作区管理')
    band(1131, 341, 359, 268, '自动化')

    def c(key, x, y, name, attrs=None, ops=None, **kw):
        return d.cls(key, x, y + o, name, attrs, ops, size=S, **kw)

    c('ui', 26, 42, 'WorkbenchUI', None, ['+ renderSidebar()', '+ startAction(aid)'])
    c('host', 260, 42, 'PluginHost', None, ['+ renderCustomUI(w)', '+ relay(msg)'])
    c('frame', 520, 42, 'PluginFrame', None, ['+ postMessage(run | stop)'], stereo='«sandbox iframe»')
    c('home', 820, 42, 'HomePage', ['todos · hot · music', 'quick: actionId[*]'])
    c('pal', 1110, 42, 'CommandPalette', None, ['+ items()', '+ choose(item)'])
    c('api', 170, 198, 'WbApi', None, ['+ run(spec)', '+ stop(runId)'], stereo='«interface»')
    c('ipc', 380, 198, 'IpcRouter', None, ["+ handle('wb:*')", '− check(args)'])
    c('exe', 600, 198, 'Executor', None, ['+ runAction(spec)', '+ stopRun(runId)', '− killTree(pid)'])
    c('run', 900, 198, 'Run', ['runId · pid', '/status: RunStatus'])
    c('ai', 26, 375, 'SpluginAssistant', None, ['+ recommend(text)', '+ searchGitHub(q)'])
    c('store', 264, 375, 'PluginStore', None, ['+ search(q)', '+ install(itemId)'])
    c('item', 272, 530, 'StoreItem', ['id · platforms'])
    c('reg', 477, 375, 'WorkspaceRegistry', None, ['+ allWorkspaces()', '− validate(manifest)'])
    c('ws', 477, 520, 'Workspace', ['id {unique}', 'version'])
    c('act', 846, 375, 'Action', ['title', 'platforms[*]'], abstract=True)
    c('cmd', 722, 530, 'CommandAction', ['command'])
    c('scr', 912, 530, 'ScriptAction', ['script: RelativePath'])
    c('rule', 1150, 375, 'AutomationRule', ['trigger: daily | interval', '  | folder | start'])
    c('pipe', 1150, 530, 'Pipeline', ['steps: actionRef[1..*]'])

    Y = lambda v: v + o
    # row 1
    y = d.R('ui', .5)[1]
    d.assoc([d.R('ui', .5), (260, y)], None, '0..1', start='dia', m2_off=(-34, -8), size=14)
    y = d.R('host', .5)[1]
    d.assoc([d.R('host', .5), (520, y)], '1', '0..1', m1_off=(6, -8), m2_off=(-34, -8), size=14)
    hx, px = 860, d.B('pal')[0]
    d.dep([(hx, d.B('home')[1]), (hx, Y(222)), (d.R('exe')[0], Y(222))])
    d.line([(px, d.B('pal')[1]), (px, Y(180)), (hx, Y(180))], dash=True)
    d.text(1110, Y(212) if PKG[0] else Y(198), '«运行常用动作»', 13, 'start', color=GRAY)
    # row 2
    x = 185
    d.dep([(x, d.B('ui')[1]), (x, Y(198))], '«use»', (x + 8, Y(182) if PKG[0] else Y(188)), anchor='start')
    y = Y(258)
    d.dep([(d.R('api')[0], y), (380, y)], '«IPC»', (341, y - 6))
    d.dep([(d.R('ipc')[0], y), (600, y)], '«调用»', (561, y - 6), anchor='start')
    d.assoc([(d.R('exe')[0], y), (900, y)], '1', '0..*', start='dia', m1_off=(28, -8), m2_off=(-40, -8), size=14)
    d.text(832, y + 20, 'runs', 13, 'middle', color=GRAY)
    # run → action
    x = 940
    d.assoc([(x, d.B('run')[1]), (x, Y(375))], '0..1', '1', m1_off=(8, 20), m2_off=(8, -8), size=14)
    d.text(x - 8, Y(350), '运行 ▼', 14, 'end', italic=True)
    # ipc → registry
    x = d.B('ipc')[0]
    d.dep([(x, d.B('ipc')[1]), (x, Y(336)), (662, Y(336)), (662, Y(375))])
    # row 3
    y = Y(420)
    d.assoc([(d.R('ai')[0], y), (264, y)], None, None, end='arrow')
    d.text(235, y - 8, '推荐', 13, 'middle', italic=True)
    x = d.B('store')[0]
    d.assoc([(x, d.B('store')[1]), (x, Y(530))], '1', '*', m1_off=(8, 18), m2_off=(8, -8), size=14)
    y = Y(562)
    d.assoc([(d.R('item')[0], y), (477, y)], '0..1', '*', m1_off=(4, -8), m2_off=(-16, -8), size=14)
    d.text(442, y + 20, '安装为', 13, 'middle', italic=True)
    x = 540
    d.assoc([(x, d.B('reg')[1]), (x, Y(520))], '1', '*', m1_off=(8, 18), m2_off=(8, -8), size=14)
    y = Y(570)
    d.assoc([(d.R('ws')[0], y), (695, y), (695, Y(418)), (846, Y(418))], '1', '1..*', start='dia',
            m1_off=(28, -8), m2_off=(-36, -8), size=14)
    d.gen('act', ['cmd', 'scr'], Y(505))
    y = Y(418)
    d.assoc([(1150, y), (d.R('act')[0], y)], '*', '1', m1_off=(-18, -8), m2_off=(10, -8), size=14)
    d.text(1062, y + 20, '引用', 13, 'middle', italic=True)
    y = d.L('pipe')[1]
    d.assoc([(1150, y), (1122, y), (1122, Y(445)), (d.R('act')[0], Y(445))], '*', '1..*',
            m1_off=(-18, -8), m2_off=(10, 20), size=14)
    d.text(1062, Y(465), '引用', 13, 'middle', italic=True)
    d.save(os.path.join(OUT, 'fig2-7-class-overview.svg'))


if __name__ == '__main__':
    import json
    tr = os.path.join(OUT, 'en.json')
    uml.TR.update(json.load(open(tr, encoding='utf-8')) if os.path.exists(tr) else {})
    for lang, bare in (('zh', False), ('en', False), ('zh', True), ('en', True)):
        uml.LANG[0], uml.BARE[0] = lang, bare
        for f in (fig21, fig22a, fig22b, fig23a, fig23b, fig24, fig25, fig26, fig27):
            f()
    miss = [x for x in uml.SEEN if x not in uml.TR]
    json.dump(miss, open(os.path.join(OUT, '.missing.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print('missing translations:', len(miss))
