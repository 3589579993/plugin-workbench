import React from 'react';
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Burst, Confetti, Shine, Shockwave, useBeat } from '../components/fx';
import { Cursor, SoftBg, Subtitle, ease, popAt } from '../components/ui';
import { C, F, GRAD } from '../theme';

const PLUGINS: [string, string, string, string][] = [
  ['📸', 'Moments Assistant', 'Productivity', 'Official'],
  ['🧑‍💻', 'Developer Panel', 'Development', 'Official'],
  ['🔌', 'Port Manager', 'Development', 'Official'],
  ['✏️', 'Excalidraw', 'Work & study', '★ 133k'],
  ['🧰', 'IT Tools', 'Development', '★ 41.4k'],
  ['📄', 'BentoPDF', 'Work & study', '★ 16.6k'],
  ['⬇️', 'yt-dlp', 'Media', '★ 140k'],
  ['🎙️', 'Whisper', 'AI & agents', '★ 45k'],
  ['📝', 'Pandoc', 'Work & study', '★ 41k'],
  ['📰', 'Glance', 'Productivity', '★ 28k'],
  ['🔥', 'NewsNow', 'Productivity', '★ 15k'],
  ['🧹', 'Czkawka', 'System', '★ 27k'],
  ['🗒️', 'Memos', 'Work & study', '★ 52k'],
  ['📚', 'Koodo Reader', 'Work & study', '★ 23k'],
  ['📡', 'PairDrop', 'System', '★ 8.9k'],
  ['🎵', 'YesPlayMusic', 'Media', '★ 31k'],
  ['📋', 'Vibe Kanban', 'Development', '★ 15k'],
  ['💰', 'ezBookkeeping', 'Productivity', '★ 3k'],
  ['🔔', 'changedetection', 'System', '★ 25k'],
  ['👾', 'Pixel Agents', 'AI & agents', '★ 4k'],
  ['🎆', 'Fireworks', 'Themes', '★ 2k'],
  ['🏞️', 'Endless Shan-Shui', 'Themes', '★ 6k'],
  ['🔄', 'VERT Converter', 'Media', '★ 10k'],
  ['🐱', 'oneko Cat', 'Themes', '★ 1k'],
];

const MiniCard: React.FC<{ p: (typeof PLUGINS)[number] }> = ({ p }) => (
  <div
    style={{
      width: 380,
      height: 176,
      borderRadius: 22,
      background: '#fff',
      boxShadow: '0 14px 34px rgba(30,30,60,0.10), 0 0 0 1px rgba(0,0,0,0.05)',
      padding: 22,
      boxSizing: 'border-box',
      fontFamily: F.sans,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
    }}
  >
    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
      <div style={{ width: 58, height: 58, borderRadius: 16, background: '#f3f2ef', fontSize: 30, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{p[0]}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 23, fontWeight: 700, color: C.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p[1]}</div>
        <div style={{ fontSize: 15, color: C.muted, marginTop: 3 }}>{p[2]}</div>
      </div>
      <div style={{ fontSize: 13, padding: '4px 10px', borderRadius: 999, background: p[3] === 'Official' ? C.greenSoft : '#f3f2ef', color: p[3] === 'Official' ? C.green : '#52525b' }}>{p[3]}</div>
    </div>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ fontSize: 14, color: C.muted }}>Win · Mac · Linux</div>
      <div style={{ fontSize: 15, padding: '7px 16px', borderRadius: 999, background: C.ink, color: '#fff', fontWeight: 600 }}>+ Install</div>
    </div>
  </div>
);

const CLICK = 122;
const DONE = 150;

