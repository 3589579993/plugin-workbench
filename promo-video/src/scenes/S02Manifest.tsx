import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Burst, Shine, Shockwave, useBeat } from '../components/fx';
import { Headline, SoftBg, Subtitle, ease, popAt, usePop } from '../components/ui';
import { C, F } from '../theme';

const CHIPS = [
  { t: 'git pull --rebase', x: 230, y: 330, r: -6 },
  { t: 'npm run dev', x: 1480, y: 300, r: 5 },
  { t: 'yt-dlp -x "https://…"', x: 300, y: 720, r: 4 },
  { t: 'ffmpeg -i in.mp4 out.gif', x: 1350, y: 760, r: -4 },
  { t: 'python clean_disk.py', x: 820, y: 860, r: 3 },
  { t: 'pandoc note.md -o note.docx', x: 700, y: 300, r: -3 },
  { t: 'kill-port.ps1 3000', x: 1620, y: 540, r: 7 },
  { t: 'whisper audio.m4a', x: 120, y: 520, r: -5 },
];

type Tok = [string, string];
const K = '#9CDCFE', S = '#CE9178', P = '#D4D4D4', B = '#C586C0';
const LINES: Tok[][] = [
  [['{', P]],
  [['  "name"', K], [': ', P], ['"Developer Panel"', S], [',', P]],
  [['  "icon"', K], [': ', P], ['"🧑‍💻"', S], [',', P]],
  [['  "actions"', K], [': [', B]],
  [['    { ', P], ['"title"', K], [': ', P], ['"Start server"', S], [', ', P], ['"command"', K], [': ', P], ['"npm run dev"', S], [' },', P]],
  [['    { ', P], ['"title"', K], [': ', P], ['"Get video"', S], [', ', P], ['"script"', K], [': ', P], ['"yt-dlp.js"', S], [' },', P]],
  [['    { ', P], ['"title"', K], [': ', P], ['"Make GIF"', S], [', ', P], ['"command"', K], [': ', P], ['"ffmpeg …"', S], [' },', P]],
  [['    { ', P], ['"title"', K], [': ', P], ['"Clean disk"', S], [', ', P], ['"script"', K], [': ', P], ['"clean.ps1"', S], [' }', P]],
  [['  ]', B]],
  [['}', P]],
];

const BUTTONS = [
  { i: '▶', t: 'Start server', s: 'Service · keeps running', c: '#2F6BFF' },
  { i: '⬇', t: 'Get video', s: 'Task · runs once', c: '#7B4DFF' },
  { i: '🎬', t: 'Make GIF', s: 'Accepts mp4 / mov', c: '#E2458F' },
  { i: '🧹', t: 'Clean disk', s: 'Script · clean.ps1', c: '#22A35A' },
];

// 三次贝塞尔上的点
const bez = (t: number, a: number[], b: number[], c: number[], d: number[]) => {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
};

