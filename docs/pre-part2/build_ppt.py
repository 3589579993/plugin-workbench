# -*- coding: utf-8 -*-
"""Build the Part 2 deck on the group template, in Chinese or English.
python3 build_ppt.py <template.pptx> <out.pptx> zh|en"""
import copy, json, os, sys
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DECK = os.path.join(HERE, 'png', 'deck')
META = json.load(open(os.path.join(DECK, 'meta.json')))
sys.path.insert(0, HERE)
import script

LANG = sys.argv[3]
ZH = LANG == 'zh'
EA = 'Microsoft YaHei' if ZH else 'Arial'


def L(en, zh):
    return zh if ZH else en


DARK, TEAL, MID = '182C2D', '0F6F65', '4D6161'
TINT, TINT2, BORDER, WHITE = 'E8F3F0', 'D7ECE8', 'C9D7D3', 'FFFFFF'
BAR, AMBER, CREAM = '1C3030', 'E3A23B', 'FBF9F4'
X0, XW, XR = 2.10, 10.55, 12.65       # content column
TY = 0.98                             # title top
FY, FB = 1.66, 6.80                   # figure area top / bottom
TIMES, _ = script.timings()
TOTAL = len(script.SLIDES)

src = Presentation(sys.argv[1])
TPL_DIV, TPL_CONTENT = src.slides[4], src.slides[5]
CHROME_DROP = {'Section label', 'Title', 'Panel heading', 'Lower column divider', 'Chapter accent'}


def rgb(h):
    return RGBColor.from_string(h)


def clone(tpl, keep_all=False):
    s = src.slides.add_slide(tpl.slide_layout)
    for sh in list(s.shapes):
        sh._element.getparent().remove(sh._element)
    for sh in tpl.shapes:
        n = sh.name
        if not keep_all and (n in CHROME_DROP or n.startswith('Design') or n.startswith('Architecture')
                             or sh.shape_type == 19):
            continue
        s.shapes._spTree.append(copy.deepcopy(sh._element))
    return s


def set_text(shape, text):
    p = shape.text_frame.paragraphs[0]
    runs = p.runs
    if runs:
        runs[0].text = text
        for r in runs[1:]:
            r._r.getparent().remove(r._r)
    else:
        p.add_run().text = text
    for r in p.runs:
        rpr = r._r.get_or_add_rPr()
        for ea in rpr.findall(qn('a:ea')):
            ea.set('typeface', EA)
    for extra in shape.text_frame.paragraphs[1:]:
        extra._p.getparent().remove(extra._p)


def named(s, name):
    return [sh for sh in s.shapes if sh.name == name]


def chrome(s, page, key, section):
    for sh in named(s, 'Page number') + named(s, 'Presentation timing'):   # no page number / timing on slides
        sh._element.getparent().remove(sh._element)
    for sh in named(s, 'Part reference'):
        set_text(sh, section)
    for sh in named(s, 'Nav index 5'):           # template quirk: stray teal border on item 5
        sh.line.color.rgb = rgb('BFB2B7')


def tbox(s, x, y, w, h, runs, size=14, color=DARK, bold=False, align='l', anchor='t', name=None, spacing=None):
    sh = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    if name:
        sh.name = name
    tf = sh.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = {'t': MSO_ANCHOR.TOP, 'm': MSO_ANCHOR.MIDDLE, 'b': MSO_ANCHOR.BOTTOM}[anchor]
    paras = runs if isinstance(runs, list) else [runs]
    for i, para in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = {'l': PP_ALIGN.LEFT, 'c': PP_ALIGN.CENTER, 'r': PP_ALIGN.RIGHT}[align]
        if spacing:
            p.space_after = Pt(spacing)
        for text, o in ([(para, {})] if isinstance(para, str) else para):
            r = p.add_run()
            r.text = text
            f = r.font
            f.name = 'Arial'
            f.size = Pt(o.get('size', size))
            f.bold = o.get('bold', bold)
            f.color.rgb = rgb(o.get('color', color))
            rpr = r._r.get_or_add_rPr()
            rpr.set('lang', 'zh-CN' if ZH else 'en-US')
            rpr.append(rpr.makeelement(qn('a:ea'), {'typeface': EA}))
    return sh


def box(s, x, y, w, h, fill=WHITE, line=BORDER, shape=MSO_SHAPE.RECTANGLE, lw=0.75, radius=None):
    sh = s.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if fill:
        sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
    else:
        sh.fill.background()
    if line:
        sh.line.color.rgb = rgb(line); sh.line.width = Pt(lw)
    else:
        sh.line.fill.background()
    sh.shadow.inherit = False
    if radius is not None:
        sh.adjustments[0] = radius
    return sh


def title(s, text, demo=None):
    tbox(s, X0, TY, XW, 0.58, text, 28, DARK, True, anchor='m', name='Title')
    if False:   # demo badges removed at the user's request; demo cues stay in the script
        num, dur = demo
        box(s, XR - 3.0, TY + 0.06, 3.0, 0.46, BAR, None, MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.3)
        tri = box(s, XR - 2.82, TY + 0.19, 0.17, 0.2, AMBER, None, MSO_SHAPE.ISOSCELES_TRIANGLE)
        tri.rotation = 90
        tbox(s, XR - 2.5, TY + 0.06, 2.4, 0.46,
             [[(L('LIVE DEMO ', '现场演示 ') + str(num), {'bold': True, 'color': AMBER}), ('   ' + dur, {'color': 'B9CFCB'})]],
             14, WHITE, anchor='m')


def badge(s, x, y, text, d=0.34, fill=TEAL, size=12, color=WHITE):
    box(s, x, y, d, d, fill, WHITE if fill != TEAL else None, MSO_SHAPE.OVAL, lw=1.25)
    tbox(s, x, y, d, d, text, size, color, True, 'c', 'm')


def fig(s, base, x, y, w, h, align='c'):
    """Place png/deck/<base>-<lang>.png as large as fits in (w,h). Returns svg→slide mapper and the box."""
    name = f'{base}-{LANG}'
    path = os.path.join(DECK, name + '.png')
    iw, ih = Image.open(path).size
    sc = min(w / iw, h / ih)
    pw, ph = iw * sc, ih * sc
    px = x + (w - pw) / 2 if align == 'c' else x
    py = y
    p = s.shapes.add_picture(path, Inches(px), Inches(py), Inches(pw), Inches(ph))
    p.name = name
    p.line.color.rgb = rgb(BORDER); p.line.width = Pt(0.75)
    m = META.get(name)

    def to_slide(sx, sy):
        return px + (sx * m['k'] - m['l']) * sc, py + (sy * m['k'] - m['t']) * sc
    return to_slide, (px, py, pw, ph)


def notes(s, key):
    s.notes_slide.notes_text_frame.text = script.notes(key, LANG)


def footer(task_en, task_zh):
    return L('PART 2 · ' + task_en, '第二部分 · ' + task_zh)


