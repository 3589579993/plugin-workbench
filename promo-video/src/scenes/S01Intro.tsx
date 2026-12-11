import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { AppIcon } from '../components/AppIcon';
import { Burst, Shockwave, useBeat } from '../components/fx';
import { SoftBg, Subtitle, ease, popAt, usePop } from '../components/ui';
import { F, GRAD } from '../theme';

export const S01Intro: React.FC = () => {
  const f = useCurrentFrame();
  const beat = useBeat();
  const pop = usePop(4, 11);
  const lift = ease(f, 34, 60);
  const word = 'Workbench';
  // 扫过字标的光带
  const sweep = interpolate(f, [70, 100], [-30, 130], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  // 标语字距从宽到窄
  const tag = ease(f, 70, 100);
  const spin = f * 0.6;
  return (
    <AbsoluteFill>
      <SoftBg dark />
      {/* 图标背后的旋转彩色光晕 */}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            position: 'absolute',
            width: 520,
            height: 520,
            borderRadius: '50%',
            background: 'conic-gradient(from 0deg, #2F6BFF, #7B4DFF, #E2458F, #FF8A3D, #22D3EE, #2F6BFF)',
            filter: 'blur(70px)',
            opacity: 0.45 * pop * (1 - lift * 0.4) + beat * 0.1,
            transform: `translateY(${-lift * 150}px) rotate(${spin}deg) scale(${0.8 + pop * 0.3 + beat * 0.05})`,
          }}
        />
      </AbsoluteFill>
      <Shockwave x={960} y={540} at={6} size={520} color="rgba(140,120,255,0.9)" dur={26} />
      <Shockwave x={960} y={540} at={12} size={820} color="rgba(226,69,143,0.7)" dur={30} />
      <Burst x={960} y={540} at={7} count={26} radius={300} size={16} seed={2} volume={0.4} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ transform: `translateY(${-lift * 150}px) scale(${pop * (1 - lift * 0.35)}) rotate(${(1 - Math.min(1, pop)) * -30}deg)` }}>
          <AppIcon size={200} delay={4} />
        </div>
        <div
          style={{
            position: 'absolute',
            top: 540 - 30,
            display: 'flex',
            fontFamily: F.serif,
            fontWeight: 500,
            fontSize: 150,
            color: '#fff',
            letterSpacing: '-0.02em',
          }}
        >
          {[...word].map((ch, i) => {
            const p = popAt(f, 40 + i * 2, 6.5, 10);
            return (
              <span
                key={i}
                style={{
                  opacity: Math.min(1, p * 2),
                  filter: `blur(${Math.max(0, 1 - p) * 12}px)`,
                  transform: `translateY(${(1 - p) * 80}px) scale(${0.5 + p * 0.5}) rotate(${(1 - p) * 20}deg)`,
                  display: 'inline-block',
                  backgroundImage: 'linear-gradient(100deg, #fff 0%, #fff 42%, #c9b8ff 47%, #ffffff 50%, #ffb3d9 53%, #fff 58%, #fff 100%)',
                  backgroundSize: '2100px 100%',
                  backgroundPosition: `${(sweep + 30) * 6.25 - 1200 - i * 78}px 0`,
                  WebkitBackgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                {ch}
              </span>
            );
          })}
        </div>
        <div
          style={{
            position: 'absolute',
            top: 740,
            fontFamily: F.sans,
            fontSize: 30,
            fontWeight: 600,
            letterSpacing: `${0.9 - tag * 0.58}em`,
            textTransform: 'uppercase',
            backgroundImage: GRAD,
            WebkitBackgroundClip: 'text',
            color: 'transparent',
            opacity: tag,
            filter: `blur(${(1 - tag) * 6}px)`,
          }}
        >
          The pluggable desktop workbench
        </div>
      </AbsoluteFill>
      <Subtitle dark text="This is Workbench. The pluggable desktop workbench." />
    </AbsoluteFill>
  );
};