export const S02Manifest: React.FC = () => {
  const f = useCurrentFrame();
  const beat = useBeat();
  const converge = ease(f, 40, 78);
  const card = usePop(62, 16);
  const slide = ease(f, 118, 146);
  const cardX = interpolate(slide, [0, 1], [960, 640]);
  const lineLen = (i: number) => {
    const start = 74 + i * 4.2;
    const total = LINES[i].reduce((a, [s]) => a + [...s].length, 0);
    return Math.max(0, Math.min(total, Math.floor((f - start) * 4)));
  };
  return (
    <AbsoluteFill>
      <SoftBg />
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 96 }}>
        <Headline text="Scripts in. " accent="Buttons out." delay={4} />
      </AbsoluteFill>

      {/* 零散的命令碎片 */}
      {CHIPS.map((c, i) => {
        const pa = popAt(f, i * 3, 6, 10);
        const appear = Math.min(1, pa * 1.6);
        const drift = Math.sin((f + i * 20) / 18) * 10;
        const x = interpolate(converge, [0, 1], [c.x, 960 - 150]);
        const y = interpolate(converge, [0, 1], [c.y + drift, 560]);
        const o = appear * (1 - ease(f, 62 + i, 78 + i));
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              transform: `rotate(${c.r * (1 - converge) + (1 - Math.min(1, pa)) * 40}deg) scale(${pa * (1 - converge * 0.5)})`,
              opacity: o,
              fontFamily: F.mono,
              fontSize: 24,
              padding: '12px 20px',
              borderRadius: 14,
              background: '#fff',
              color: '#3f3f46',
              boxShadow: '0 10px 30px rgba(30,30,60,0.10), 0 0 0 1px rgba(0,0,0,0.05)',
              whiteSpace: 'nowrap',
              filter: `blur(${converge * 4}px)`,
            }}
          >
            <span style={{ color: '#a1a1aa' }}>$ </span>
            {c.t}
          </div>
        );
      })}

      {/* manifest.json 代码卡片 */}
      <div
        style={{
          position: 'absolute',
          left: cardX - 380,
          top: 280,
          width: 760,
          height: 520,
          borderRadius: 24,
          background: '#141418',
          boxShadow: '0 40px 100px rgba(20,20,40,0.35)',
          transform: `scale(${card}) perspective(1400px) rotateY(${slide * 8}deg)`,
          opacity: card,
          overflow: 'hidden',
        }}
      >
        <Shine at={112} dur={26} opacity={0.25} />
        <div style={{ height: 48, display: 'flex', alignItems: 'center', gap: 9, padding: '0 20px', background: '#1c1c21' }}>
          {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
            <div key={c} style={{ width: 13, height: 13, borderRadius: '50%', background: c }} />
          ))}
          <div style={{ marginLeft: 16, fontFamily: F.mono, fontSize: 17, color: '#a1a1aa' }}>manifest.json</div>
        </div>
        <div style={{ padding: '22px 28px', fontFamily: F.mono, fontSize: 19.5, lineHeight: '40px', whiteSpace: 'pre' }}>
          {LINES.map((toks, i) => {
            let left = lineLen(i);
            const hl = i >= 4 && i <= 7 && f > 150 + (i - 4) * 6 && f < 175 + (i - 4) * 6;
            return (
              <div key={i} style={{ height: 40, background: hl ? 'rgba(123,77,255,0.18)' : 'transparent', borderRadius: 6, margin: '0 -10px', padding: '0 10px' }}>
                {toks.map(([s, col], k) => {
                  const chars = [...s];
                  const show = chars.slice(0, Math.max(0, left)).join('');
                  left -= chars.length;
                  return (
                    <span key={k} style={{ color: col }}>
                      {show}
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <Shockwave x={960} y={540} at={64} size={700} color="rgba(123,77,255,0.6)" />
      <Burst x={960} y={540} at={64} count={22} radius={300} seed={4} />

      {/* 生成的按钮卡片 */}
      {BUTTONS.map((b, i) => {
        const p = popAt(f, 134 + i * 7);
        const col = i % 2, row = Math.floor(i / 2);
        const x = 1130 + col * 330;
        const y = 330 + row * 230;
        const beam = ease(f, 128 + i * 7, 150 + i * 7);
        const P0 = [cardX + 380, 470 + i * 40], P1 = [cardX + 450, 470 + i * 40], P2 = [x - 80, y + 90], P3 = [x, y + 90];
        const loop = f > 150 + i * 7 ? ((f - 150 - i * 7) % 26) / 26 : beam;
        const [dx, dy] = bez(loop, P0, P1, P2, P3);
        return (
          <React.Fragment key={i}>
            <Burst x={x + 150} y={y + 95} at={134 + i * 7} count={12} radius={150} size={11} seed={10 + i} volume={0.22} />
            {beam > 0 && (
              <div
                style={{
                  position: 'absolute',
                  zIndex: 0,
                  left: dx - 7,
                  top: dy - 7,
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  background: b.c,
                  boxShadow: `0 0 16px 4px ${b.c}`,
                  opacity: slide,
                }}
              />
            )}
            <svg style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, pointerEvents: 'none', zIndex: 0 }}>
              <path
                d={`M ${cardX + 380} ${470 + i * 40} C ${cardX + 450} ${470 + i * 40}, ${x - 80} ${y + 90}, ${x} ${y + 90}`}
                stroke={b.c}
                strokeWidth={3}
                fill="none"
                strokeDasharray="600"
                strokeDashoffset={600 * (1 - beam)}
                opacity={0.7 * slide}
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                zIndex: 1,
                left: x,
                top: y,
                width: 300,
                height: 190,
                borderRadius: 26,
                background: '#fff',
                boxShadow: '0 24px 60px rgba(30,30,60,0.14), 0 0 0 1px rgba(0,0,0,0.05)',
                transform: `scale(${p}) translateY(${(1 - p) * 40}px)`,
                opacity: Math.min(1, p * 1.5),
                padding: 26,
                fontFamily: F.sans,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
              }}
            >
              <Shine at={150 + i * 5} dur={20} />
              <div
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: 18,
                  background: `${b.c}18`,
                  color: b.c,
                  fontSize: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: `scale(${1 + beat * 0.14}) rotate(${beat * (i % 2 ? 8 : -8)}deg)`,
                }}
              >
                {b.i}
              </div>
              <div>
                <div style={{ fontSize: 30, fontWeight: 700, color: C.ink }}>{b.t}</div>
                <div style={{ fontSize: 18, color: C.muted, marginTop: 6 }}>{b.s}</div>
              </div>
            </div>
          </React.Fragment>
        );
      })}
      <Subtitle text="One manifest turns scattered scripts and commands into buttons you can click." />
    </AbsoluteFill>
  );
};
