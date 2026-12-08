#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
雪艺软件课件 HTML 生成器 (md -> fixed-style html)
=====================================================
职责：
  读取一份 Markdown 课件整理稿，套用《雪艺软件办公文档视觉设计规范 (V1.2)》
  的固定样式，输出配套的 HTML（含可跳转目录 + 页码角标标题）。

不做什么：
  - 不调用任何 LLM / AI（理解和翻译 md 由人工完成）
  - 不处理 PDF（PDF -> md 是另一件事，由 AI 助手负责；本脚本只消费已经写好的 md）

用法：
  python generator.py <md路径> [html输出路径]
  例：
    python generator.py "计算机网络实验/1.网络设备与命令/md&html/网络设备与命令.md"
    python generator.py input.md output.html

若不给输出路径，则在与 md 同目录、同文件名下生成 .html。
"""

import re
import sys
from pathlib import Path

# 禁止生成 __pycache__/.pyc 缓存文件，保持目录干净
sys.dont_write_bytecode = True

# ─────────────────────────────────────────────────────────────
# 1. 中西文混排：中文字符与英文字母/数字之间保留半角空格（跳过代码块）
#    《规范 2.3》：中文字符与英文字母、数字之间必须保留一个半角空格
# ─────────────────────────────────────────────────────────────
def add_cjk_space(text: str) -> str:
    lines = text.split("\n")
    out, in_code = [], False
    for line in lines:
        if line.strip().startswith("```"):
            in_code = not in_code
            out.append(line)
            continue
        if in_code:
            out.append(line)
            continue
        line = re.sub(r"(?<=[\u4e00-\u9fff])(?=[A-Za-z0-9])", " ", line)
        line = re.sub(r"(?<=[A-Za-z0-9])(?=[\u4e00-\u9fff])", " ", line)
        out.append(line)
    return "\n".join(out)


# ─────────────────────────────────────────────────────────────
# 2. 生成唯一锚点（不依赖 markdown 的 toc 扩展——它对中文会产出重复/纯数字 id）
# ─────────────────────────────────────────────────────────────
# ─────────────────────────────────────────────────────────────
# 1.5 行内「补充说明」标记：md 里写 {{…}} → 渲染为蓝色 <span class="ins">…</span>
#     （用户约定：凡是我被要求「直接加进原文」的括号说明，统一蓝色字体）
# ─────────────────────────────────────────────────────────────
INS_RE = re.compile(r"\{\{\s*([\s\S]+?)\s*\}\}")
HLR_RE = re.compile(r"\[\[\s*([\s\S]+?)\s*\]\]")
INS_SENTINEL = "@@ins%d@@"
HLR_SENTINEL = "@@hlr%d@@"


def extract_ins(src: str):
    """把 {{…}}（蓝色补充说明）与 [[…]]（原文红字）抽出来换成占位符，
    避免 attr_list 扩展把花括号当成属性列表解析。跳过 ``` 围栏代码块与含花括号的行内代码。"""
    store, store_r = [], []
    out, in_code = [], False
    for line in src.splitlines():
        if line.strip().startswith("```"):
            in_code = not in_code
            out.append(line)
            continue
        if in_code:
            out.append(line)
            continue

        hidden = []

        def _hide(m):
            # 只藏"内容里带花括号"的行内代码（否则 attr_list 会吃掉花括号）；
            # 注意：不能写成 `[^`]*\{[^`]*` —— 那会从一个行内代码跨过 {{ 一直匹配到下一个反引号，
            # 把整段 {{…}} 连带藏起来，导致蓝色标记不被抽取（UNIX 二 p42 踩过）。
            if "{" in m.group(0):
                hidden.append(m.group(0))
                return "\x01c%d\x01" % (len(hidden) - 1)
            return m.group(0)

        line = re.sub(r"`[^`\n]+`", _hide, line)

        def _restore(s):
            return re.sub(r"\x01c(\d+)\x01", lambda m: hidden[int(m.group(1))], s)

        def _repl(m):
            store.append(_restore(m.group(1)).strip())
            return INS_SENTINEL % (len(store) - 1)

        def _repl_r(m):
            store_r.append(_restore(m.group(1)).strip())
            return HLR_SENTINEL % (len(store_r) - 1)

        line = INS_RE.sub(_repl, line)
        line = HLR_RE.sub(_repl_r, line)
        line = _restore(line)
        out.append(line)
    return "\n".join(out), (store, store_r)


