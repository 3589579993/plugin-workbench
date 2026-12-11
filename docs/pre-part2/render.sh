#!/bin/zsh
# Render every fig*.svg here to png/ at 2x via Quick Look (pads to square, then crops back).
cd "$(dirname "$0")"; mkdir -p png .tmp
for f in fig*.svg; do
  b=${f%.svg}
  read w h <<< $(python3 -c "import re,sys;s=open('$f').read();m=re.search(r'width=\"(\d+)\" height=\"(\d+)\"',s);print(m[1],m[2])")
  S=$(( w > h ? w : h )); ox=$(( (S-w)/2 )); oy=$(( (S-h)/2 ))
  python3 - "$f" ".tmp/$b.svg" $S $ox $oy <<'PY'
import sys,re
src,dst,S,ox,oy=sys.argv[1],sys.argv[2],*map(int,sys.argv[3:])
s=open(src,encoding='utf-8').read()
inner=re.sub(r'^<svg[^>]*>','',s)[:-6]
open(dst,'w',encoding='utf-8').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}"><rect width="100%" height="100%" fill="#fff"/><g transform="translate({ox},{oy})">{inner}</g></svg>')
PY
  px=$(( S*2 > 4000 ? 4000 : S*2 ))
  qlmanage -t -s $px -o .tmp ".tmp/$b.svg" >/dev/null 2>&1
  scale=$(python3 -c "print($px/$S)")
  cw=$(python3 -c "print(int($w*$scale))"); ch=$(python3 -c "print(int($h*$scale))")
  sips -c $ch $cw ".tmp/$b.svg.png" --out "png/$b.png" >/dev/null
done
rm -rf .tmp; ls png
