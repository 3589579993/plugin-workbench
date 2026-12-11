import React from 'react';
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Burst, Shine, Shockwave, useBeat } from '../components/fx';
import { AppWindow, Cursor, Headline, SoftBg, Subtitle, ease, popAt } from '../components/ui';
import { C, F } from '../theme';

const ACTIONS = [
  { i: '⎇', t: 'Git status', s: 'See changes' },
  { i: '⇣', t: 'Pull latest', s: 'git pull' },
  { i: '▶', t: 'Start dev server', s: 'Service · keeps running' },
  { i: '✓', t: 'Run tests', s: 'npm test' },
];

const OUT = [
  { t: '$ npm test', c: '#71717A', at: 56 },
  { t: '▸ resolve-run      9 passed', c: C.ink, at: 64 },
  { t: '▸ plugin-store    14 passed', c: C.ink, at: 72 },
  { t: '▸ pipeline        12 passed', c: C.ink, at: 80 },
  { t: '▸ automation        8 passed', c: C.ink, at: 88 },
];

const CLICK = 48;
const DONE = 104;

export const S03Run: React.FC = () => {
  const f = useCurrentFrame();
  const win = ease(f, 0, 26);
  // 镜头：点击后缓慢推近输出区
  const zoom = ease(f, 58, 140);
  const cx = interpolate(f, [12, 44], [1650, 1538], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) });
  const cy = interpolate(f, [12, 44], [1000, 470], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) });
  const press = f >= CLICK - 2 && f <= CLICK + 5 ? 1 - Math.abs(f - CLICK - 1) / 4 : 0;
  const running = f >= CLICK && f < DONE;
  const done = f >= DONE;
  const doneP = popAt(f, DONE);
  const beat = useBeat();
  return (
    <AbsoluteFill>
      <SoftBg hue={20} />
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 70 }}>
        <Headline text="Click it. " accent="It really runs." delay={2} size={76} />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          transform: `translateY(${(1 - win) * 120}px) scale(${1 + zoom * 0.05})`,
          transformOrigin: '60% 100%',
          opacity: win,
        }}
      >
        <div style={{ position: 'absolute', left: 180, top: 210 }}>
          <AppWindow width={1560} height={750} active="Home">
            <div style={{ padding: '26px 32px' }}>
              <div style={{ fontSize: 28, fontWeight: 700 }}>🧑‍💻 Developer Panel</div>
              <div style={{ fontSize: 16, color: C.muted, marginTop: 6 }}>Pick a project, run Git, scripts and dev tools · id: dev-panel · permissions: exec</div>
            </div>
            <div style={{ display: 'flex', gap: 22, padding: '0 32px' }}>
              {ACTIONS.map((a, i) => {
                const isT = i === 3;
                const hover = isT && f > 38 && f < CLICK + 4;
                return (
                  <div
                    key={i}
                    style={{
                      width: 300,
                      height: 150,
                      borderRadius: 20,
                      background: '#fff',
                      padding: 22,
                      boxSizing: 'border-box',
                      border: `2px solid ${isT && running ? C.blue : isT && done ? C.green : 'rgba(0,0,0,0.06)'}`,
                      boxShadow:
                        isT && running
                          ? `0 0 0 ${5 + beat * 10}px rgba(37,99,235,0.14), 0 18px 40px rgba(37,99,235,0.2)`
                          : hover
                            ? '0 18px 40px rgba(37,99,235,0.18)'
                            : '0 8px 24px rgba(0,0,0,0.05)',
                      transform: `scale(${(isT ? 1 - press * 0.04 + (hover ? 0.02 : 0) + (done ? 0.04 * Math.max(0, 1 - (f - DONE) / 12) : 0) : 1) * Math.min(1.15, popAt(f, 6 + i * 4, 6, 10))}) translateY(${(1 - Math.min(1, popAt(f, 6 + i * 4, 6, 10))) * 40}px)`,
                      opacity: Math.min(1, popAt(f, 6 + i * 4, 6, 10) * 2),
                      position: 'relative',
                      overflow: 'hidden',
                    }}
                  >
                    {isT && <Shine at={DONE} dur={20} />}
                    <div style={{ fontSize: 30 }}>{a.i}</div>
                    <div style={{ fontSize: 22, fontWeight: 700, marginTop: 14 }}>{a.t}</div>
                    <div style={{ fontSize: 15, color: C.muted, marginTop: 4 }}>{a.s}</div>
                    {isT && running && (
                      <div style={{ position: 'absolute', right: 20, top: 22, display: 'flex', alignItems: 'center', gap: 8, color: C.blue, fontSize: 15, fontWeight: 600 }}>
                        <div
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: '50%',
                            border: `3px solid ${C.blue}33`,
                            borderTopColor: C.blue,
                            transform: `rotate(${f * 18}deg)`,
                          }}
                        />
                        Running
                      </div>
                    )}
                    {isT && done && (
                      <div style={{ position: 'absolute', right: 20, top: 20, color: C.green, fontSize: 15, fontWeight: 700, transform: `scale(${doneP})` }}>✓ Done</div>
                    )}
                  </div>
                );
              })}
            </div>
            {/* 输出面板 */}
            <div
              style={{
                position: 'absolute',
                left: 32,
                right: 32,
                bottom: 28,
                height: 330,
                borderRadius: 20,
                background: '#fff',
                border: '1px solid rgba(0,0,0,0.06)',
                padding: '18px 26px',
                boxSizing: 'border-box',
                overflow: 'hidden',
              }}
            >
              <Shine at={DONE + 2} dur={28} opacity={0.6} />
              {f >= CLICK && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    height: 5,
                    width: `${Math.min(1, (f - CLICK) / (DONE - CLICK)) * 100}%`,
                    background: done ? C.green : 'linear-gradient(90deg,#2F6BFF,#7B4DFF,#E2458F)',
                    opacity: 1 - ease(f, DONE + 10, DONE + 24),
                  }}
                />
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                <div style={{ background: '#f1f1ef', borderRadius: 999, padding: 4, display: 'flex', fontSize: 15 }}>
                  <span style={{ background: '#fff', borderRadius: 999, padding: '6px 16px', fontWeight: 600 }}>☰ Overview</span>
                  <span style={{ padding: '6px 16px', color: C.muted }}>›_ Terminal</span>
                </div>
                <div style={{ fontSize: 15, color: C.muted }}>{running ? '1 task running' : done ? 'Finished' : 'No tasks yet'}</div>
              </div>
              <div style={{ fontFamily: F.mono, fontSize: 21, lineHeight: '38px' }}>
                {OUT.map((o, i) => {
                  const p = ease(f, o.at, o.at + 8);
                  return (
                    <div key={i} style={{ color: o.c, opacity: p, transform: `translateX(${(1 - p) * -16}px)` }}>
                      {o.t}
                    </div>
                  );
                })}
                {done && (
                  <div style={{ color: C.green, fontWeight: 700, opacity: ease(f, DONE, DONE + 8) }}>
                    ✓ All passed · exit code 0 · 2.4s · cwd plugins/dev-panel
                  </div>
                )}
              </div>
            </div>
          </AppWindow>
        </div>
        <Shockwave x={1538} y={470} at={CLICK} size={260} color="rgba(37,99,235,0.7)" />
        <Burst x={1538} y={470} at={CLICK} count={12} radius={120} size={10} seed={21} sound={false} />
        <Burst x={1630} y={455} at={DONE} count={20} radius={200} size={13} seed={22} colors={['#22C55E', '#FFC53D', '#22D3EE', '#7B4DFF']} />
        <Burst x={1630} y={455} at={DONE + 3} count={6} radius={170} size={18} seed={23} emoji={['✨', '🎉']} sound={false} />
        <Cursor x={cx} y={cy} press={press} opacity={ease(f, 10, 18) * (1 - ease(f, 120, 135))} />
      </AbsoluteFill>
      <Subtitle text="Click once, and it really runs on your machine, with live output." />
    </AbsoluteFill>
  );
};