def restore_ins_html(html: str, store) -> str:
    """把占位符还原成带颜色的 span：
       {{…}} → 紫 .ins（我补的说明）、{{b|…}} → 蓝 .blu、{{y|…}} → 黄底 .yel、
       [[…]] → 红 .hlr。括号内可写 **加粗**、`代码` 等行内 markdown。"""
    store_b, store_r = store

    def _mk(cls, inner):
        inner_html = md_to_html_part(inner).strip()
        if inner_html.startswith("<p>") and inner_html.endswith("</p>"):
            inner_html = inner_html[3:-4]
        return '<span class="%s">%s</span>' % (cls, inner_html)

    def _mk_b(inner):
        m = re.match(r"^\s*([bwy])\s*\|\s*(.*)$", inner, re.S)
        if m:
            cls = {"b": "blu", "w": "yel", "y": "yel"}[m.group(1)]
            return _mk(cls, m.group(2))
        return _mk("ins", inner)

    html = re.sub(r"@@ins(\d+)@@", lambda m: _mk_b(store_b[int(m.group(1))]), html)
    html = re.sub(r"@@hlr(\d+)@@", lambda m: _mk("hlr", store_r[int(m.group(1))]), html)
    return html


def mask_fenced_blocks(src: str) -> str:
    """把围栏代码块（``` / ~~~）的内容替换成空行。

    原因（2026-10-06 修）：代码注释常写成 `# 说明`（井号 + 空格、顶格），
    若直接按行匹配 `^#{1,3}\\s+`，这些注释会被当成 markdown 标题——
    于是侧边目录多出假条目，而且正文标题 id 与侧栏 href 会整体错位（悬空链接）。
    """
    out, infence, fence = [], False, ""
    for line in src.splitlines():
        s = line.lstrip()
        if not infence and (s.startswith("```") or s.startswith("~~~")):
            infence = True
            fence = s[:3]
            out.append("")
            continue
        if infence:
            if s.startswith(fence):
                infence = False
            out.append("")
            continue
        out.append(line)
    return "\n".join(out)


def extract_headings(src: str):
    titles = []
    for line in mask_fenced_blocks(src).splitlines():
        m = re.match(r"^(#{1,3})\s+(.*)$", line)
        if m:
            text = m.group(2).strip()
            # 标题里的 {{…}} / [[…]] 是颜色标记，侧边目录只取里面的文字
            text = INS_RE.sub(lambda x: x.group(1).strip(), text)
            text = HLR_RE.sub(lambda x: x.group(1).strip(), text)
            text = text.replace('`', '')      # 标题里的行内代码标记不进目录
            titles.append({"level": len(m.group(1)), "text": text})
    used = set()
    for t in titles:
        # 保留中文、字母、数字；其余（空格、括号、标点）换成 '-'
        # 注意：不能用 \w，因为 Python re 的 \w 默认不含中文
        s = re.sub(r"[^A-Za-z0-9\u4e00-\u9fff]+", "-", t["text"]).strip("-")
        if not s:
            s = "sec"
        base_s, n = s, 1
        while s in used:
            n += 1
            s = f"{base_s}-{n}"
        used.add(s)
        t["id"] = s
    return titles


