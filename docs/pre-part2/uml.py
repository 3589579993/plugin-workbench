# -*- coding: utf-8 -*-
"""Tiny UML drawing helpers that emit SVG (Lethbridge-style notation).

Notation used (matches the course slides, 3.UML):
  class box: name / attributes / operations, +public -private, {abstract} = italic name
  generalization: hollow triangle at the superclass, tree style with discriminator label
  composition: filled diamond at the whole; aggregation: hollow diamond
  association: plain line, multiplicity at both ends, optional name with reading arrow
  dependency: dashed line + open arrow; realization: dashed line + hollow triangle
  note: dog-eared box attached by a dashed line
"""
import math
from xml.sax.saxutils import escape

FONT = "'PingFang SC','Hiragino Sans GB','Microsoft YaHei','Helvetica Neue',Arial,sans-serif"
MONO = "'SF Mono',Menlo,Consolas,'PingFang SC',monospace"
HEAD = '#DCE9F7'
LINE = '#1F2D3D'
GRAY = '#5B6B7B'
NOTE = '#FFF8D6'


LANG = ['zh']
BARE = [False]   # deck variant: no figure title / subtitle
TR = {}
SEEN = []


def _t(s):
    if any(ord(c) >= 0x2E80 for c in s):
        if s not in SEEN:
            SEEN.append(s)
        if LANG[0] == 'en':
            return TR.get(s, s)
    return s


def tw(s, size):
    """Approximate rendered width of text in px."""
    s = _t(s)
    w = 0.0
    for ch in s:
        o = ord(ch)
        if o >= 0x2E80 or ch in '「」《》（），。：；、？！“”‘’〈〉…—':
            w += size * 1.0
        elif ch in 'il.,:;|!\'`()[]{} ':
            w += size * 0.32
        elif ch in 'mwMW@%':
            w += size * 0.85
        elif ch.isupper():
            w += size * 0.66
        else:
            w += size * 0.56
    return w


