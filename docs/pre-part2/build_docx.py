# -*- coding: utf-8 -*-
"""Export the script as Word: python3 build_docx.py zh|en <out.docx>"""
import re, sys, os
from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import script

LANG, OUT = sys.argv[1], sys.argv[2]
ZH = LANG == 'zh'
L = lambda en, zh: zh if ZH else en
TEAL, MID, AMBER = RGBColor(0x0F, 0x6F, 0x65), RGBColor(0x4D, 0x61, 0x61), RGBColor(0xB0, 0x6E, 0x00)
FONT_EA = 'Microsoft YaHei' if ZH else 'Arial'

TITLES = {
    'divider': L('Part 2 divider', '第二部分封面'), 'sub_map': L('Task 1 · Subsystem map', 'Task 1 · 子系统划分'), 'sub_base': L('Task 1 · Core subsystems and requirements', 'Task 1 · 基础子系统与需求'), 'sub_ext': L('Task 1 · Extended subsystems and requirements', 'Task 1 · 扩展子系统与需求'),
    'priorities': L('Task 2 · Design priorities', 'Task 2 · 设计优先级'),
    'classes': L('Task 3 · Overall class diagram', 'Task 3 · 整体类图'), 'method': L('Task 3 · Design method', 'Task 3 · 设计方法'),
    'seq1': L('Backup · Sequence (1/2)', '备用 · 顺序图（1/2）'), 'seq2': L('Backup · Sequence (2/2)', '备用 · 顺序图（2/2）'),
    'issues': L('Task 4 · Issues 1 and 2', 'Task 4 · 问题 1、2'),
    'install': L('Task 4 · Issue 3: install', 'Task 4 · 问题 3：插件安装'),
    'layers': L('Task 5 · Multi-layer architecture', 'Task 5 · 多层架构'), 'patterns': L('Task 5 · Layers and principles', 'Task 5 · 多层架构与设计原则'),
    'broker': L('Backup · Broker', '备用 · Broker'), 'details': L('Task 6 · Other details', 'Task 6 · 其它细节'),
    'backup1': L('Backup · Domain model (2)', '备用 · 领域模型（二）'), 'backup2': L('Backup · System model (2)', '备用 · 系统模型（二）')}

doc = Document()
sec = doc.sections[0]
sec.left_margin = sec.right_margin = Cm(2.2)
st = doc.styles['Normal']
st.font.name = 'Arial'; st.font.size = Pt(11.5)
st.element.rPr.rFonts.set(qn('w:eastAsia'), FONT_EA)
for name in ('Title', 'Heading 1', 'Heading 2'):
    s = doc.styles[name]
    s.font.name = 'Arial'; s.font.color.rgb = TEAL
    s.element.get_or_add_rPr().get_or_add_rFonts().set(qn('w:eastAsia'), FONT_EA)


def run(p, text, bold=False, color=None, italic=False, size=None):
    r = p.add_run(text)
    r.bold, r.italic = bold, italic
    if color: r.font.color.rgb = color
    if size: r.font.size = Pt(size)
    r._element.get_or_add_rPr().get_or_add_rFonts().set(qn('w:eastAsia'), FONT_EA)
    return r


def body(p, text):
    """Speech in normal text, on-screen actions 【…】/[…] in amber italics."""
    pat = r'(【[^】]*】)' if ZH else r'(\[[^\]]*\])'
    for part in re.split(pat, text):
        if not part: continue
        if re.fullmatch(pat, part):
            run(p, part, True, AMBER, True)
        else:
            run(p, part)


doc.add_heading(L('Part 2 · System Design — Speaker Script', '第二部分 · 系统设计 — 讲稿'), 0)
times, total = script.timings()
p = doc.add_paragraph()
run(p, L(f'Planned length {script.fmt(total)} (slides + 3 live demos). ', f'计划时长 {script.fmt(total)}（讲解 + 3 段现场演示）。'), True)
run(p, L('Amber text in brackets is an action, not spoken.', '橙色括号内是操作提示，不念出来。'), color=MID)

doc.add_heading(L('Overview', '时间总览'), 1)
rows = [(i + 1, k, times[k]) for i, k in enumerate(script.KEYS)]
t = doc.add_table(rows=1, cols=4)
t.style = 'Light Grid Accent 1'
for c, h in zip(t.rows[0].cells, [L('Slide', '页'), L('Content', '内容'), L('Time', '时间'), L('Seconds', '秒')]):
    c.text = ''; run(c.paragraphs[0], h, True)
for n, k, rng in rows:
    cells = t.add_row().cells
    vals = [f'{n:02d}', TITLES[k], f'{script.fmt(rng[0])}–{script.fmt(rng[1])}' if rng else L('backup', '备用'),
            str(rng[1] - rng[0]) if rng else '—']
    for c, v in zip(cells, vals):
        c.text = ''; run(c.paragraphs[0], v)

doc.add_heading(L('Before you start', '演示前准备'), 1)
for item in [L('Workbench open, windowed, next to the slides; Alt-Tab tested.', '工作台已打开，窗口化，和 PPT 能用 Alt-Tab 来回切。'),
             L('Demo 1: install Moments Assistant from the store beforehand (it has its own UI).', '演示 1：提前在商店装好 Moments Assistant 朋友圈助手（带自定义界面）。'),
             L('Demo 2: Port Process and Glance installed; Glance port free.', '演示 2：已安装端口进程插件和 Glance，Glance 端口未被占用。'),
             L('Demo 3: make sure oneko.js (mouse-chasing cat) is NOT installed; it ships in the repo, so no network needed.', '演示 3：确认 oneko.js 追鼠标的小猫还没装（装过就先卸载）；它随仓库内置，不需要联网。'),
             L('If a demo fails: say "the screenshot is on the slide" and move on.', '演示失败时：说"效果见图"直接继续，不要卡住。')]:
    p = doc.add_paragraph(style='List Bullet'); run(p, item)

doc.add_heading(L('Script', '逐页讲稿'), 1)
for i, (key, sec_, zh, en) in enumerate(script.SLIDES):
    rng = times[key]
    h = doc.add_heading(level=2)
    run(h, f'{i + 1:02d}  {TITLES[key]}')
    p = doc.add_paragraph()
    run(p, (f'{script.fmt(rng[0])}–{script.fmt(rng[1])}  ·  {rng[1] - rng[0]}' + L(' s', ' 秒')) if rng
        else L('Backup — only if asked', '备用页 — 被追问时再用'), True, MID, size=10)
    for para in (zh if ZH else en).split('\n'):
        if para.strip():
            p = doc.add_paragraph(); p.paragraph_format.space_after = Pt(6)
            body(p, para.strip())
doc.save(OUT)
print('saved', OUT)