# ─────────────────────────────────────────────────────────────
# 3. 固定样式（雪艺软件视觉设计规范 V1.2 的完整落地）
# ─────────────────────────────────────────────────────────────
CSS = """
  * { box-sizing:border-box; margin:0; padding:0; }
  :root {
    --primary:#0052CC; --text:#172B4D; --muted:#6B778C;
    --accent:#00875A; --line:#E1E4E8; --line-strong:#C9CDD4; --table-hd:#F4F5F7; --warn:#B45309;
  }
  body { font-family:PingFang SC, Microsoft YaHei, "Helvetica Neue", Arial, sans-serif;
    color:var(--text); background:#EAECEF; line-height:1.6; -webkit-font-smoothing:antialiased; }
  .layout { display:flex; max-width:1440px; margin:0 auto; background:#fff; }
  nav { width:272px; flex:0 0 272px; background:#fff; border-right:1px solid var(--line);
    padding:28px 14px; position:sticky; top:0; height:100vh; overflow-y:auto;
    scrollbar-gutter:stable; overscroll-behavior:contain; }
  nav h2 { font-size:14px; font-weight:700; color:var(--primary); margin:6px 8px 16px; letter-spacing:.5px; }
  nav ul { list-style:none; }
  nav a { display:block; color:var(--text); text-decoration:none; font-size:13px; line-height:1.5;
    padding:6px 10px; border-radius:6px; margin:1px 0;
    transition: background-color .18s ease, color .18s ease; }
  nav a.toc-lv1 { font-weight:700; color:var(--primary); margin-top:8px; }
  nav a.toc-lv2 { padding-left:22px; }
  nav a.toc-lv3 { padding-left:34px; font-size:12px; color:#44546A; }
  nav a:hover { background:#E9F0FF; color:var(--primary); }
  nav a.active { background:var(--primary); color:#fff; }

  main { flex:1; padding:44px 56px 72px; min-width:0; }
  .content { max-width:880px; margin:0 auto; }
  .content h1 { font-size:28px; font-weight:700; line-height:1.4; color:var(--text);
    margin-bottom:24px; padding-bottom:16px; border-bottom:2px solid var(--primary); scroll-margin-top:20px; }
  .content h2 { font-size:22px; font-weight:600; line-height:1.4; color:var(--primary);
    margin:24px 0 16px; padding-bottom:8px; border-bottom:1px solid var(--line); scroll-margin-top:20px; }
  .content h3 { font-size:18px; font-weight:600; line-height:1.5; color:var(--text);
    margin:16px 0 10px; padding-left:12px; border-left:3px solid var(--primary); scroll-margin-top:20px; }
  .content p { font-size:15px; line-height:1.8; margin:8px 0; text-align:justify; }
  .content ul, .content ol { margin:8px 0; padding-left:24px; }
  .content li { font-size:15px; line-height:1.8; margin-bottom:4px; }
  .content li::marker { color:var(--primary); }
  .content strong { font-weight:700; }
  /* 颜色口径：翻译正文一律黑色，不再根据原文上色。
     **页内笔记 {{…}}（.ins）自 2026-09-30 起用蓝色**（用户明确「以后页内笔记都是蓝色」）；
     {{b|…}} / {{y|…}} / [[…]] 维持中性（继承正文颜色、无底色）。 */
  .content .ins, .content .ins strong, .content .ins code { color:var(--primary); }
  .content .blu, .content .blu strong, .content .blu code,
  .content .hlr, .content .hlr strong, .content .hlr code { color:inherit; }
  .content .ins code, .content .blu code, .content .hlr code { background:#F2F3F5; }
  .content .yel { background:transparent; }
  .content blockquote { border-left:3px solid var(--primary); background:#F4F6FA; padding:10px 16px;
    margin:12px 0; color:var(--muted); font-size:14px; line-height:1.6; border-radius:0 6px 6px 0; }
  .content blockquote p { color:var(--muted); font-size:14px; }
  /* 行内代码：DSH 风格圆角小标签（灰底、正文色、等宽、紧凑） */
  .content :not(pre) > code { background:#F2F3F5; color:inherit; padding:0 5px; border-radius:6px;
    font-family:"SF Mono", Consolas, monospace; font-size:.875em; }
  .content pre { background:#F7F8FA; border:1px solid var(--line); padding:14px 16px; border-radius:6px; overflow-x:auto; margin:12px 0; }
  .content pre code { background:none; color:var(--text); padding:0; }
  /* 表格：DSH「方式1（tableFill）」外观——撑满宽度、表头无底色、细横线、行更舒展、首列贴齐正文 */
  .content table { border-collapse:collapse; width:100%; max-width:none; margin:8px 0 20px; font-size:14px; }
  .content th { text-align:start; padding:10px 16px; background:none; color:var(--text); font-weight:700;
    border-bottom:1px solid var(--line-strong); border-top:none; }
  .content td { padding:10px 16px; border-bottom:1px solid var(--line); color:var(--text); }
  .content th:first-child, .content td:first-child { padding-left:0; }
  .content td:last-child { padding-right:0; }
  .content table code { font-size:13px; }
  .content td, .content th { border-left:none; border-right:none; }
  .content img { max-width:100%; height:auto; border:1px solid var(--line); border-radius:4px; margin:12px 0; display:block; }
  /* 原图显示开关：html.hide-pages 时隐藏每页原课件图（右下角按钮 / 快捷键 I 切换） */
  html.hide-pages .content img { display:none; }
  html.hide-pages .content p:has(> img) { margin:0; padding:0; }
  #toggle-imgs { position:fixed; right:20px; bottom:20px; z-index:999;
    padding:10px 16px; border:1px solid var(--line-strong); border-radius:999px;
    background:var(--primary); color:#fff; font:600 13px/1 PingFang SC, Microsoft YaHei, sans-serif;
    cursor:pointer; box-shadow:0 3px 12px rgba(9,30,66,.25); opacity:.92;
    transition:opacity .18s ease, transform .18s ease; }
  #toggle-imgs:hover { opacity:1; transform:translateY(-1px); }
  #toggle-imgs:active { transform:translateY(0); }
  html.hide-pages #toggle-imgs { background:#6B778C; }
  /* 并排图：水平排列、等宽、填满整行（对齐 PDF 左右并排布局）。
     contain + center：保持各图原始比例完整显示、垂直居中，不裁剪不变形。 */
  .content .img-row { display:flex; gap:16px; align-items:center; margin:12px 0; flex-wrap:wrap; }
  .content .img-row img { flex:1 1 0; min-width:0; width:100%; margin:0; height:auto; object-fit:contain; }
  /* 笔记块：可点击展开/收起，视觉上区别于正文（记在正文下方）。 */
  .content details.note { background:#FFFDF5; border:1px solid #E6D9A8; border-left:4px solid #B45309;
    border-radius:8px; padding:0 16px; margin:16px 0; }
  /* 侧栏目录分组（:::group）：目录里按内容折成折叠组，正文不受影响。 */
  nav details.toc-group { margin:6px 0 2px; }
  nav details.toc-group > summary { cursor:pointer; list-style:none; user-select:none;
    font-weight:700; color:#123A6B; padding:6px 4px 6px 2px; border-radius:6px; font-size:13px; }
  nav details.toc-group > summary::-webkit-details-marker { display:none; }
  nav details.toc-group > summary::before { content:"▸ "; color:var(--primary); }
  nav details.toc-group[open] > summary::before { content:"▾ "; }
  nav details.toc-group > summary:hover { background:#EAF1FF; }
  nav details.toc-group.group-active > summary { background:var(--primary); color:#fff; }
  nav details.toc-group.group-active > summary::before { color:#fff; }
  nav details.toc-group.group-open > summary { color:var(--primary); }
  nav details.toc-group ul { border-left:2px solid #E3EAF6; margin-left:6px; padding-left:6px; }
  nav details.toc-group.group-active > summary { background:var(--primary); color:#fff; }
  nav details.toc-group.group-active > summary::before { color:#fff; }
  nav details.toc-group ul { margin:0; padding-left:0; list-style:none; }
  nav ul li.toc-group-item { list-style:none; }
  .content details.note summary { cursor:pointer; padding:12px 2px; list-style:none; user-select:none; }
  .content details.note summary::-webkit-details-marker { display:none; }
  .content details.note summary::before { content:"▸ "; color:var(--warn); }
  .content details.note[open] summary::before { content:"▾ "; }
  .content details.note .note-tag { display:inline-block; background:#B45309; color:#fff; font-size:11px;
    font-weight:700; padding:1px 8px; border-radius:10px; margin-right:8px; }
  .content details.note .note-title { font-weight:700; color:#7A3E00; font-size:14px; }
  .content details.note .note-body { border-top:1px dashed #E6D9A8; padding:10px 2px 14px; }
  .content details.note .note-body p { color:var(--text); font-size:14px; }
  .content details.note .note-body ul, .content details.note .note-body ol { margin:6px 0 6px 22px; }
  .content details.note .note-body li { font-size:14px; }
  /* 两列布局：左列正文、右列笔记 */
  .content .two-col { display:flex; gap:24px; align-items:flex-start; margin:16px 0; }
  .content .two-col .col-main { flex:1 1 auto; min-width:0; }
  .content .two-col .col-note { flex:0 0 280px; min-width:0; }
  .content .two-col .col-note details.note { width:100%; margin:0; }
  @media (max-width:900px) { .content .two-col { flex-direction:column; } .content .two-col .col-note { flex:none; width:100%; } }
  .content hr { border:none; border-top:1px solid var(--line); margin:28px 0; }
  @media (max-width:900px) { nav { display:none; } main { padding:28px 20px 64px; } }
"""