# ───────────────────────── slides ─────────────────────────
def s_divider(page):
    s = clone(TPL_DIV, keep_all=True)
    chrome(s, page, 'divider', L('PART 2', '第二部分'))
    set_text(named(s, 'Section label')[0], L('PART 2', '第二部分'))
    set_text(named(s, 'Title')[0], L('System Design', '系统设计'))
    tbox(s, 2.14, 4.35, 10.4, 0.45, L('Two threads: run an action · install a plugin',
                                      '两条主线：点卡片运行一个动作 · 从商店装一个插件'), 18, MID)
    for i, (t, k) in enumerate([(L('6 tasks', '6 个问题'), L('subsystems → details', '子系统 → 其它细节')),
                                (L('8 UML diagrams', '8 张 UML 图'), L('class · sequence · activity', '类图 · 顺序图 · 活动图')),
                                (L('3 live demos', '3 段现场演示'), L('tour · run & stop · install', '导览 · 运行与停止 · 安装'))]):
        x = 2.14 + i * 3.5
        box(s, x, 5.2, 3.2, 0.95, TINT, BORDER)
        tbox(s, x + 0.2, 5.28, 2.9, 0.42, t, 20, TEAL, True, anchor='m')
        tbox(s, x + 0.2, 5.7, 2.9, 0.35, k, 12, MID, anchor='m')
    notes(s, 'divider')


def s_arch(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'arch', footer('TASK 1  SUBSYSTEMS AND REQUIREMENTS', 'TASK 1  子系统与需求'))
    title(s, L('Task 1 · Five layers, five requirements', 'Task 1 · 五层架构，每层满足一类需求'), (1, '0:30'))
    _, (px, py, pw, ph) = fig(s, 'fig2-1-architecture', X0, FY, 9.1, FB - FY, 'l')
    x = px + pw + 0.18
    w = XR - x
    rows = [('1', L('one-click', '一键运行'), L('view · run', '查看 · 运行')),
            ('2', L('secure', '安全'), L('whitelist API', '白名单接口')),
            ('3', L('run · store', '执行 · 商店'), L('main process', '主进程')),
            ('4', L('extensible', '可扩展'), L('49 plugins', '49 个插件')),
            ('5', L('portable', '可移植'), L('3 OSs', '三平台'))]
    hh = (ph - 0.12 * 4) / 5
    for i, (n, req, what) in enumerate(rows):
        y = py + i * (hh + 0.12)
        box(s, x, y, w, hh, TINT if i % 2 == 0 else WHITE, BORDER)
        badge(s, x + (w - 0.36) / 2, y + 0.1, n, 0.36)
        tbox(s, x + 0.05, y + 0.5, w - 0.1, 0.28, req, 12, TEAL, True, 'c')
        tbox(s, x + 0.05, y + 0.76, w - 0.1, 0.22, what, 10, MID, False, 'c')
    notes(s, 'arch')


def s_priorities(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'priorities', footer('TASK 2  DESIGN PRIORITIES', 'TASK 2  设计优先级'))
    title(s, L('Task 2 · Ranked priorities, each checkable', 'Task 2 · 设计优先级：从高到低，每项都有可检验的目标'))
    rows = [
        (L('Security', '安全'),
         L('Renderer has no local execution rights; only declared actions run, arbitrary and cross-workspace requests are rejected; plugin paths may not contain ".."',
           '渲染进程无本机执行权限；只执行清单声明的动作，拒绝任意命令和跨工作区请求；插件路径不能含 ".."'),
         L('Runs local commands and third-party plugins with the user\'s rights', '要执行本机命令、加载别人写的插件，一出漏洞就伤到用户文件')),
        (L('Reliability', '可靠'),
         L('One failed command never crashes the app; no managed child process left after Stop or quit; a failed install restores the old state',
           '单个命令失败不导致崩溃或卡死；停止、退出后不残留受管子进程；安装失败恢复原样'),
         L('It touches real processes and files; errors must not leave a mess', '操作的是真实进程和文件，出错不能留下残局')),
        (L('Usability', '易用'),
         L('3 new users, no docs, finish the first run and read the result within 3 minutes',
           '3 名新用户不看文档，3 分钟内完成首次执行并看懂结果'),
         L('It replaces scattered scripts; if harder than a terminal, nobody uses it', '目的是替代零散脚本，比命令行难用就没人用')),
        (L('Efficiency', '效率'),
         L('Click / switch < 200 ms; output shown < 500 ms (20 workspaces, 100 actions, 2 running, 20 lines/s)',
           '点击、切换响应 < 200 ms；输出回显 < 500 ms（20 个工作区、100 个动作、2 个并发、每秒 20 行）'),
         L('Live feedback is the point; otherwise it is just a black window', '"实时反馈"是卖点，否则和黑窗口没区别')),
        (L('Maintainability', '可维护'),
         L('UI layer holds no execution logic; lib modules don\'t depend on Electron and run under node --test',
           '界面层不含执行逻辑；lib 模块不依赖 Electron，可直接 node --test'),
         L('Several people keep adding features', '多人协作、功能持续增加')),
        (L('Extensibility / reuse', '可扩展 / 复用'),
         L('Manifest is versioned pure data; new features arrive as plugins without changing the host',
           '清单是带格式版本的纯数据；新功能以插件形式加入，不改宿主代码'),
         L('The value grows with the number of plugins', '工作台的价值靠插件数量增长')),
        (L('Portability', '可移植'),
         L('Pass on Windows 10/11 with 中文, space and & paths; macOS / Linux as an extension',
           'Windows 10/11 通过，支持中文、空格、& 路径；macOS / Linux 作为扩展'),
         L('Version 1 targets Windows first', '第一版聚焦 Windows，跨平台属于扩展')),
    ]
    head_y, top, rh = 1.70, 2.08, 0.66
    cols = [(0.0, 0.5), (0.55, 1.7), (2.3, 5.05), (7.45, 3.1)]
    for (x, w), t in zip(cols[1:], [L('Priority', '准则'), L('Checkable objective', '可检验的目标'), L('Why this rank', '为什么排在这里')]):
        tbox(s, X0 + x + 0.12, head_y, w, 0.32, t, 13, TEAL, True, anchor='m')
    for i, (name, goal, why) in enumerate(rows):
        y = top + i * rh
        top2 = i < 2
        box(s, X0, y, XW, rh - 0.08, TEAL if top2 else (TINT if i % 2 == 0 else WHITE), None if top2 else BORDER,
            MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.12)
        fg, sub = (WHITE, 'D7ECE8') if top2 else (DARK, MID)
        tbox(s, X0 + cols[0][0], y, cols[0][1] + 0.05, rh - 0.08, str(i + 1), 20, WHITE if top2 else TEAL, True, 'c', 'm')
        tbox(s, X0 + cols[1][0] + 0.12, y, cols[1][1], rh - 0.08, name, 15 if ZH else 13, fg, True, anchor='m')
        tbox(s, X0 + cols[2][0] + 0.12, y, cols[2][1] - 0.2, rh - 0.08, goal, 11.5 if ZH else 10.5, fg, anchor='m')
        tbox(s, X0 + cols[3][0] + 0.12, y, cols[3][1] - 0.2, rh - 0.08, why, 11 if ZH else 10, sub, anchor='m')
    notes(s, 'priorities')


