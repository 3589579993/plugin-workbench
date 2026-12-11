import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Burst, Shine, Shockwave, useBeat } from '../components/fx';
import { Cursor, Glass, Headline, SoftBg, Subtitle, ease, popAt } from '../components/ui';
import { C, F } from '../theme';

const TOGGLE = { x: 1716, y: 214 };
const CLICK = 112;

const Bento: React.FC<{ dark: boolean }> = ({ dark }) => {
  const f = useCurrentFrame();
  const beat = useBeat();
  const mut = dark ? '#a1a1aa' : C.muted;
  const soft = dark ? '#2a2a2e' : '#f1f1ee';
  const card = (i: number) => {
    const p = popAt(f, 6 + i * 5, 6, 9);
    return {
      opacity: Math.min(1, p * 1.4),
      transform: `translateZ(${(1 - p) * -260}px) translateY(${(1 - p) * 60}px)`,
    } as React.CSSProperties;
  };
  const checked = f > 96;
  const prog = interpolate(f, [0, 180], [0.32, 0.6]);
  const bob = Math.sin(f / 7) * 5;
  return (
    <div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d' }}>
      {/* 问候 + 待办 */}
      <Glass dark={dark} style={{ position: 'absolute', left: 0, top: 0, width: 620, height: 330, ...card(0) }}>
        <Shine at={58} dur={22} opacity={dark ? 0.18 : 0.8} />
        <div style={{ fontFamily: F.serif, fontSize: 40, fontWeight: 500 }}>Good evening, Alex 🌙</div>
        <div style={{ fontSize: 16, color: mut, marginTop: 4 }}>Friday, December 11</div>
        <div style={{ marginTop: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[
            { t: 'Submit the testing report', done: checked },
            { t: 'Write up weekly notes', done: false },
            { t: 'Ship v0.2 by Friday', done: false },
          ].map((it, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 21, background: soft, padding: '11px 16px', borderRadius: 14 }}>
              <div
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 8,
                  border: `2px solid ${it.done ? C.green : mut}`,
                  background: it.done ? C.green : 'transparent',
                  color: '#fff',
                  fontSize: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: `scale(${i === 0 && it.done ? 0.8 + 0.2 * popAt(f, 96) : 1})`,
                }}
              >
                {it.done ? '✓' : ''}
              </div>
              <span style={{ textDecoration: it.done ? 'line-through' : 'none', opacity: it.done ? 0.5 : 1 }}>{it.t}</span>
            </div>
          ))}
        </div>
      </Glass>
      {/* 桌宠 */}
      <Glass dark={dark} style={{ position: 'absolute', left: 642, top: 0, width: 300, height: 330, padding: 0, ...card(1) }}>
        <Shine at={62} dur={22} opacity={dark ? 0.18 : 0.8} />
        <div
          style={{
            height: 210,
            background: dark ? 'linear-gradient(180deg,#26303a,#1e2a24)' : 'linear-gradient(180deg,#f3f7ee,#e3eedb)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <Img src={staticFile('pets/bear-normal.webp')} style={{ height: 190, transform: `translateY(${bob - beat * 12}px) scale(${1 + beat * 0.03})`, transformOrigin: '50% 100%' }} />
        </div>
        <div style={{ padding: '14px 20px' }}>
          <div style={{ fontSize: 18, fontWeight: 700 }}>
            Mochi <span style={{ color: mut, fontWeight: 500, fontSize: 14 }}>Lv.3</span>
          </div>
          {[['Food', 0.82], ['Mood', 0.7]].map(([n, v]) => (
            <div key={n as string} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: mut, marginTop: 8 }}>
              {n}
              <div style={{ flex: 1, height: 7, borderRadius: 9, background: soft }}>
                <div style={{ width: `${(v as number) * 100}%`, height: '100%', borderRadius: 9, background: C.green }} />
              </div>
            </div>
          ))}
        </div>
      </Glass>
      {/* 热榜 */}
      <Glass dark={dark} style={{ position: 'absolute', left: 964, top: 0, width: 636, height: 330, ...card(2) }}>
        <Shine at={66} dur={22} opacity={dark ? 0.18 : 0.8} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>Trending today</div>
          <div style={{ fontSize: 14, padding: '5px 14px', borderRadius: 999, background: soft }}>Weibo ▾</div>
        </div>
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 13 }}>
          {['Cold wave sweeps the country', 'Open-source model gets a big update', 'New Year concert lineup revealed', 'Finals week survival guide', 'Words of the year announced'].map((t, i) => (
            <div key={i} style={{ fontSize: 20, display: 'flex', gap: 16, opacity: ease(f, 24 + i * 4, 36 + i * 4) }}>
              <span style={{ color: i < 3 ? '#F97316' : mut, fontWeight: 700, width: 18 }}>{i + 1}</span>
              {t}
            </div>
          ))}
        </div>
      </Glass>
      {/* 快捷动作 */}
      <Glass dark={dark} title="Quick actions" style={{ position: 'absolute', left: 0, top: 352, width: 480, height: 300, ...card(3) }}>
        <Shine at={70} dur={22} opacity={dark ? 0.18 : 0.8} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8, marginTop: 20 }}>
          {[['🎙️', 'Transcribe'], ['🎬', 'To GIF'], ['📸', 'Post photos'], ['🧹', 'Clean disk']].map(([e, t]) => (
            <div key={t} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: '50%',
                  transform: `translateY(${-beat * 8}px)`,
                  background: dark ? '#2a2a2e' : '#fff',
                  boxShadow: dark ? 'none' : '0 8px 20px rgba(0,0,0,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 32,
                }}
              >
                {e}
              </div>
              <div style={{ fontSize: 15 }}>{t}</div>
            </div>
          ))}
        </div>
      </Glass>
      {/* 音乐 */}
      <Glass dark={dark} style={{ position: 'absolute', left: 502, top: 352, width: 560, height: 300, display: 'flex', gap: 26, alignItems: 'center', ...card(4) }}>
        <Shine at={74} dur={22} opacity={dark ? 0.18 : 0.8} />
        <div
          style={{
            width: 210,
            height: 210,
            borderRadius: 20,
            flex: 'none',
            background: 'linear-gradient(180deg,#c9c3e6 0%,#e8d7e6 55%,#6e6aa8 56%,#4b4880 100%)',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ position: 'absolute', width: 70, height: 70, borderRadius: '50%', background: '#fbe3a1', left: 110, top: 50 }} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ fontSize: 24, fontWeight: 700, whiteSpace: 'nowrap' }}>Evening by the Sea</div>
            <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', height: 24 }}>
              {[0, 1, 2, 3, 4].map((k) => (
                <div
                  key={k}
                  style={{
                    width: 5,
                    borderRadius: 3,
                    background: 'linear-gradient(180deg,#E2458F,#7B4DFF)',
                    height: 6 + Math.abs(Math.sin(f / (3 + k) + k * 1.7)) * 10 + beat * (8 + k * 2),
                  }}
                />
              ))}
            </div>
          </div>
          <div style={{ fontSize: 16, color: mut, marginTop: 4 }}>Local music · Artist A</div>
          <div style={{ height: 6, borderRadius: 9, background: soft, marginTop: 30 }}>
            <div style={{ width: `${prog * 100}%`, height: '100%', borderRadius: 9, background: dark ? '#fff' : C.ink }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 34, marginTop: 26, fontSize: 24, alignItems: 'center' }}>
            <span>⏮</span>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: dark ? '#fff' : C.ink,
                color: dark ? C.ink : '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              ❚❚
            </div>
            <span>⏭</span>
          </div>
        </div>
      </Glass>
      {/* 流水线 */}
      <Glass dark={dark} title="Pipelines" style={{ position: 'absolute', left: 1084, top: 352, width: 516, height: 300, ...card(5) }}>
        <Shine at={78} dur={22} opacity={dark ? 0.18 : 0.8} />
        {[['🎓', 'Lecture video → Word notes'], ['🎙️', 'Meeting audio → Minutes'], ['🌐', 'Foreign video → Subtitles']].map(([e, t]) => (
          <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 19, background: soft, padding: '13px 16px', borderRadius: 14, marginBottom: 12 }}>
            <span style={{ fontSize: 22 }}>{e}</span>
            {t}
          </div>
        ))}
      </Glass>
    </div>
  );
};