def preprocess_img_row(src: str) -> str:
    """把 <div class=\"img-row\"> 内的 markdown 图片语法手动转为 <img>，
    避免 markdown 对 HTML 块内语法不解析的问题（用于左右并排放图）。"""
    def repl(m):
        inner = m.group(1)
        # 把块内的 ![alt](src) 逐条替换为 <img>
        def img_repl(im):
            alt, path = im.group(1), im.group(2)
            return f'<img src="{path}" alt="{alt}">'
        inner = re.sub(r"!\[([^\]]*)\]\(([^)]+)\)", img_repl, inner)
        return f'<div class="img-row">{inner}</div>'
    # 匹配 <div class="img-row"> ... </div>（. 不跨行，用 [\s\S]*?）
    return re.sub(r'<div class="img-row">([\s\S]*?)</div>', repl, src)


def md_to_html_part(inner: str) -> str:
    """把一小段 markdown 转成 html（供预处理内部的块用）。"""
    import markdown as _md
    return _md.markdown(inner, extensions=["tables", "fenced_code", "sane_lists", "attr_list", "md_in_html"])


# 侧栏目录的分组信息（由 preprocess_groups 填充，build_toc_html 使用）
GROUPS = []


def preprocess_notes(src: str) -> str:
    """把 :::note 标题 ... ::: 笔记块转为可点击展开的 <details class=\"note\">。
    也支持两列容器 :::cols ... :::col ... :::（左列正文、右列笔记）。
    md 写法：
      :::note 笔记标题
      笔记内容（支持 markdown）
      :::
    或：
      :::cols
      左列正文（markdown）
      :::col
      :::note 笔记标题 ... :::（右列笔记）
      :::
    渲染为 <details>（默认收起，点击展开），视觉上标注为笔记。"""

    # 先处理独立笔记块（不在 cols 里）
    def note_repl(m):
        title = (m.group(1) or "笔记").strip()
        inner = m.group(2).strip()
        return (f'<details class="note"><summary><span class="note-tag">📝 笔记</span> '
                f'<span class="note-title">{title}</span></summary>'
                f'<div class="note-body">{md_to_html_part(inner)}</div></details>')

    src = re.sub(r':::note\s*(.*?)\n([\s\S]*?)\n:::', note_repl, src)

    # 处理两列容器 :::cols ... :::col 右列(笔记) :::
    def cols_repl(m):
        inner = m.group(1)
        # 按 :::col 拆成左右（最多一次分隔；若无分隔则左=全部内容，右=空）
        parts = inner.split('\n:::col\n')
        left = parts[0].strip()
        right = parts[1].strip() if len(parts) > 1 else ''
        left_html = md_to_html_part(left)
        right_html = md_to_html_part(right) if right else ''
        return (f'<div class="two-col"><div class="col-main">{left_html}</div>'
                f'<div class="col-note">{right_html}</div></div>')

    src = re.sub(r':::cols\n([\s\S]*?)\n:::', cols_repl, src)
    return src


