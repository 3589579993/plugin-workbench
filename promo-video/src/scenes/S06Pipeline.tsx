import React from 'react';
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Burst, Confetti, Shine, Shockwave } from '../components/fx';
import { Headline, SoftBg, Subtitle, ease, popAt, typed } from '../components/ui';
import { C, F, GRAD } from '../theme';

const QUERY = 'Turn this video link into Word notes';
const NODES = [
  { e: '🔗', t: 'Video link', s: 'Input' },
  { e: '⬇️', t: 'yt-dlp', s: 'Download' },
  { e: '🎙️', t: 'Whisper', s: 'Transcribe' },
  { e: '📝', t: 'Pandoc', s: 'Format as doc' },
];
const NX = (i: number) => 170 + i * 420;
const NY = 470;
const NW = 300;
const HOPS = [
  { a: 136, b: 154, ext: '.mp4' },
  { a: 156, b: 174, ext: '.txt' },
  { a: 176, b: 194, ext: '.docx' },
];

const Key: React.FC<{ label: string; at: number; x: number }> = ({ label, at, x }) => {
  const f = useCurrentFrame();
  const d = f >= at && f < at + 8 ? 1 - Math.abs(f - at - 3) / 5 : 0;
  const p = popAt(f, at - 10, 6, 9);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: 400,
        width: 170,
        height: 170,
        borderRadius: 34,
        background: 'linear-gradient(180deg,#ffffff,#ecebe7)',
        boxShadow: `0 ${18 - d * 12}px ${40 - d * 20}px rgba(30,30,60,0.18), inset 0 -${8 - d * 5}px 0 rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.06)`,
        transform: `translateY(${d * 10}px) scale(${p})`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: F.sans,
        fontSize: 76,
        fontWeight: 500,
        color: C.ink,
      }}
    >
      {label}
    </div>
  );
};