class Diagram:
    def __init__(self, w, h, title=None, subtitle=None):
        self.w, self.h = w, h
        self.out = []
        self.boxes = {}
        if title and not BARE[0]:
            self.text(30, 40, title, 24, bold=True)
        if subtitle and not BARE[0]:
            self.text(30, 66, subtitle, 14, color=GRAY)

    # ── primitives ──
    def text(self, x, y, s, size=14, anchor='start', bold=False, italic=False, color=LINE,
             mono=False, underline=False):
        st = []
        if bold: st.append('font-weight:700')
        if italic: st.append('font-style:italic')
        if underline: st.append('text-decoration:underline')
        s = _t(s)
        self.out.append(
            f'<text x="{x:.1f}" y="{y:.1f}" font-family="{MONO if mono else FONT}" font-size="{size}" '
            f'text-anchor="{anchor}" fill="{color}" style="{";".join(st)}">{escape(s)}</text>')

    def rect(self, x, y, w, h, fill='#fff', stroke=LINE, sw=1.5, rx=0, dash=None):
        d = f' stroke-dasharray="{dash}"' if dash else ''
        self.out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" '
                        f'fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')

    def line(self, pts, dash=False, sw=1.5, color=LINE):
        d = ' stroke-dasharray="7 5"' if dash else ''
        p = ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts)
        self.out.append(f'<polyline points="{p}" fill="none" stroke="{color}" stroke-width="{sw}"{d}/>')

    def poly(self, pts, fill, color=LINE, sw=1.5):
        p = ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts)
        self.out.append(f'<polygon points="{p}" fill="{fill}" stroke="{color}" stroke-width="{sw}"/>')

    # ── class box ──
    def cls(self, key, x, y, name, attrs=None, ops=None, w=None, stereo=None, tag=None,
            abstract=False, size=14, collapsed=False):
        lh = size + 5
        head_h = 10 + (size - 1 if stereo else 0) + size + 6 + (size - 2 if tag else 0) + 4
        texts = [name] + (attrs or []) + (ops or [])
        if w is None:
            w = max([tw(t, size) for t in texts] + [tw(name, size + 1) + 10,
                     tw(tag or '', size - 3), tw(stereo or '', size - 1)]) + 26
        h = head_h
        att_h = 0 if collapsed else (8 + lh * len(attrs) if attrs else 12)
        op_h = 0 if collapsed or ops is None else (8 + lh * len(ops) if ops else 12)
        h += att_h + op_h
        self.rect(x, y, w, h)
        self.rect(x, y, w, head_h, fill=HEAD)
        cy = y + 8
        if stereo:
            cy += size - 1
            self.text(x + w / 2, cy, stereo, size - 1, 'middle', color=GRAY)
        cy += size + 4
        self.text(x + w / 2, cy, name, size + 1, 'middle', bold=True, italic=abstract)
        if tag:
            cy += size - 1
            self.text(x + w / 2, cy, tag, size - 3, 'middle', color=GRAY, mono=True)
        yy = y + head_h
        if not collapsed:
            for i, a in enumerate(attrs or []):
                self.text(x + 10, yy + 4 + lh * (i + 1) - 4, a, size)
            yy += att_h
            if ops is not None:
                self.line([(x, yy), (x + w, yy)])
                for i, o in enumerate(ops):
                    self.text(x + 10, yy + 4 + lh * (i + 1) - 4, o, size)
        self.boxes[key] = (x, y, w, h)
        return self.boxes[key]

    def enum(self, key, x, y, name, values, size=14, w=None):
        return self.cls(key, x, y, name, values, None, w=w, stereo='«enumeration»', size=size)

    # anchors
    def T(self, k, f=0.5):
        x, y, w, h = self.boxes[k]; return (x + w * f, y)

    def B(self, k, f=0.5):
        x, y, w, h = self.boxes[k]; return (x + w * f, y + h)

    def L(self, k, f=0.5):
        x, y, w, h = self.boxes[k]; return (x, y + h * f)

    def R(self, k, f=0.5):
        x, y, w, h = self.boxes[k]; return (x + w, y + h * f)

    # ── edges ──
    def _end(self, p, q, kind):
        """Draw marker at p for segment q->p. Returns trimmed endpoint for the line."""
        dx, dy = p[0] - q[0], p[1] - q[1]
        L = math.hypot(dx, dy) or 1
        ux, uy = dx / L, dy / L
        nx, ny = -uy, ux
        if kind == 'tri':
            b = (p[0] - ux * 16, p[1] - uy * 16)
            self.poly([p, (b[0] + nx * 9, b[1] + ny * 9), (b[0] - nx * 9, b[1] - ny * 9)], '#fff')
            return b
        if kind in ('dia', 'odia'):
            m = (p[0] - ux * 12, p[1] - uy * 12)
            b = (p[0] - ux * 24, p[1] - uy * 24)
            self.poly([p, (m[0] + nx * 8, m[1] + ny * 8), b, (m[0] - nx * 8, m[1] - ny * 8)],
                      LINE if kind == 'dia' else '#fff')
            return b
        if kind == 'arrow':
            a = (p[0] - ux * 13 + nx * 7, p[1] - uy * 13 + ny * 7)
            c = (p[0] - ux * 13 - nx * 7, p[1] - uy * 13 - ny * 7)
            self.line([a, p, c])
            return p
        if kind == 'filled':
            b = (p[0] - ux * 12, p[1] - uy * 12)
            self.poly([p, (b[0] + nx * 6, b[1] + ny * 6), (b[0] - nx * 6, b[1] - ny * 6)], LINE)
            return b
        return p

    def edge(self, pts, start=None, end=None, dash=False, color=LINE):
        pts = [tuple(p) for p in pts]
        if start:
            pts[0] = self._end(pts[0], pts[1], start)
        if end:
            pts[-1] = self._end(pts[-1], pts[-2], end)
        self.line(pts, dash=dash, color=color)

    def assoc(self, pts, m1=None, m2=None, name=None, name_at=None, start=None, end=None,
              m1_off=(8, -8), m2_off=(8, -8), size=14):
        self.edge(pts, start, end)
        if m1:
            self.text(pts[0][0] + m1_off[0], pts[0][1] + m1_off[1], m1, size)
        if m2:
            self.text(pts[-1][0] + m2_off[0], pts[-1][1] + m2_off[1], m2, size)
        if name and name_at:
            self.text(name_at[0], name_at[1], name, size, 'middle', italic=True)

    def dep(self, pts, label=None, at=None, size=13, anchor='middle'):
        self.edge(pts, end='arrow', dash=True)
        if label and at:
            self.text(at[0], at[1], label, size, anchor, color=GRAY)

    def realize(self, pts, label=None, at=None):
        self.edge(pts, end='tri', dash=True)
        if label and at:
            self.text(at[0], at[1], label, 13, 'middle', color=GRAY)

    def gen(self, sup, subs, bus_y, label=None, sup_f=0.5, size=14):
        tip = self.B(sup, sup_f)
        base_y = tip[1] + 16
        self.poly([tip, (tip[0] - 9, base_y), (tip[0] + 9, base_y)], '#fff')
        self.line([(tip[0], base_y), (tip[0], bus_y)])
        xs = [self.T(s)[0] for s in subs]
        self.line([(min(xs + [tip[0]]), bus_y), (max(xs + [tip[0]]), bus_y)])
        for s in subs:
            t = self.T(s)
            self.line([(t[0], bus_y), t])
        if label:
            self.text(tip[0] + 14, tip[1] + 15, label, size - 1, italic=True, color=GRAY)

    def note(self, x, y, lines, w=None, size=13, attach=None):
        lh = size + 6
        if w is None:
            w = max(tw(l, size) for l in lines) + 28
        h = 12 + lh * len(lines)
        f = 12
        self.poly([(x, y), (x + w - f, y), (x + w, y + f), (x + w, y + h), (x, y + h)], NOTE, sw=1.2)
        self.line([(x + w - f, y), (x + w - f, y + f), (x + w, y + f)], sw=1.2)
        for i, l in enumerate(lines):
            self.text(x + 10, y + 6 + lh * (i + 1) - 5, l, size)
        if attach:
            self.line(attach, dash=True, sw=1.2, color=GRAY)
        return (x, y, w, h)

    def band(self, x, y, w, h, label, fill):
        self.rect(x, y, w, h, fill=fill, stroke='#B8C4D0', sw=1.2, rx=10, dash='6 4')
        self.text(x + 14, y + 24, label, 15, bold=True, color='#3D5A80')

    def svg(self):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.w}" height="{self.h}" '
                f'viewBox="0 0 {self.w} {self.h}">'
                f'<rect width="100%" height="100%" fill="#ffffff"/>' + ''.join(self.out) + '</svg>')

    def save(self, path):
        path = path.replace('.svg', '-' + LANG[0] + ('-bare' if BARE[0] else '') + '.svg')
        with open(path, 'w', encoding='utf-8') as f:
            f.write(self.svg())