def preprocess_groups(src: str) -> str:
    """把 :::group 组标题 ... ::: 标记**只用于侧栏目录分组**，正文保持原样不折叠。

    md 写法：
      :::group 第 5–10 页 · 操作系统是什么
      （若干页块，原样保留）
      :::

    处理方式：标记行本身被删除（正文不变），同时把「组标题 + 组内标题在目录里的区间」
    记到模块级 GROUPS 里，供 build_toc_html() 拼目录时使用。
    """
    GROUPS.clear()

    def count_headings(text: str) -> int:
        return len(re.findall(r"(?m)^#{1,3}\s+", text))

    out, cursor_src = [], 0
    for m in re.finditer(r"(?m)^:::group[ \t]+(.+?)[ \t]*\n([\s\S]*?)\n:::[ \t]*$\n?", src):
        before = src[cursor_src:m.start()]
        inner = m.group(2)
        start = count_headings(src[:m.start()])
        n = count_headings(inner)
        GROUPS.append({"title": m.group(1).strip(), "start": start, "count": n})
        out.append(before)
        out.append(inner + "\n")      # 正文原样保留，只去掉 :::group / :::
        cursor_src = m.end()
    out.append(src[cursor_src:])
    return "".join(out)


def build_toc_html(titles):
    """生成侧栏目录；遇到 GROUPS 里的组时，把组内条目包进可折叠的 <details class="toc-group">。"""
    groups = {g["start"]: g for g in GROUPS if g["count"] > 0}
    parts, i, n = [], 0, len(titles)
    while i < n:
        g = groups.get(i)
        if g:
            inner = "".join(
                f'<li><a href="#{t["id"]}" class="toc-lv{t["level"]}">{t["text"]}</a></li>'
                for t in titles[i:i + g["count"]]
            )
            parts.append(
                f'<li class="toc-group-item"><details class="toc-group">'
                f'<summary>{g["title"]}</summary><ul>{inner}</ul></details></li>'
            )
            i += g["count"]
            continue
        t = titles[i]
        parts.append(f'<li><a href="#{t["id"]}" class="toc-lv{t["level"]}">{t["text"]}</a></li>')
        i += 1
    return "".join(parts)