def s_classes(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'classes', footer('TASK 3  OVERALL CLASS DIAGRAM', 'TASK 3  整体类图'))
    title(s, L('Task 3 · Overall class diagram', 'Task 3 · 整体类图：各子系统的关键类与关系'))
    to, (px, py, pw, ph) = fig(s, 'fig2-7-class-overview', X0, FY - 0.06, XW, 3.98)
    for n, (sx, sy) in [('1', (341, 284)), ('2', (700, 340)), ('3', (962, 488)), ('4', (835, 314))]:
        x, y = to(sx, sy)
        badge(s, x - 0.16, y - 0.16, n, 0.32, AMBER, 12)
    y = py + ph + 0.08
    tbox(s, X0, y - 0.02, XW, 0.26, [[(L('Follow one click through the classes', '跟着一次点击走一遍类图'), {'bold': True, 'color': TEAL}),
                                     (L('   (Run "Common development ports")', '　（以"常用开发端口"为例）'), {'color': MID})]],
         11 if ZH else 10, DARK)
    pts = [(L('Ask', '发请求'), L('WorkbenchUI calls WbApi.run with only two ids; the UI has no other way in',
                                  'WorkbenchUI 调 WbApi.run，只传两个 id；界面只有这个入口')),
           (L('Look up', '查动作'), L('IpcRouter finds the Action in WorkspaceRegistry; rules, pipelines, Home store the same id',
                                     'IpcRouter 按 id 从 WorkspaceRegistry 取 Action；流水线、首页也只存 id')),
           (L('Start', '启动'), L('abstract Action: ScriptAction runs a Node script, CommandAction a shell command',
                                 '抽象类 Action 分两种：ScriptAction 跑脚本，CommandAction 跑命令')),
           (L('Track', '记录'), L('Executor ◆ Run: one per action at a time, removed on exit; Stop kills the tree',
                                 'Executor ◆ Run：同一动作最多一个，退出即删；停止时杀整棵进程树'))]
    cw = XW / 4
    y += 0.34
    for i, (h, t) in enumerate(pts):
        x = X0 + i * cw
        badge(s, x, y + 0.02, str(i + 1), 0.3, AMBER, 11)
        tbox(s, x + 0.36, y - 0.03, cw - 0.42, 0.8,
             [[(h, {'bold': True, 'color': TEAL})], [(t, {})]], 10.5 if ZH else 10, DARK)
        if i < 3:
            tbox(s, x + cw - 0.2, y - 0.02, 0.2, 0.3, '›', 14, AMBER, True, 'c', 'm')
    notes(s, 'classes')


def s_method(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'method', footer('TASK 3  DESIGN METHOD', 'TASK 3  设计方法'))
    title(s, L('Task 3 · Method: top-down + bottom-up', 'Task 3 · 设计方法：自顶向下 + 自底向上'))
    cw, gap = 5.1, 0.35
    xl, xr = X0, X0 + cw + gap
    tbox(s, xl, 1.66, cw, 0.42, [[(L('Top-down', '自顶向下'), {'bold': True, 'color': TEAL}),
                                  (L('  ·  fix the structure first', '  ·  先定结构'), {'color': MID})]], 18 if ZH else 16)
    tbox(s, xr, 1.66, cw, 0.42, [[(L('Bottom-up', '自底向上'), {'bold': True, 'color': '9A6A12'}),
                                  (L('  ·  build reusable parts', '  ·  先造可复用零件'), {'color': MID})]], 18 if ZH else 16)
    td = [(L('Overall structure', '整体结构'), L('Main process holds local rights; the UI lives in a sandbox', '主进程有本机权限，界面放进沙箱：两个进程')),
          (L('Subsystems', '子系统'), L('Split by function into nine subsystems (Task 1)', '按功能划成九个子系统（Task 1）')),
          (L('Interfaces', '接口'), L('window.wb whitelist; IPC channels wb:run / wb:stop / wb:event', 'window.wb 白名单；IPC 通道 wb:run / wb:stop / wb:event')),
          (L('Classes and details', '类与细节'), L('Workspace / Action / Run; manifest fields, run states, killing the process tree', 'Workspace / Action / Run；清单字段、运行状态、关闭进程树'))]
    bh, bg = 0.97, 0.23
    for i, (h, t) in enumerate(td):
        y = 2.18 + i * (bh + bg)
        box(s, xl, y, cw, bh, TEAL if i == 0 else TINT, None if i == 0 else BORDER, MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.15)
        fg = WHITE if i == 0 else DARK
        badge(s, xl + 0.18, y + (bh - 0.42) / 2, str(i + 1), 0.42, WHITE if i == 0 else TEAL, 14, TEAL if i == 0 else WHITE)
        tbox(s, xl + 0.78, y, cw - 0.92, bh, [[(h, {'bold': True, 'size': 15 if ZH else 14})], [(t, {'color': 'D7ECE8' if i == 0 else MID})]],
             13 if ZH else 12, fg, anchor='m')
        if i < 3:
            tbox(s, xl, y + bh - 0.03, cw, bg + 0.06, '▼', 11, TEAL, False, 'c', 'm')
    bu = [(L('Reuse upward', '复用到上层'), L('Store reuses manifest validation; automation and pipelines find actions via findAction and run them through the same entry', '商店安装复用清单校验；自动化、流水线用 findAction 找动作，走同一执行入口')),
          (L('Assemble the core', '拼成执行核心'), L('Executor uses these utilities to run and stop actions', 'Executor 用这些小工具完成运行与停止')),
          (L('Reusable utilities', '可复用小工具'), L('action-spec, resolve-run, script-bridge, plugin-sdk: no Electron, unit-tested with node --test', 'action-spec、resolve-run、script-bridge、plugin-sdk：不依赖 Electron，可用 node --test 单测'))]
    bh2, bg2 = 1.27, 0.37
    for i, (h, t) in enumerate(bu):
        y = 2.18 + i * (bh2 + bg2)
        n = 3 - i
        first = n == 1
        box(s, xr, y, cw, bh2, AMBER if first else 'FBF0DA', None if first else 'E8D2A6', MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.15)
        badge(s, xr + 0.18, y + (bh2 - 0.42) / 2, str(n), 0.42, WHITE if first else AMBER, 14, '9A6A12' if first else WHITE)
        tbox(s, xr + 0.78, y, cw - 0.92, bh2, [[(h, {'bold': True, 'size': 15 if ZH else 14})], [(t, {'color': DARK if first else MID})]],
             13 if ZH else 12, DARK, anchor='m')
        if i < 2:
            tbox(s, xr, y + bh2 - 0.02, cw, bg2 + 0.04, '▲', 13, '9A6A12', False, 'c', 'm')
    notes(s, 'method')


