import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { AppIcon } from '../components/AppIcon';
import { Burst, Confetti, Shockwave, useBeat } from '../components/fx';
import { Headline, SoftBg, Subtitle, ease, usePop } from '../components/ui';
import { F } from '../theme';

const ORBIT = ['📸', '🧑‍💻', '🔌', '✏️', '🧰', '📄', '⬇️', '🎙️', '📝', '📰', '🧹', '🎵', '📋', '🔔'];

export const S10Outro: React.FC = () => {
  const f = useCurrentFrame();
  const pop = usePop(2, 10);
  const beat = useBeat();
  const sweep = interpolate(f, [34, 64], [-30, 130], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const orbitIn = ease(f, 0, 40);
  const end = ease(f, 128, 150);
  return (
    <AbsoluteFill>
      <SoftBg dark />
      {/* 环绕的插件 */}
      <AbsoluteFill>
        {ORBIT.map((e, i) => {
          const a = (i / ORBIT.length) * Math.PI * 2 + f / 70;
          const rx = 760 * (0.6 + orbitIn * 0.4), ry = 340 * (0.6 + orbitIn * 0.4);
          const depth = (Math.sin(a) + 1) / 2; // 0 远 1 近
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: 960 + Math.cos(a) * rx - 40,
                top: 520 + Math.sin(a) * ry - 40,
                width: 80,
                height: 80,
                borderRadius: 22,
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(255,255,255,0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 40,
                transform: `scale(${0.55 + depth * 0.6})`,
                opacity: orbitIn * (0.25 + depth * 0.6),
                filter: `blur(${(1 - depth) * 3}px)`,
                zIndex: Math.round(depth * 10),
              }}
            >
              {e}
            </div>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', zIndex: 20 }}>
        <div style={{ transform: `scale(${pop + beat * 0.05}) rotate(${(1 - Math.min(1, pop)) * 40}deg)`, marginTop: -120, filter: `drop-shadow(0 0 ${30 + beat * 40}px rgba(123,77,255,0.6))` }}>
          <AppIcon size={150} delay={2} />
        </div>
        <div
          style={{
            fontFamily: F.serif,
            fontSize: 130,
            fontWeight: 500,
            color: 'transparent',
            marginTop: 30,
            letterSpacing: '-0.02em',
            opacity: ease(f, 10, 30),
            filter: `blur(${(1 - ease(f, 10, 30)) * 16}px)`,
            transform: `scale(${0.85 + ease(f, 10, 30) * 0.15})`,
            backgroundImage: 'linear-gradient(100deg, #fff 0%, #fff 40%, #c9b8ff 47%, #ffffff 50%, #ffb3d9 53%, #fff 60%, #fff 100%)',
            backgroundSize: '300% 100%',
            backgroundPosition: `${100 - sweep * 0.77}% 0`,
            WebkitBackgroundClip: 'text',
          }}
        >
          Workbench
        </div>
        <Headline text="Your tools, " accent="one click away." delay={30} size={64} dark style={{ marginTop: 10 }} />
        <div style={{ marginTop: 36, fontFamily: F.sans, fontSize: 24, letterSpacing: '0.3em', color: 'rgba(255,255,255,0.5)', opacity: ease(f, 60, 80) }}>
          macOS · Windows · Linux
        </div>
      </AbsoluteFill>
      <Shockwave x={960} y={300} at={2} size={500} color="rgba(140,120,255,0.9)" />
      <Shockwave x={960} y={300} at={8} size={900} color="rgba(226,69,143,0.6)" dur={30} />
      <Burst x={960} y={300} at={3} count={26} radius={320} size={15} seed={101} volume={0.4} />
      {[
        [380, 280, 38],
        [1540, 250, 50],
        [1650, 700, 62],
        [270, 720, 74],
      ].map(([x, y, at], i) => (
        <Burst key={i} x={x} y={y} at={at} count={24} radius={170} size={9} dur={34} seed={110 + i} sound={false} />
      ))}
      <Confetti at={30} seed={102} count={120} dur={100} />
      <Subtitle dark text="Workbench. Your tools, one click away." />
      <AbsoluteFill style={{ background: '#000', opacity: end, zIndex: 50 }} />
    </AbsoluteFill>
  );
};