def build_html(src: str, title: str) -> str:
    src = add_cjk_space(src)
    src = preprocess_img_row(src)
    src = preprocess_notes(src)
    src = preprocess_groups(src)            # 页组折叠（:::group … :::）；放在 note 之后
    titles = extract_headings(src)          # 先取标题（此时 {{…}} 还是原始写法）
    src, ins_store = extract_ins(src)       # 再抽出行内补充说明占位

    import markdown

    # --- 预处理 mermaid 代码块：转成占位，避免被 fenced_code 当成普通代码，稍后还原为 <div class="mermaid"> ---
    mermaid_blocks = []
    def grab_mermaid(m):
        code = m.group(1)
        mermaid_blocks.append(code)
        return f'\nMMMERMAID_{len(mermaid_blocks)-1}MMMERMAID\n'
    src = re.sub(r'```mermaid\n([\s\S]*?)\n```', grab_mermaid, src)

    md = markdown.Markdown(extensions=["tables", "fenced_code", "sane_lists", "attr_list", "md_in_html"])
    body = md.convert(src)
    body = restore_ins_html(body, ins_store)

    # 还原 mermaid 块
    def restore_mermaid(m):
        idx = int(m.group(1))
        code = mermaid_blocks[idx]
        # 仅转义 & 和 <（> 在 div 文本中无需转义，避免破坏 mermaid 的 --> 箭头）
        code_esc = code.replace('&', '&amp;').replace('<', '&lt;')
        return f'<div class="mermaid">{code_esc}</div>'
    body = re.sub(r'MMMERMAID_(\d+)MMMERMAID', restore_mermaid, body)

    # 给 <h1/h2/h3> 依次注入唯一 id
    i = 0
    def replace_h(m):
        nonlocal i
        tag = m.group(0)
        if i < len(titles):
            t = titles[i]
            i += 1
            return tag[:-1] + f' id="{t["id"]}">'
        return tag
    body = re.sub(r"<h[123][^>]*>", replace_h, body)

    toc_html = build_toc_html(titles)

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<style>{CSS}</style>
<script>try{{if(localStorage.getItem('dsh-hide-page-images')==='1')document.documentElement.classList.add('hide-pages');}}catch(e){{}}</script>
</head>
<body>
<div class="layout">
  <nav><h2>📚 目录</h2><ul>{toc_html}</ul></nav>
  <main><article class="content">{body}</article></main>