export const S04Home: React.FC = () => {
  const f = useCurrentFrame();
  const flat = ease(f, 0, 56);
  const r = interpolate(f, [CLICK + 4, CLICK + 40], [0, 2300], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: (t) => t * t * (3 - 2 * t),
  });
  const isDark = f > CLICK;
  const cx = interpolate(f, [70, 104], [1500, TOGGLE.x - 4], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) });
  const cy = interpolate(f, [70, 104], [760, TOGGLE.y - 6], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) });
  const press = f >= CLICK - 2 && f <= CLICK + 5 ? 1 - Math.abs(f - CLICK - 1) / 4 : 0;
  const stage = (dark: boolean) => (
    <AbsoluteFill>
      <SoftBg dark={dark} hue={-20} />
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 70 }}>
        <Headline text="Your home. " accent="At a glance." delay={4} size={76} dark={dark} />
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 160, top: 260, width: 1600, height: 652, perspective: 1800 }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transformStyle: 'preserve-3d',
            transform: `rotateX(${(1 - flat) * 30}deg) translateY(${(1 - flat) * 70}px) scale(${0.9 + flat * 0.1})`,
          }}
        >
          <Bento dark={dark} />
        </div>
      </div>
      {/* 明暗开关 */}
      <div
        style={{
          position: 'absolute',
          left: TOGGLE.x - 44,
          top: TOGGLE.y - 22,
          width: 88,
          height: 44,
          borderRadius: 999,
          background: isDark ? '#fff' : C.ink,
          opacity: ease(f, 40, 56),
          boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 5,
            left: isDark ? 49 : 5,
            width: 34,
            height: 34,
            borderRadius: '50%',
            background: isDark ? C.ink : '#fff',
            color: isDark ? '#fff' : C.ink,
            fontSize: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {isDark ? '☾' : '☀'}
        </div>
      </div>
      <Subtitle dark={dark} text="Your home screen. To-dos, trending news, music, and quick actions, all at a glance." />
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill>
      {stage(false)}
      {f > CLICK && <AbsoluteFill style={{ clipPath: `circle(${r}px at ${TOGGLE.x}px ${TOGGLE.y}px)` }}>{stage(true)}</AbsoluteFill>}
      {f > CLICK && f < CLICK + 44 && (
        <div
          style={{
            position: 'absolute',
            left: TOGGLE.x - r,
            top: TOGGLE.y - r,
            width: r * 2,
            height: r * 2,
            borderRadius: '50%',
            border: '8px solid rgba(214,200,255,0.95)',
            boxShadow: '0 0 40px 10px rgba(123,77,255,0.75), 0 0 110px 24px rgba(226,69,143,0.45), inset 0 0 40px 6px rgba(123,77,255,0.6)',
            opacity: 1 - ease(f, CLICK + 24, CLICK + 42),
            pointerEvents: 'none',
          }}
        />
      )}
      <Shockwave x={TOGGLE.x} y={TOGGLE.y} at={CLICK} size={220} color="rgba(255,197,61,0.9)" />
      <Burst x={TOGGLE.x} y={TOGGLE.y} at={CLICK} count={16} radius={150} size={11} seed={31} colors={['#FFC53D', '#FF8A3D', '#7B4DFF', '#22D3EE']} />
      <Burst x={212} y={398} at={96} count={10} radius={90} size={9} seed={32} colors={['#22C55E', '#FFC53D', '#22D3EE']} volume={0.25} />
      <Cursor x={cx} y={cy} press={press} opacity={ease(f, 64, 72) * (1 - ease(f, 150, 165))} />
    </AbsoluteFill>
  );
};