export const S06Pipeline: React.FC = () => {
  const f = useCurrentFrame();
  const keysOut = ease(f, 24, 36);
  const palIn = ease(f, 26, 46);
  const palOut = ease(f, 92, 112);
  const results = ease(f, 66, 80);
  const enter = f >= 86 && f < 92;
  return (
    <AbsoluteFill>
      <SoftBg hue={-40} />

      {/* ⌘ K 键帽 */}
      {f < 40 && (
        <AbsoluteFill style={{ opacity: 1 - keysOut, transform: `scale(${1 - keysOut * 0.2})`, filter: `blur(${keysOut * 10}px)` }}>
          <Key label="⌘" at={10} x={760} />
          <Key label="K" at={15} x={990} />
        </AbsoluteFill>
      )}

      <Shockwave x={845} y={485} at={10} size={360} color="rgba(47,107,255,0.7)" />
      <Shockwave x={1075} y={485} at={15} size={420} color="rgba(226,69,143,0.7)" />
      <Burst x={960} y={485} at={15} count={20} radius={280} size={13} seed={62} sound={false} />
      <Burst x={960} y={422} at={86} count={14} radius={200} size={11} seed={63} volume={0.25} />

      {/* 命令面板 */}
      {f >= 24 && f < 115 && (
        <div
          style={{
            position: 'absolute',
            left: 460,
            top: 270,
            width: 1000,
            borderRadius: 28,
            background: 'rgba(255,255,255,0.92)',
            boxShadow: '0 60px 140px rgba(30,30,70,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
            opacity: palIn * (1 - palOut),
            transform: `translateY(${(1 - palIn) * 30 - palOut * 120}px) scale(${0.96 + palIn * 0.04 - palOut * 0.1})`,
            filter: `blur(${(1 - palIn) * 10 + palOut * 12}px)`,
            fontFamily: F.sans,
            overflow: 'hidden',
          }}
        >
          <Shine at={64} dur={24} opacity={0.7} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '30px 36px', borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
            <span style={{ fontSize: 34, backgroundImage: GRAD, WebkitBackgroundClip: 'text', color: 'transparent' }}>✦</span>
            <span style={{ fontSize: 36, color: C.ink, fontWeight: 500 }}>
              {typed(QUERY, f, 36, 1.25) || <span style={{ color: '#a1a1aa' }}>What do you want to do?</span>}
              <span style={{ opacity: Math.floor(f / 8) % 2 ? 1 : 0, color: C.blue, fontWeight: 300 }}>|</span>
            </span>
            <span style={{ marginLeft: 'auto', fontSize: 18, color: C.muted, padding: '4px 10px', borderRadius: 8, background: '#f1f1ee' }}>⌘K</span>
          </div>
          <div style={{ padding: 16, opacity: results, transform: `translateY(${(1 - results) * 10}px)` }}>
            {[
              { e: '✨', t: 'Build pipeline: Video link → Word notes', s: '4 steps · yt-dlp → Whisper → Pandoc', hl: true },
              { e: '⬇️', t: 'yt-dlp · Download video', s: 'Media' },
              { e: '📝', t: 'Pandoc · Convert documents', s: 'Work & study' },
            ].map((r, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                  padding: '18px 22px',
                  borderRadius: 16,
                  background: r.hl ? (enter ? 'rgba(37,99,235,0.22)' : 'rgba(37,99,235,0.09)') : 'transparent',
                }}
              >
                <span style={{ fontSize: 28 }}>{r.e}</span>
                <span style={{ fontSize: 25, fontWeight: r.hl ? 700 : 500, color: C.ink }}>{r.t}</span>
                <span style={{ marginLeft: 'auto', fontSize: 18, color: C.muted }}>{r.s}</span>
                {r.hl && <span style={{ fontSize: 18, color: C.blue, fontWeight: 600 }}>↵</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 流水线 */}
      {f >= 92 && (
        <>
          <AbsoluteFill style={{ alignItems: 'center', paddingTop: 140 }}>
            <Headline text="Say it. " accent="It builds itself." delay={96} size={80} />
          </AbsoluteFill>
          <svg style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }}>
            <defs>
              <linearGradient id="lg" gradientUnits="userSpaceOnUse" x1={NX(0)} x2={NX(3)} y1={0} y2={0}>
                <stop offset="0" stopColor="#2F6BFF" />
                <stop offset="0.5" stopColor="#7B4DFF" />
                <stop offset="1" stopColor="#E2458F" />
              </linearGradient>
            </defs>
            {[0, 1, 2].map((i) => {
              const d = ease(f, 112 + i * 6, 134 + i * 6);
              const x1 = NX(i) + NW, x2 = NX(i + 1);
              return (
                <g key={i}>
                  <line x1={x1} y1={NY + 110} x2={x2} y2={NY + 110} stroke="rgba(0,0,0,0.08)" strokeWidth={6} strokeLinecap="round" />
                  <line x1={x1} y1={NY + 110} x2={x1 + (x2 - x1) * d} y2={NY + 110} stroke="url(#lg)" strokeWidth={6} strokeLinecap="round" />
                </g>
              );
            })}
          </svg>
          {NODES.map((n, i) => {
            const p = popAt(f, 100 + i * 6, 6, 9);
            const doneAt = i === 0 ? 136 : HOPS[i - 1].b;
            const ok = f >= doneAt;
            const active = i > 0 && f >= HOPS[i - 1].a && f < HOPS[i - 1].b + 4;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: NX(i),
                  top: NY,
                  width: NW,
                  height: 220,
                  borderRadius: 30,
                  background: '#fff',
                  boxShadow: active ? '0 30px 70px rgba(123,77,255,0.30), 0 0 0 3px rgba(123,77,255,0.5)' : '0 24px 60px rgba(30,30,60,0.12), 0 0 0 1px rgba(0,0,0,0.05)',
                  transform: `scale(${p * (active ? 1.04 : 1)}) translateY(${(1 - p) * 50}px)`,
                  opacity: Math.min(1, p * 1.5),
                  fontFamily: F.sans,
                  padding: 28,
                  boxSizing: 'border-box',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <div style={{ fontSize: 52 }}>{n.e}</div>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '50%',
                      background: ok ? C.green : '#f1f1ee',
                      color: '#fff',
                      fontSize: 22,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transform: `scale(${ok ? popAt(f, doneAt) : 1})`,
                    }}
                  >
                    {ok ? '✓' : ''}
                  </div>
                </div>
                <div style={{ fontSize: 32, fontWeight: 800, color: C.ink, marginTop: 18 }}>{n.t}</div>
                <div style={{ fontSize: 20, color: C.muted, marginTop: 6 }}>
                  Step {i + 1} · {n.s}
                </div>
              </div>
            );
          })}
          {/* 在节点间流动的文件 */}
          {HOPS.map((h, i) => {
            if (f < h.a || f > h.b + 2) return null;
            const t = interpolate(f, [h.a, h.b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => x * x * (3 - 2 * x) });
            const x = interpolate(t, [0, 1], [NX(i) + NW - 40, NX(i + 1) - 50]);
            const tail = 150 * Math.sin(t * Math.PI);
            return (
              <React.Fragment key={i}>
              <div
                style={{
                  position: 'absolute',
                  left: x - tail + 20,
                  top: NY + 110 - 7,
                  width: tail,
                  height: 14,
                  borderRadius: 7,
                  background: 'linear-gradient(90deg, rgba(123,77,255,0), rgba(123,77,255,0.7) 70%, rgba(226,69,143,0.9))',
                  filter: 'blur(3px)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: x,
                  top: NY + 110 - 28,
                  height: 56,
                  padding: '0 20px',
                  borderRadius: 999,
                  background: GRAD,
                  color: '#fff',
                  fontFamily: F.mono,
                  fontSize: 22,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  boxShadow: '0 10px 30px rgba(123,77,255,0.5)',
                  transform: `scale(${Math.sin(t * Math.PI) * 0.25 + 0.85})`,
                }}
              >
                {h.ext}
              </div>
              </React.Fragment>
            );
          })}
          {NODES.map((_, i) => (
            <Burst key={`b${i}`} x={NX(i) + 253} y={NY + 47} at={i === 0 ? 136 : HOPS[i - 1].b} count={12} radius={110} size={10} seed={60 + i} colors={['#22C55E', '#FFC53D', '#22D3EE', '#7B4DFF']} volume={0.22} />
          ))}
          <Confetti at={196} seed={61} count={110} />
          {/* 最终产物 */}
          {f >= 194 && (
            <div
              style={{
                position: 'absolute',
                left: NX(3) + 20,
                top: NY + 250,
                fontFamily: F.sans,
                fontSize: 24,
                fontWeight: 700,
                color: C.green,
                padding: '12px 22px',
                borderRadius: 999,
                background: C.greenSoft,
                transform: `scale(${popAt(f, 194)})`,
              }}
            >
              📄 Lecture notes.docx saved
            </div>
          )}
        </>
      )}
      <Subtitle text="Press Command K, say what you need, and a pipeline builds itself, step by step." />
    </AbsoluteFill>
  );
};