def s_seq(page, part):
    s = clone(TPL_CONTENT)
    key = 'seq1' if part == 'a' else 'seq2'
    chrome(s, page, key, L('PART 2 · BACKUP FOR Q&A', '第二部分 · 答辩备用'))
    if part == 'a':
        title(s, L('Backup · Sequence (1/2): request and start', '备用 · 顺序图（1/2）：请求与启动'))
    else:
        title(s, L('Backup · Sequence (2/2): output and stop', '备用 · 顺序图（2/2）：输出、停止、结束'))
    fig(s, f'fig2-4-seq-run-{part}', X0, FY, XW, FB - FY)
    notes(s, key)


CRIT = lambda: [L('Security', '安全'), L('Reliability', '可靠'), L('Usability', '易用'), L('Efficiency', '效率')]


def run_(p, text, size, color, bold=False):
    r = p.add_run(); r.text = text
    r.font.name = 'Arial'; r.font.size = Pt(size); r.font.bold = bold; r.font.color.rgb = rgb(color)
    rpr = r._r.get_or_add_rPr(); rpr.append(rpr.makeelement(qn('a:ea'), {'typeface': EA}))
    return r


def dnmo_table(s, x, y, opts, widths, rh=0.36, hh=0.34):
    """opts: [(name, [4 marks], chosen)] — a mark starting with DNMO is shaded amber."""
    tb = s.shapes.add_table(len(opts) + 1, 6, Inches(x), Inches(y), Inches(sum(widths)), Inches(hh + rh * len(opts))).table
    for j, w in enumerate(widths):
        tb.columns[j].width = Inches(w)
    heads = [L('Alternative', '备选方案')] + [f'{i + 1} {c}' for i, c in enumerate(CRIT())] + [L('Result', '结论')]
    for i in range(len(opts) + 1):
        tb.rows[i].height = Inches(hh if i == 0 else rh)
        for j in range(6):
            cell = tb.cell(i, j)
            cell.margin_left = cell.margin_right = Inches(0.08)
            cell.margin_top = cell.margin_bottom = Inches(0.02)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            if i == 0:
                v, fill, col, bold = heads[j], DARK, WHITE, True
            else:
                name, marks, chosen = opts[i - 1]
                v = name if j == 0 else (L('chosen', '采用') if chosen else L('dropped', '淘汰')) if j == 5 else marks[j - 1]
                bad = j in (1, 2, 3, 4) and v.startswith('DNMO')
                fill = AMBER if bad else (TINT if chosen else (WHITE if i % 2 else CREAM))
                if j == 5:
                    fill = TEAL if chosen else 'E9E4DA'
                col = WHITE if (j == 5 and chosen) else (DARK if (bad or j == 0) else (TEAL if v.startswith('✓') else MID))
                bold = bad or j in (0, 5)
            cell.fill.solid(); cell.fill.fore_color.rgb = rgb(fill)
            tf = cell.text_frame; tf.text = ''
            p = tf.paragraphs[0]
            p.alignment = PP_ALIGN.LEFT if j == 0 else PP_ALIGN.CENTER
            small = i and v.startswith('DNMO ')
            run_(p, v, (10.5 if small else 12) if ZH else (10 if small else 11), col, bold)
    return hh + rh * len(opts)


def s_issues(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'issues', footer('TASK 4  MAJOR DESIGN ISSUES', 'TASK 4  主要设计问题'))
    title(s, L('Task 4 · Issues: check every option against the priorities', 'Task 4 · 设计问题：拿每个方案对照优先级目标'))
    tbox(s, X0, 1.6, 10.3, 0.5,
         [[(L('Method: ', '方法：'), {'bold': True, 'color': TEAL}),
           (L('score each alternative against the Task 2 objectives; DNMO = Does Not Meet the Objective; drop any that fail a higher priority, then weigh the cost',
              '按 Task 2 的目标逐项打分，不达标标 DNMO（Does Not Meet the Objective）；高优先级不达标的先淘汰，剩下的比代价'), {})]],
         12 if ZH else 11, DARK)
    widths = [3.3, 1.5, 1.5, 1.5, 1.5, 0.95]
    D = 'DNMO'
    issues = [
        (L('Issue 1 · How does the UI run local commands?', '问题 1 · 界面怎样执行本机命令？'), [
            (L('A  Give the UI Node rights, run directly', 'A  直接给界面开 Node 权限执行'), [D, '✓', '✓', L('✓ fastest', '✓ 最快')], False),
            (L('B  System confirm dialog on every run', 'B  每次运行都弹系统确认框'), ['✓', '✓', L('DNMO  nags', 'DNMO 频繁打断'), '✓'], False),
            (L('C  Whitelist API + main process runs it', 'C  白名单接口 + 主进程执行'), ['✓', '✓', '✓', L('✓ one extra IPC', '✓ 多一次 IPC')], True)],
         L('Security ranks first, so A is out; B breaks the 3-minute first run; C costs only one IPC hop',
           '安全排第一，A 直接淘汰；B 每次弹框，违背"3 分钟上手"；C 只多一次 IPC，代价最小')),
        (L('Issue 2 · How is a plugin\'s own UI embedded?', '问题 2 · 插件自带的界面怎样嵌入？'), [
            (L('A  Inject plugin HTML into the host page', 'A  把插件页面直接注入宿主'), [L('DNMO  host API', 'DNMO 能直接调 wb'), '✓', '✓', L('✓ fastest', '✓ 最快')], False),
            (L('B  Open a separate window per plugin', 'B  每个插件单开一个窗口'), ['✓', '✓', L('DNMO  cluttered', 'DNMO 窗口满天飞'), L('✓ more memory', '✓ 多占内存')], False),
            (L('C  Sandboxed iframe + postMessage', 'C  沙箱 iframe + postMessage'), ['✓', '✓', '✓', L('✓ one relay', '✓ 多一次转发')], True)],
         L('A lets plugin code reach the host API; B splits the workbench apart; C isolates the plugin and the host only relays agreed messages',
           'A 让插件代码直接碰到宿主接口；B 让工作台四分五裂；C 把插件隔离，宿主只转发约定好的消息')),
    ]
    y = 2.16
    for head, opts, why in issues:
        tbox(s, X0, y, XW, 0.3, head, 14 if ZH else 13, DARK, True, anchor='m')
        y += 0.34
        y += dnmo_table(s, X0, y, opts, widths) + 0.06
        tbox(s, X0, y, sum(widths), 0.3,
             [[(L('Decision C · ', '决定 C · '), {'bold': True, 'color': TEAL}), (why, {})]], 11.5 if ZH else 10.5, DARK, anchor='m')
        y += 0.42
    notes(s, 'issues')