</div>
<script>
  // --- 收集所有带 id 的标题 + 对应的目录链接 ---
  const heads = Array.from(document.querySelectorAll('h1[id],h2[id],h3[id]'));
  const navLinks = Array.from(document.querySelectorAll('nav a'));
  const map = new Map();
  heads.forEach(h => {{
    const link = navLinks.find(a => a.getAttribute('href') === '#' + h.id);
    if (link) map.set(h, link);
  }});

  function setActive(link) {{
    navLinks.forEach(x => x.classList.remove('active'));
    document.querySelectorAll('nav details.toc-group').forEach(d => d.classList.remove('group-active', 'group-open'));
    // 组收起 → 点亮组标题（组内条目看不见）；组展开 → 正常点亮当前子条目
    let navTarget = link;
    if (link) {{
      const grp = link.closest('details.toc-group');
      if (grp && !grp.open) {{
        grp.classList.add('group-active');
        navTarget = grp.querySelector('summary') || link;
      }} else {{
        link.classList.add('active');
        if (grp) grp.classList.add('group-open');
      }}
    }}
    // 让当前高亮项始终在左侧导航可见区域内（组开合期间不滚，避免侧栏乱跳）
    if (navTarget && !suppressNavScroll) {{
      const n = document.querySelector('nav');
      const linkTop = navTarget.offsetTop;
      if (linkTop < n.scrollTop || linkTop > n.scrollTop + n.clientHeight) {{
        n.scrollTo({{ top: linkTop - n.clientHeight / 2, behavior:'smooth' }});
      }}
    }}
  }}

  // 点击跳转后“钉住”目标标题，避免平滑滚动途中/结束后高亮被中途章节抢走
  let pinnedId = null;
  let lastApplied = null;   // 上次的高亮目标（组标题或子条目）
  let suppressNavScroll = false;   // 组开合期间禁止侧栏自动滚动

  function setActive(link) {{
    navLinks.forEach(x => x.classList.remove('active'));
    document.querySelectorAll('nav details.toc-group').forEach(d => d.classList.remove('group-active', 'group-open'));
    // 组收起 → 点亮组标题（组内条目看不见）；组展开 → 正常点亮当前子条目
    let navTarget = link;
    if (link) {{
      const grp = link.closest('details.toc-group');
      if (grp && !grp.open) {{
        grp.classList.add('group-active');
        navTarget = grp.querySelector('summary') || link;
      }} else {{
        link.classList.add('active');
        if (grp) grp.classList.add('group-open');
      }}
    }}
    // 让当前高亮项始终在左侧导航可见区域内（组开合期间不滚，避免侧栏乱跳）
    if (navTarget && !suppressNavScroll) {{
      const n = document.querySelector('nav');
      const linkTop = navTarget.offsetTop;
      if (linkTop < n.scrollTop || linkTop > n.scrollTop + n.clientHeight) {{
        n.scrollTo({{ top: linkTop - n.clientHeight / 2, behavior:'smooth' }});
      }}
    }}
  }}

  // 折叠/展开组之后重新跑一次高亮（状态取决于组是否 open）
  document.querySelectorAll('nav details.toc-group').forEach(d => {{
    d.addEventListener('toggle', function () {{
      // 组开合会改变“高亮落在组标题还是子条目”，清掉记录后强制重算一次；
      // 期间禁止侧栏自动滚动，否则展开一组会把导航栏甩到别处
      suppressNavScroll = true;
      setTimeout(function () {{ suppressNavScroll = false; }}, 450);
      lastApplied = null;
      document.querySelectorAll('nav a.active').forEach(x => x.classList.remove('active'));
      document.querySelectorAll('nav details.toc-group').forEach(x => x.classList.remove('group-active', 'group-open'));
      try {{ if (typeof window.__dshSpy === 'function') window.__dshSpy(); }} catch (e) {{}}
    }});
  }});

  // --- 点击目录：平滑滚动到标题，并钉住该标题 ---
  navLinks.forEach(a => {{
    a.addEventListener('click', e => {{
      e.preventDefault();
      const id = a.getAttribute('href').slice(1);
      const el = document.getElementById(id);
      if (el) {{
        pinnedId = id;      // 钉住目标标题 *
        setActive(a);       // 立即高亮目标
        el.scrollIntoView({{ behavior:'smooth', block:'start' }});
      }}
    }});
  }});

  // --- 滚动监听：ScrollSpy 高亮当前章节 ---
  // 按"页块（该标题到下一标题之间）占视口可见高度最多"高亮，即当前主体页。
  function currentHeading() {{
    const vh = window.innerHeight || 800;
    let best = heads[0], bestVisible = -1;
    for (let i = 0; i < heads.length; i++) {{
      const h = heads[i];
      const top = h.getBoundingClientRect().top;
      // 该页块底部 = 下一个标题的 top（最后一个到页面底）
      const next = heads[i + 1];
      const bottom = next ? next.getBoundingClientRect().top : (top + 1e5);
      // 页块与视口 [0, vh] 的交集高度
      const visible = Math.max(0, Math.min(bottom, vh) - Math.max(top, 0));
      if (visible > bestVisible) {{ bestVisible = visible; best = h; }}
    }}
    return best;
  }}

  function spy() {{
    const current = currentHeading();
    // 若正钉住目标（来自点击跳转）：只有当正常跟随算法也“走到”目标标题
    // 时，才算跳转到位并解除钉住；期间无论方向如何都保持点击时的高亮。
    if (pinnedId) {{
      if (current.id === pinnedId) {{
        pinnedId = null; // 到位：解除钉住，交还给正常滚动跟随
      }} else {{
        return; // 未到位（向上/向下途中）：保持点击时的高亮，不做切换
      }}
    }}
    const link = map.get(current);
    if (!link) return;
    // 高亮目标：组收起时是“组标题”，组展开时是“子条目”——目标变了才重设
    const grpOf = link.closest('details.toc-group');
    const desired = (grpOf && !grpOf.open) ? grpOf : link;
    if (desired !== lastApplied) {{
      lastApplied = desired;
      setActive(link);
    }}
  }}

  // 节流：避免滚动事件过于频繁
  let ticking = false;
  window.addEventListener('scroll', () => {{
    if (!ticking) {{
      window.requestAnimationFrame(() => {{ spy(); ticking = false; }});
      ticking = true;
    }}
  }}, {{ passive:true }});
  window.addEventListener('resize', spy);

  // 用户主动滚动（滚轮 / 触摸 / 按键 / 按下鼠标）时立即解除"钉住"：
  // 否则点过目录后若没滚到目标、或中途布局变了，高亮会一直卡在点过的那个条目上，
  // 表现就是"滚动时左侧目录不跟着变了"。
  ['wheel', 'touchmove', 'keydown', 'mousedown'].forEach(ev => {{
    window.addEventListener(ev, () => {{ pinnedId = null; }}, {{ passive:true }});
  }});

  // 供"原图显示/隐藏"在布局变化后触发一次重新定位（侧栏高亮要跟着新布局走）
  window.__dshSpy = spy;

  spy(); // 初始即定位

</script>
<script src="mermaid.min.js"></script>
<script>
  // --- Mermaid 思维导图渲染（若页面含 mermaid） ---
  (function(){{
    if (typeof mermaid === 'undefined') return; // 未引入 mermaid.min.js 则跳过
    mermaid.initialize({{ startOnLoad: false, theme: 'neutral' }});
    const nodes = document.querySelectorAll('.mermaid');
    if (nodes.length) mermaid.run({{ nodes }}).catch(e => console.warn('mermaid render fail', e));
  }})();