export const S05Store: React.FC = () => {
  const f = useCurrentFrame();
  const beat = useBeat();
  const bump = f >= 70 ? 0.14 * Math.max(0, 1 - (f - 70) / 12) : 0;
  const count = Math.round(interpolate(f, [10, 70], [0, 75], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) }));
  const wallIn = ease(f, 0, 40);
  const focus = ease(f, 88, 112);
  const feat = popAt(f, 90, 6, 9);
  const prog = interpolate(f, [CLICK + 4, DONE], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const installed = f >= DONE;
  const cx = interpolate(f, [96, 118], [1720, 1572], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) });
  const cy = interpolate(f, [96, 118], [900, 674], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) });
  const press = f >= CLICK - 2 && f <= CLICK + 5 ? 1 - Math.abs(f - CLICK - 1) / 4 : 0;
  return (
    <AbsoluteFill>
      <SoftBg hue={40} />

      {/* 倾斜的插件墙 */}
      <div style={{ position: 'absolute', left: 760, top: -260, width: 1400, height: 1600, perspective: 1800, opacity: wallIn }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `rotateY(-24deg) rotateX(12deg) rotateZ(-6deg) translateX(${(1 - wallIn) * 200}px)`,
            transformStyle: 'preserve-3d',
            display: 'flex',
            gap: 26,
            filter: `blur(${focus * 5}px)`,
          }}
        >
          {[0, 1, 2].map((col) => {
            const dir = col % 2 ? 1 : -1;
            const off = ((f * (1.6 + col * 0.4) * dir) % 1616) - (dir > 0 ? 1616 : 0);
            const items = PLUGINS.filter((_, i) => i % 3 === col);
            return (
              <div key={col} style={{ display: 'flex', flexDirection: 'column', gap: 26, transform: `translateY(${off}px)` }}>
                {[...items, ...items, ...items].map((p, i) => (
                  <MiniCard key={i} p={p} />
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <AbsoluteFill style={{ background: `linear-gradient(90deg, ${C.bg} 0%, ${C.bg} 36%, rgba(246,245,242,0) 52%)`, opacity: 0.98 }} />
      <AbsoluteFill style={{ background: 'rgba(246,245,242,0.55)', opacity: focus }} />

      {/* 左侧数字 */}
      <div style={{ position: 'absolute', left: 150, top: 250, fontFamily: F.sans }}>
        <div style={{ fontSize: 30, fontWeight: 600, color: C.muted, letterSpacing: '0.2em', opacity: ease(f, 2, 18) }}>PLUGIN STORE</div>
        <div
          style={{
            fontSize: 300,
            fontWeight: 800,
            lineHeight: 1,
            letterSpacing: '-0.05em',
            backgroundImage: GRAD,
            WebkitBackgroundClip: 'text',
            color: 'transparent',
            marginTop: 10,
            fontVariantNumeric: 'tabular-nums',
            opacity: ease(f, 6, 20),
            transform: `scale(${1 + bump + beat * 0.02})`,
            transformOrigin: '20% 60%',
            filter: `drop-shadow(0 0 ${20 + beat * 30}px rgba(123,77,255,0.35))`,
          }}
        >
          {count}
        </div>
        <div style={{ fontSize: 66, fontWeight: 700, color: C.ink, marginTop: 6, opacity: ease(f, 30, 48), transform: `translateY(${(1 - ease(f, 30, 48)) * 20}px)` }}>plugins.</div>
        <div style={{ fontSize: 66, fontWeight: 700, color: C.ink, opacity: ease(f, 40, 58), transform: `translateY(${(1 - ease(f, 40, 58)) * 20}px)` }}>
          Install in one click.
        </div>
      </div>

      {/* 聚焦卡片 */}
      <div
        style={{
          position: 'absolute',
          left: 1030,
          top: 330,
          width: 700,
          height: 420,
          borderRadius: 32,
          background: '#fff',
          boxShadow: '0 60px 140px rgba(30,30,70,0.25), 0 0 0 1px rgba(0,0,0,0.04)',
          transform: `perspective(1400px) translateZ(${(1 - feat) * -400}px) rotateY(${(1 - feat) * -20}deg)`,
          opacity: Math.min(1, feat * 1.5),
          padding: 40,
          boxSizing: 'border-box',
          fontFamily: F.sans,
          overflow: 'hidden',
        }}
      >
        <Shine at={106} dur={24} />
        <Shine at={DONE + 2} dur={22} />
        <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
          <div style={{ width: 96, height: 96, borderRadius: 26, background: '#f3f2ef', fontSize: 52, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>📸</div>
          <div>
            <div style={{ fontSize: 40, fontWeight: 800, color: C.ink }}>Moments Assistant</div>
            <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
              {['✦ Official', '⚡ No dependencies', 'Built-in UI'].map((t) => (
                <span key={t} style={{ fontSize: 16, padding: '5px 12px', borderRadius: 999, background: t.includes('Official') ? C.greenSoft : '#f3f2ef', color: t.includes('Official') ? C.green : '#52525b' }}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div style={{ fontSize: 23, color: '#52525b', lineHeight: 1.6, marginTop: 30 }}>
          Import → Pick → Grade → Lay out → Caption → Export
          <br />
          One flow, one post worth sharing.
        </div>
        <div
          style={{
            position: 'absolute',
            right: 40,
            bottom: 40,
            width: 220,
            height: 62,
            borderRadius: 999,
            background: installed ? C.green : C.ink,
            color: '#fff',
            fontSize: 22,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            transform: `scale(${1 - press * 0.06 + (installed ? 0.06 * (1 - popAt(f, DONE)) : 0)})`,
          }}
        >
          {f >= CLICK + 2 && !installed && (
            <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${prog * 100}%`, background: '#3f3f46' }} />
          )}
          <span style={{ position: 'relative' }}>{installed ? '✓ Installed' : f >= CLICK + 2 ? `Installing ${Math.round(prog * 100)}%` : '+ Install'}</span>
        </div>
      </div>
      <Shockwave x={320} y={450} at={70} size={520} color="rgba(123,77,255,0.7)" />
      <Burst x={320} y={450} at={70} count={22} radius={260} size={14} seed={41} />
      <Shockwave x={1580} y={679} at={CLICK} size={240} color="rgba(37,99,235,0.7)" />
      <Burst x={1580} y={679} at={DONE} count={20} radius={190} size={12} seed={42} colors={['#22C55E', '#FFC53D', '#22D3EE', '#7B4DFF']} sound={false} />
      <Confetti at={DONE} seed={43} count={110} />
      <Cursor x={cx} y={cy} press={press} opacity={ease(f, 94, 100) * (1 - ease(f, 165, 176))} />
      <Subtitle text="The plugin store has seventy-five plugins. One click to install, and they’re ready to go." />
    </AbsoluteFill>
  );
};