def s_install(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'install', footer('TASK 4  ISSUE 3  PLUGIN INSTALL', 'TASK 4  问题 3  插件安装'))
    title(s, L('Task 4 · Issue 3: how are plugins installed?', 'Task 4 · 问题 3：插件怎样安装？'))
    _, (px, py, pw, ph) = fig(s, 'fig2-6-activity-install', X0, FY, 5.3, FB - FY, 'l')
    x = px + pw + 0.3
    w = XR - x
    D = 'DNMO'
    cards = [(L('A  Unpack straight over the old version', 'A  直接解压覆盖旧版本'), ['✓', D, '✓', '✓'],
              L('a crash midway leaves half a plugin', '中途失败会留下半个插件'), False),
             (L('B  Delete the old version, then unpack', 'B  先删旧版本再解压'), ['✓', D, '✓', '✓'],
              L('if it fails, old and new are both gone', '失败后新旧版本都没了'), False),
             (L('C  Staging → validate → backup → rename', 'C  临时目录 → 校验 → 备份 → 改名'), ['✓', '✓', '✓', L('✓ slightly slower', '✓ 稍慢')],
              L('any failed step rolls back; this is the flow on the left', '任何一步失败都退回原样，就是左图的流程'), True)]
    ch = 1.2
    for i, (name, marks, why, chosen) in enumerate(cards):
        y = py + i * (ch + 0.14)
        box(s, x, y, w, ch, TINT if chosen else WHITE, TEAL if chosen else BORDER, MSO_SHAPE.ROUNDED_RECTANGLE,
            lw=1.5 if chosen else 0.75, radius=0.1)
        tb = s.shapes.add_textbox(Inches(x + 0.15), Inches(y + 0.06), Inches(w - 0.3), Inches(ch - 0.12)).text_frame
        tb.word_wrap = True
        for m in ('margin_left', 'margin_right', 'margin_top', 'margin_bottom'):
            setattr(tb, m, 0)
        p = tb.paragraphs[0]
        run_(p, name, 15 if ZH else 13, TEAL if chosen else DARK, True)
        p = tb.add_paragraph(); p.space_before = Pt(3)
        for k, (c, mk) in enumerate(zip(CRIT(), marks)):
            run_(p, ('   ' if k else '') + c + ' ', 12 if ZH else 10.5, MID)
            run_(p, mk, 12 if ZH else 10.5, '9A6A12' if mk == D else TEAL, True)
        p = tb.add_paragraph(); p.space_before = Pt(4)
        run_(p, why, 12 if ZH else 11, MID)
    y = py + 3 * (ch + 0.14)
    hb = py + ph - y
    box(s, x, y, w, hb, TEAL, None, MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.1)
    tbox(s, x + 0.2, y, w - 0.4, hb,
         [[(L('Decision C · ', '决定 C · '), {'bold': True})],
          [(L('reliability ranks above speed; C is the only one with no half-installed state',
              '可靠排在效率前面；只有 C 不会出现装一半的状态'), {})]], 14 if ZH else 12, WHITE, anchor='m')
    notes(s, 'install')


def s_layers(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'layers', footer('TASK 5  MULTI-LAYER ARCHITECTURE', 'TASK 5  多层架构'))
    title(s, L('Task 5 · Main pattern: multi-layer architecture', 'Task 5 · 主要架构模式：多层架构'))
    _, (px, py, pw, ph) = fig(s, 'fig2-1-architecture', X0, FY - 0.04, 8.85, FB - FY + 0.04, 'l')
    rx = px + pw + 0.12
    rw = XR - rx
    tbox(s, rx, py, rw, 0.6, [[(L('How to read', '读图'), {'bold': True, 'color': TEAL})],
                              [(L('↓ dashed: calls', '↓ 虚线：向下调用'), {'color': DARK})],
                              [(L('↑ green: messages', '↑ 绿线：向上发消息'), {'color': '2E7D32'})]], 10.5 if ZH else 9.5, DARK, spacing=2)
    tbox(s, rx, py + 0.98, rw, 0.3, L('Supporting', '辅助模式'), 11.5, '9A6A12', True)
    aux = [(L('Broker', 'Broker'), L('plugin UI sends an actionId; the host runs it', '插件界面只发动作 id，宿主执行'), L('layer ① yellow box', '图中：① 黄框')),
           (L('Message-oriented', '消息导向'), L('wb:event, wb:request / reply', 'wb:event、wb:request / reply'), L('green arrows', '图中：绿色箭头')),
           (L('Client–server', '客户端-服务器'), L('local HTTP services opened in a webview', '本机 HTTP 服务，webview 访问'), L('layer ④ right box', '图中：④ 右框'))]
    y = py + 1.32
    for h, t, where in aux:
        box(s, rx, y, rw, 1.18, 'FBF3E3', None, MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.12)
        tbox(s, rx + 0.08, y + 0.04, rw - 0.14, 1.1, [[(h, {'bold': True, 'color': '9A6A12'})], [(t, {})], [(where, {'color': MID, 'size': 9})]],
             10 if ZH else 9, DARK, spacing=2)
        y += 1.28
    notes(s, 'layers')