</script>
<button id="toggle-imgs" type="button" title="显示/隐藏每页原图（快捷键 I）· v2">🖼️ 隐藏原图</button>
<script>
  // --- 每页原图 显示/隐藏（状态存 localStorage，快捷键 I）· v2 ---
  (function(){{
    const KEY = 'dsh-hide-page-images';
    const HEADS = '.content h1, .content h2, .content h3';
    const btn = document.getElementById('toggle-imgs');
    try {{ document.documentElement.dataset.imgToggle = 'v2'; }} catch (e) {{}}
    function isHidden() {{ return document.documentElement.classList.contains('hide-pages'); }}
    function apply(hide) {{
      document.documentElement.classList.toggle('hide-pages', hide);
      if (btn) btn.textContent = hide ? '🖼️ 显示原图' : '🖼️ 隐藏原图';
      try {{ localStorage.setItem(KEY, hide ? '1' : '0'); }} catch (e) {{}}
    }}
    // 锚点 = 视口里"第一个至少露出一点点的正文块"，并跳过纯图片块
    // 纯图片块（<p><img></p>）在切换前后位置不变，拿它当锚点会导致补偿量为 0、读者眼前的内容漂走
    const BLOCKS = 'h1, h2, h3, p, li, table, pre, blockquote';
    function imageOnly(el) {{
      if (!el.querySelector || !el.querySelector('img')) return false;
      return (el.textContent || '').trim() === '';
    }}
    function mark() {{
      const content = document.querySelector('.content');
      if (!content || !content.querySelectorAll) return null;
      const blocks = Array.from(content.querySelectorAll(BLOCKS));
      let el = null;
      for (let i = 0; i < blocks.length; i++) {{
        const b = blocks[i];
        if (imageOnly(b)) continue;
        const r = b.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        if (r.bottom > 4) {{ el = b; break; }}     // 第一个"还没被完全滚过去"的正文块
      }}
      if (!el) el = blocks.length ? blocks[blocks.length - 1] : content;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return null;
      return {{ el: el, delta: r.top }};
    }}
    // 切换后把锚点挪回原来的屏幕位置：读到哪里就还停在哪里
    function restore(a) {{
      if (!a) return;
      const r = a.el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      window.scrollBy(0, r.top - a.delta);
    }}
    function toggle() {{
      const a = mark();
      apply(!isHidden());
      restore(a);                                  // 立刻校准（读位置会强制布局）
      refreshSpy();
      requestAnimationFrame(() => {{ restore(a); refreshSpy(); }});   // 布局落定后再校一次
    }}
    // 布局变了，让侧栏高亮按新布局重新定位（有 __dshSpy 就直接调，否则派发一次 scroll）
    function refreshSpy() {{
      try {{
        if (typeof window.__dshSpy === 'function') window.__dshSpy();
        else window.dispatchEvent(new Event('scroll'));
      }} catch (e) {{}}
    }}
    apply(isHidden());
    if (btn) btn.addEventListener('click', toggle);
    document.addEventListener('keydown', e => {{
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'i' && e.key !== 'I') return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      toggle();
    }});
  }})();

  // 页组折叠：打印前把所有 details.page-group 展开，避免打印时漏页
  (function () {{
    const groups = () => Array.from(document.querySelectorAll('details.page-group, nav details.toc-group'));
    const remember = [];
    window.addEventListener('beforeprint', function () {{
      remember.length = 0;
      groups().forEach(g => {{ if (!g.open) {{ remember.push(g); g.open = true; }} }});
    }});
    window.addEventListener('afterprint', function () {{
      remember.forEach(g => {{ g.open = false; }});
      remember.length = 0;
    }});
  }})();
</script>
</body>
</html>"""


def main() -> None:
    import sys
    try:  # 避免 Windows GBK 控制台印刷中文/特殊字符报错
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    if len(sys.argv) < 2:
        print("用法: python generator.py <md路径> [html输出路径]")
        sys.exit(1)
    md_path = Path(sys.argv[1])
    if not md_path.exists():
        print(f"找不到 md 文件: {md_path}")
        sys.exit(1)
    src = md_path.read_text(encoding="utf-8")

    # 标题：取 md 首个一级标题，否则用文件名（同样要跳过围栏代码块里的 `# 注释`）
    m = re.search(r"^#\s+(.+)$", mask_fenced_blocks(src), re.M)
    title = m.group(1).strip() if m else md_path.stem

    out_path = Path(sys.argv[2]) if len(sys.argv) > 2 else md_path.with_suffix(".html")
    html = build_html(src, title)
    # 可选的课件目录内样式；无此文件时保持原样，输出仍内嵌样式。
    local_css = md_path.parent / "阅读样式.css"
    if local_css.is_file():
        html = html.replace("</style>", "\n" + local_css.read_text(encoding="utf-8") + "</style>", 1)
    out_path.write_text(html, encoding="utf-8")
    print("[OK] 已生成:", out_path)
    print("     目录条目:", len(extract_headings(src)), "| 大小:", len(html), "字符")


if __name__ == "__main__":
    main()
