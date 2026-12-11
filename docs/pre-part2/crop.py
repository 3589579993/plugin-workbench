# -*- coding: utf-8 -*-
"""Slide versions of the figures: no title, white margins trimmed, tall sequence diagram split in two.
Run after render.sh.  Output: png/deck/<name>-<lang>.png"""
import os
from PIL import Image, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = os.path.join(HERE, 'png'), os.path.join(HERE, 'png', 'deck')
os.makedirs(OUT, exist_ok=True)


META = {}


def trim(im, pad=14, key=None, k=1.0, y0=0):
    bg = Image.new('RGB', im.size, 'white')
    diff = ImageChops.difference(im.convert('RGB'), bg).convert('L').point(lambda v: 255 if v > 12 else 0)
    l, t, r, b = diff.getbbox()
    l, t = max(l - pad, 0), max(t - pad, 0)
    if key:   # svg px → cropped png px:  (x*k - l, y*k - y0 - t)
        META[key] = {'k': k, 'l': l, 't': t + y0}
    return im.crop((l, t, min(r + pad, im.width), min(b + pad, im.height)))


def stack(*parts):
    w = max(p.width for p in parts)
    out = Image.new('RGB', (w, sum(p.height for p in parts)), 'white')
    y = 0
    for p in parts:
        out.paste(p, (0, y)); y += p.height
    return out


for f in sorted(os.listdir(SRC)):
    if not f.endswith('-bare.png'):
        continue
    name = f.replace('-bare.png', '')            # e.g. fig2-1-architecture-en
    im = Image.open(os.path.join(SRC, f)).convert('RGB')
    if 'fig2-4-seq-run' in name:
        k = im.width / 1640                     # svg px → png px
        Y = lambda v: int(v * k)
        head = im.crop((0, Y(88), im.width, Y(171)))
        head.paste(im.crop((Y(1441), Y(680), Y(1618), Y(721))), (Y(1441), Y(104 - 88)))   # child:ChildProcess box
        part1 = im.crop((0, Y(88), im.width, Y(826)))
        part2 = stack(head, im.crop((0, Y(824), im.width, Y(1418))))
        trim(part1).save(os.path.join(OUT, name.replace('seq-run', 'seq-run-a') + '.png'))
        trim(part2).save(os.path.join(OUT, name.replace('seq-run', 'seq-run-b') + '.png'))
    w0 = {'fig2-1': 1800, 'fig2-2a': 1600, 'fig2-2b': 1600, 'fig2-3a': 1800, 'fig2-3b': 1800, 'fig2-4': 1640,
          'fig2-5': 1560, 'fig2-6': 1320, 'fig2-7': 1500}[name.split('-', 2)[0] + '-' + name.split('-', 2)[1]]
    trim(im, key=name, k=im.width / w0).save(os.path.join(OUT, name + '.png'))
import json
json.dump(META, open(os.path.join(OUT, 'meta.json'), 'w'), indent=1)
print(len(META), 'figures')