def s_patterns(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'patterns', footer('TASK 5  MULTI-LAYER AND DESIGN PRINCIPLES', 'TASK 5  多层架构与设计原则'))
    title(s, L('Task 5 · Multi-layer and design principles', 'Task 5 · 多层架构与设计原则'))
    P = [(L('Divide and conquer', '分而治之'), L('five layers built apart', '五层分开设计、分开开发')),
         (L('Increase cohesion', '提高内聚'), L('UI shows; main process runs', '界面只显示，主进程管执行和数据')),
         (L('Reduce coupling', '降低耦合'), L('only window.wb + wb:* channels', '层间只走 window.wb 和 wb:* 通道')),
         (L('Increase abstraction', '提高抽象'), L('UI calls wb.run, not spawn', '界面只调 wb.run，不碰 spawn')),
         (L('Increase reusability', '提高可复用性'), L('lib/ as plain functions', 'lib/ 写成通用函数')),
         (L('Reuse existing work', '复用已有成果'), L('Chromium sandbox, Node child_process', '复用 Chromium 沙箱、Node 子进程')),
         (L('Design for flexibility', '为灵活性设计'), L('new feature = new plugin folder', '新功能 = 新插件文件夹')),
         (L('Anticipate obsolescence', '预见过时'), L('Electron kept to main + preload', 'Electron 只在主进程和 preload')),
         (L('Design for portability', '可移植'), L('platform code at the bottom', '平台差异压在最底层')),
         (L('Design for testability', '可测试'), L('node --test, no window', 'node --test，不用开窗口')),
         (L('Design defensively', '防御式设计'), L('check at every boundary', '每过一层查一次'))]
    deep = {3, 4, 8, 9, 10}
    lw = 3.75
    tbox(s, X0, 1.62, lw, 0.32, L('All 11 principles (course format)', '11 条原则逐条对应（课件格式）'), 12, MID, True, anchor='m')
    rh = 0.425
    for i, (h, t) in enumerate(P):
        y = 1.98 + i * rh
        badge(s, X0, y + 0.06, str(i + 1), 0.3, AMBER if i in deep else TEAL, 10)
        tbox(s, X0 + 0.38, y, lw - 0.4, rh, [[(h + '  ', {'bold': True, 'color': TEAL}), (t, {'color': DARK})]],
             10.5 if ZH else 9.5, DARK, anchor='m')
    cx, cw = X0 + lw + 0.2, XW - lw - 0.2
    tbox(s, cx, 1.62, cw, 0.32, L('Three of them, seen in our code', '挑三条，看代码里怎么落地'), 12, '9A6A12', True, anchor='m')
    cards = [
        (L('Kill a process: written once', '"杀进程"只写一次'), L('abstraction · portability · obsolescence', '提高抽象 · 可移植 · 预见过时'),
         L('Only killTree knows the OS: taskkill /T /F on Windows, SIGKILL to the process group elsewhere.',
           '只有 killTree 一个函数区分系统：Windows 用 taskkill /T /F，其他系统给整个进程组发 SIGKILL'),
         L('The Stop button and plugin background jobs both call it; the UI only calls wb.stop(runId).',
           '停止按钮、插件后台任务都只调用它；界面只知道 wb.stop(runId)')),
        (L('Tested without a window', '不开窗口也能测'), L('testability · reusability', '可测试 · 提高可复用性'),
         L('Logic lives in plain lib/ modules; Electron appears only in main.js, preload and a few small windows.',
           '逻辑放在 lib/ 的普通模块里；Electron 只出现在 main.js、preload 和几个小窗口'),
         L('Only 4 of 32 lib modules import Electron; 21 test files run with node --test.',
           'lib/ 32 个模块只有 4 个引用 Electron；21 个测试文件直接 node --test')),
        (L('Checked at every layer', '每过一层查一次'), L('defensive design · coupling', '防御式设计 · 降低耦合'),
         L('Plugin UI messages: source checked; preload: whitelist only; main: look up by id, validate manifest, refuse ".."; kill: protect list.',
           '插件界面消息先查来源；preload 只给白名单；主进程按 id 找动作、校验清单、拒绝 ".."；杀进程前查保护名单'),
         L('Web plugins lose their preload and allow only http/https: one layer slips, the next still holds.',
           '网页插件挂载时删掉 preload、只许 http/https——一层漏了，下一层还挡着')),
    ]
    ch, cg = 1.5, 0.12
    for i, (h, tags, how, proof) in enumerate(cards):
        y = 1.98 + i * (ch + cg)
        box(s, cx, y, cw, ch, TINT if i != 1 else WHITE, BORDER, MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.08)
        tbox(s, cx + 0.18, y + 0.08, cw - 0.3, 0.34, [[(h, {'bold': True, 'color': DARK}), ('   ' + tags, {'color': '9A6A12', 'size': 10 if ZH else 9})]],
             14 if ZH else 13, DARK, anchor='m')
        tbox(s, cx + 0.18, y + 0.45, cw - 0.3, ch - 0.5,
             [[(L('How  ', '做法  '), {'bold': True, 'color': TEAL}), (how, {})],
              [(L('Proof  ', '证据  '), {'bold': True, 'color': TEAL}), (proof, {})]], 11 if ZH else 10, DARK, spacing=3)
    notes(s, 'patterns')


def s_broker(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'broker', L('PART 2 · BACKUP FOR Q&A', '第二部分 · 答辩备用'))
    title(s, L('Backup · Broker: the plugin UI sends only an actionId', '备用 · Broker：插件界面只能发 actionId'))
    fig(s, 'fig2-5-seq-broker', X0, FY, XW, FB - FY)
    notes(s, 'broker')


def s_details(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'details', footer('TASK 6  OTHER DETAILS', 'TASK 6  其它细节'))
    title(s, L('Task 6 · Details not mentioned yet', 'Task 6 · 前面没讲到的独特细节'))
    tiles = [
        ('➜', L('One sentence → a pipeline', '一句话拼出流水线'),
         L('Each step declares what it takes and produces; a shortest-path search (Dijkstra) over file types builds the chain. Pure rules, offline; a failed run resumes from that step.',
           '每个步骤声明"吃什么、产出什么"，在文件类型之间用最短路径（Dijkstra）找步骤链；纯规则、不联网，失败后从那一步接着跑')),
        ('AI', L('Local model option', '本地小模型'),
         L('Splugin can run a local Qwen3-4B + LoRA fine-tune offline, or use a cloud API; API keys are encrypted with the OS keychain (safeStorage).',
           'Splugin 可离线运行本地 Qwen3-4B + LoRA 微调模型，也能接云端接口；API Key 用系统钥匙串（safeStorage）加密保存')),
        ('⬇', L('Runtimes fetched on demand', '运行环境按需下载'),
         L('Tools or Python a plugin needs are downloaded on first use; SHA-256 is computed while downloading and a mismatch is thrown away.',
           '插件需要的工具或 Python 第一次用时自动下载，边下边算 SHA-256，校验不过就丢弃，用户不用自己装环境')),
        ('?', L('Scripts get dialogs', '脚本也能弹对话框'),
         L('Through the script bridge a plugin script asks the host for folder / file pickers, input boxes and confirms; a confirm is always clicked by the user.',
           '插件脚本经脚本桥请宿主弹出选文件夹、选文件、输入框和确认框；确认框永远由用户本人点')),
        ('⏰', L('Missed jobs catch up', '错过的任务会补跑'),
         L('A scheduled job missed while the app was closed runs at next start; folder triggers process new files as they arrive.',
           '软件关着时错过的定时任务，下次启动自动补上；也能监听文件夹，新文件一到就处理')),
        ('⛨', L('No accidental kills', '防止误杀进程'),
         L('Before killing a process the port tool checks a protect list: system-critical processes and the workbench itself are never killed.',
           '端口进程插件结束进程前先查保护名单：系统关键进程、工作台自己及其父进程一律不杀')),
    ]
    w, h, gx, gy, y0 = 5.2, 1.5, 0.15, 0.17, 1.7
    for i, (ic, t, body) in enumerate(tiles):
        x = X0 + (i % 2) * (w + gx)
        y = y0 + (i // 2) * (h + gy)
        box(s, x, y, w, h, TINT if (i // 2) % 2 == 0 else WHITE, BORDER, MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.08)
        badge(s, x + 0.2, y + 0.22, ic, 0.52, TEAL, 13 if len(ic) > 1 else 16)
        tbox(s, x + 0.9, y + 0.14, w - 1.05, 0.4, t, 15 if ZH else 14, DARK, True, anchor='m')
        tbox(s, x + 0.9, y + 0.56, w - 1.05, h - 0.66, body, 12 if ZH else 10.5, MID)
    notes(s, 'details')


def s_backup(page, base, en, zh, key):
    s = clone(TPL_CONTENT)
    chrome(s, page, key, L('PART 2 · BACKUP FOR Q&A', '第二部分 · 答辩备用'))
    title(s, L('Backup · ', '备用 · ') + L(en, zh))
    fig(s, base, X0, FY, XW, FB - FY)
    notes(s, key)



# ───────────── Task 1: functional subsystems ─────────────
from pptx.enum.shapes import MSO_CONNECTOR
from pptx.enum.dml import MSO_LINE

def arrow(s, x1, y1, x2, y2, color=MID, dash=False, w=1.5):
    c = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    c.line.color.rgb = rgb(color)
    c.line.width = Pt(w)
    if dash:
        c.line.dash_style = MSO_LINE.DASH
    ln = c.line._get_or_add_ln()
    ln.append(ln.makeelement(qn('a:tailEnd'), {'type': 'triangle', 'w': 'med', 'len': 'med'}))
    return c


def node(s, x, y, w, h, name, duty, fill=WHITE, line=BORDER, light=False, nsize=15, dsize=11):
    box(s, x, y, w, h, fill, line, MSO_SHAPE.ROUNDED_RECTANGLE, lw=1, radius=0.12)
    tbox(s, x + 0.08, y + 0.08, w - 0.16, h * 0.48 - 0.04, name, nsize, WHITE if light else DARK, True, 'c', 'b')
    tbox(s, x + 0.08, y + h * 0.5 + 0.02, w - 0.16, h * 0.5 - 0.1, duty, dsize, 'D7ECE8' if light else MID, False, 'c', 't')


def lab(s, x, y, w, text, color=MID, align='c', size=10):
    tbox(s, x, y, w, 0.24, text, size, color, False, align, 'm')


def s_sub_map(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'sub_map', footer('TASK 1  SUBSYSTEMS', 'TASK 1  子系统划分'))
    title(s, L('Task 1 · Nine subsystems around one execution core', 'Task 1 · 九个子系统，围绕一个执行核心'))
    # top row: UI shell + home
    node(s, 2.10, 1.72, 6.75, 0.85, L('UI shell', '界面外壳'),
         L('sidebar · action cards · output panel · theme · zh/en', '侧栏 · 动作卡片 · 输出面板 · 深浅色 · 中英文'), TINT)
    node(s, 9.05, 1.72, 3.60, 0.85, L('Home page', '个人首页'),
         L('to-dos · trends · music · command palette', '待办 · 热榜 · 音乐 · 命令面板'), TINT)
    # security band + core
    node(s, 5.30, 3.00, 4.15, 0.62, L('Security & trust', '安全与信任'),
         L('whitelist API window.wb · declared actions only', '白名单接口 window.wb · 只认已声明的动作'), TINT2, TEAL, nsize=13, dsize=10)
    node(s, 5.30, 3.78, 4.15, 1.12, L('Action execution (core)', '动作执行与控制（核心）'),
         L('run command / script · live output · stop process tree', '运行命令 / 脚本 · 实时输出 · 停止进程树'), TEAL, None, True, 16, 11)
    # side boxes
    node(s, 2.10, 3.12, 2.55, 1.35, L('Workspace manager', '工作区管理'),
         L('scan · validate manifest · refresh / remove', '扫描 · 校验清单 · 刷新 / 卸载'))
    node(s, 10.10, 3.12, 2.55, 1.35, L('Plugin custom UI', '自定义界面'),
         L('sandboxed iframe · controlled messages', '沙箱 iframe · 受控消息'))
    # bottom row
    node(s, 2.10, 5.50, 2.90, 1.20, L('Plugin store', '插件商店'),
         L('browse · search · atomic install', '浏览 · 搜索 · 原子安装'))
    node(s, 5.60, 5.50, 3.40, 1.20, L('AI assistant (Splugin)', 'AI 助手（Splugin）'),
         L('find plugins in one sentence · GitHub check', '一句话找插件 · GitHub 适配检查'))
    node(s, 9.60, 5.50, 3.05, 1.20, L('Automation', '自动化'),
         L('pipelines · timed / folder triggers', '流水线 · 定时 / 文件夹触发'))
    # arrows
    arrow(s, 6.40, 2.57, 6.40, 3.00)                       # UI → security
    lab(s, 4.30, 2.66, 2.0, L('click: run / stop', '点卡片：run / stop'), DARK, 'r')
    arrow(s, 8.35, 3.00, 8.35, 2.57, TEAL, True)           # security → UI (events)
    lab(s, 8.45, 2.66, 2.3, L('live output · status', '实时输出 · 运行状态'), TEAL, 'l')
    arrow(s, 7.37, 3.62, 7.37, 3.78, TEAL, w=2)             # security → core
    arrow(s, 4.65, 4.25, 5.30, 4.25)                       # workspace → core
    lab(s, 4.55, 3.98, 0.85, L('actions', '已校验动作'), DARK, 'c', 9)
    arrow(s, 10.10, 3.31, 9.45, 3.31)                      # custom UI → security
    lab(s, 9.50, 3.62, 0.62, 'actionId', DARK, 'c', 9)
    arrow(s, 3.38, 5.50, 3.38, 4.47)                       # store → workspace
    lab(s, 3.48, 4.85, 1.7, L('install → new workspace', '安装 → 新工作区'), DARK, 'l', 10)
    arrow(s, 5.60, 6.10, 5.00, 6.10)                       # AI → store
    lab(s, 4.98, 5.80, 0.66, L('pick', '推荐'), DARK, 'c', 9)
    arrow(s, 10.40, 5.50, 9.30, 4.90)                      # automation → core
    lab(s, 9.95, 4.98, 2.7, L('runs actions by rule / step', '按规则 / 步骤调用动作'), DARK, 'l', 10)
    notes(s, 'sub_map')


SUB_BASE = [
    (L('UI shell', '界面外壳'),
     L('Frameless window, workspace sidebar, action cards, output panel; resizable panels; light/dark, zh/en',
       '无边框窗口、侧栏工作区列表与动作卡片、输出面板；面板可拖拽；深浅色、中英文'),
     L('One entry point showing workspaces, actions, commands and status; resizable panels; visual spec; < 200 ms response; first run within 3 min',
       '统一入口：显示工作区、动作按钮、命令与状态；面板可调；遵循视觉规范；交互 < 200 ms；新用户 3 分钟内完成首次执行')),
    (L('Workspace manager', '工作区管理'),
     L('Scan the workspace folder, read and validate manifest.json, list, refresh and remove workspaces',
       '扫描工作区目录，读取并校验 manifest.json，列出、刷新、卸载工作区'),
     L('Validate manifests; skip bad packages with a hint, others unaffected; keep the loaded one on duplicate ids; packages in user data; versioned pure-data manifest',
       '校验清单，非法包跳过并提示、不影响其余插件；标识重复时保留已装载的；包放在用户数据目录；清单是带版本的纯数据')),
    (L('Action execution (core)', '动作执行与控制（核心）'),
     L('Resolve the working folder, run the command or script, stream output and status; Stop ends the whole process tree; clean up on quit',
       '解析运行目录，执行命令或脚本，实时回传输出与状态；停止时结束整棵进程树，退出时回收'),
     L('One-click local commands; live output (< 500 ms); exit code, time and failure cause; no double start; Stop includes children; one failure never crashes the app; 中文 / space / & paths',
       '一键执行本机命令；输出即时显示（< 500 ms）；显示退出码、耗时和失败原因；同一动作不重复启动；停止含子进程；单个失败不崩溃；支持中文、空格、& 路径')),
    (L('Security & trust', '安全与信任'),
     L('The UI asks for power only through the whitelist API window.wb; the main process checks arguments; plugin file paths cannot escape the package',
       '界面只能经白名单接口 window.wb 请求能力；主进程检查参数；插件路径不能越出包目录'),
     L('Sandboxed renderer, no local rights; only declared actions, no arbitrary or cross-workspace requests; loading a UI runs nothing',
       '渲染进程在沙箱中、无本机执行权限；只接受清单声明过的动作，拒绝任意命令和跨工作区请求；装载界面不自动执行')),
    (L('Plugin custom UI', '自定义界面'),
     L('Show a plugin\'s own UI in a sandboxed iframe; the host relays a few agreed messages',
       '在沙箱 iframe 中显示插件自带界面，由宿主转发几种约定好的消息'),
     L('Plugin UIs in a sandbox; messages only start, stop or follow this workspace\'s actions; same execution entry and status rules as cards',
       '以沙箱方式显示自带界面；消息只能启动、停止、订阅本工作区动作；与卡片共用同一执行入口和状态规则')),
]

SUB_EXT = [
    (L('Plugin store', '插件商店'), L('Part 3', 'Part 3 新增'),
     L('Browse by category, search; one-click install (staging, validate, backup, roll back on failure)',
       '分类浏览、搜索插件；一键安装（临时目录、校验、备份、失败回滚）'),
     L('Search the store in natural language, see details or a clear "no match"; searching never installs or runs anything; [added] a failed install restores the old state and never overwrites other plugins',
       '用自然语言检索商店，可查看详情或明确提示无匹配；搜索和查看不自动安装或执行；【补充】安装失败自动恢复原样，不覆盖其他插件')),
    (L('AI assistant (Splugin)', 'AI 助手（Splugin）'), L('Part 3', 'Part 3 新增'),
     L('Describe a need in one sentence to find plugins; if the store has none, search GitHub and check whether a project can plug in',
       '用一句话描述需求来找插件；商店没有时检索 GitHub，检查项目能否接入工作台'),
     L('When the store has no match, an LLM helps search GitHub; results have real sources, ranked by stars; show the setup plan and get consent first; outside content is untrusted and never skips confirmation',
       '商店无匹配时由大模型辅助检索 GitHub，结果来源真实、按星数排序；配置前展示方案并经用户确认；外部内容不可信，不得绕过确认')),
    (L('Automation', '自动化'), L('added', '补充需求'),
     L('Pipelines chain actions in order; automation rules fire on time, interval, folder change or startup; background jobs run periodically',
       '流水线把多个动作按顺序串起来；自动任务按定时、间隔、文件夹变化、启动时触发；后台任务定期运行'),
     L('Multi-step jobs run on their own, each step\'s output feeds the next; rules only point to actions, never copy commands; notify when done or failed',
       '多步任务自动衔接，上一步的产出交给下一步；规则只引用动作、不复制命令；完成或失败时发通知')),
    (L('Home page', '个人首页'), L('added', '补充需求'),
     L('To-dos, trends, music and favourite actions; a command palette to search and run anything',
       '待办、热榜、音乐、常用动作入口；命令面板快速搜索并运行'),
     L('Common functions visible right away, less searching and switching; find and run any action quickly',
       '打开就能看到常用功能，减少查找和切换；快速找到并运行任意动作')),
]


def sub_table(s, rows, widths, top, row_h, head_h=0.42, tags=False):
    heads = (L('Subsystem', '子系统'), L('Responsibility', '职责'), L('Requirements it meets', '对应需求'))
    tb = s.shapes.add_table(len(rows) + 1, 3, Inches(X0), Inches(top), Inches(sum(widths)),
                            Inches(head_h + row_h * len(rows))).table
    for j, w in enumerate(widths):
        tb.columns[j].width = Inches(w)
    size = 12 if ZH else 11
    for i in range(len(rows) + 1):
        tb.rows[i].height = Inches(head_h if i == 0 else row_h)
        for j in range(3):
            cell = tb.cell(i, j)
            cell.fill.solid()
            cell.fill.fore_color.rgb = rgb(DARK if i == 0 else (TINT if j == 0 else (WHITE if i % 2 else CREAM)))
            cell.margin_left = cell.margin_right = Inches(0.1)
            cell.margin_top = cell.margin_bottom = Inches(0.03)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            tf = cell.text_frame
            tf.text = ''
            tf.word_wrap = True
            def put(p, text, sz, bold, color):
                r = p.add_run(); r.text = text
                r.font.name = 'Arial'; r.font.size = Pt(sz); r.font.bold = bold; r.font.color.rgb = rgb(color)
                rpr = r._r.get_or_add_rPr(); rpr.set('lang', 'zh-CN' if ZH else 'en-US')
                rpr.append(rpr.makeelement(qn('a:ea'), {'typeface': EA}))
            p = tf.paragraphs[0]
            if i == 0:
                put(p, heads[j], 14, True, WHITE)
                continue
            row = rows[i - 1]
            if j == 0:
                put(p, row[0], 14 if ZH else 13, True, TEAL)
                if tags:
                    p2 = tf.add_paragraph(); put(p2, row[1], 10, False, AMBER if row[1] in ('补充需求', 'added') else MID)
            else:
                text = row[j + (1 if tags else 0)]
                parts = text.split('【补充】' if ZH else '[added]')
                put(p, parts[0], size, False, DARK)
                if len(parts) > 1:
                    put(p, L('[added] ', '【补充】'), size, True, 'B07A12')
                    put(p, parts[1], size, False, DARK)


def s_sub_base(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'sub_base', footer('TASK 1  SUBSYSTEMS AND REQUIREMENTS', 'TASK 1  子系统与需求'))
    title(s, L('Task 1 · Core subsystems ← Part 1 requirements', 'Task 1 · 基础子系统 ← 对应 Part 1 需求'))
    sub_table(s, SUB_BASE, [1.95, 3.7, 4.9], 1.68, 0.9)
    notes(s, 'sub_base')


def s_sub_ext(page):
    s = clone(TPL_CONTENT)
    chrome(s, page, 'sub_ext', footer('TASK 1  SUBSYSTEMS AND REQUIREMENTS', 'TASK 1  子系统与需求'))
    title(s, L('Task 1 · Extended subsystems ← Part 3 + added', 'Task 1 · 扩展子系统 ← Part 3 新增与补充需求'))
    sub_table(s, SUB_EXT, [2.05, 3.7, 4.8], 1.70, 1.18, tags=True)
    notes(s, 'sub_ext')


order = [s_divider, s_sub_map, s_sub_base, s_sub_ext, s_priorities, s_classes, s_method,
         s_issues, s_install, s_layers, s_patterns, s_details,
         lambda p: s_seq(p, 'a'), lambda p: s_seq(p, 'b'), s_broker]
assert len(order) == TOTAL
for i, f in enumerate(order):
    f(i + 1)

lst = src.slides._sldIdLst
for sid in list(lst)[:29]:
    src.part.drop_rel(sid.get(qn('r:id')))
    lst.remove(sid)
src.save(sys.argv[2])
print('saved', sys.argv[2], len(src.slides), 'slides')
