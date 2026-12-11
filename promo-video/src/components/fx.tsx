import React, { createContext, useContext } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { BEAT, BEAT_OFFSET } from '../theme';

/** 当前场景在整片中的起点与时长（由 Promo 注入） */
export const SceneCtx = createContext({ start: 0, dur: 300 });
export const useScene = () => useContext(SceneCtx);

/** 节拍脉冲：每个拍点瞬间为 1，随后指数衰减；强拍（每两拍）更强 */
export const useBeat = () => {
  const f = useCurrentFrame();
  const { start } = useScene();
  const g = f + start - BEAT_OFFSET;
  const k = Math.floor(g / BEAT);
  const since = g - k * BEAT;
  const strong = k % 2 === 0 ? 1 : 0.6;
  return g < 0 ? 0 : Math.exp(-since / 4) * strong;
};

export const PALETTE = ['#2F6BFF', '#7B4DFF', '#E2458F', '#FF8A3D', '#22C55E', '#FFC53D', '#22D3EE'];

// 可复现的伪随机
const rand = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** 粒子迸发：点击、完成、弹出时使用 */
export const Burst: React.FC<{
  x: number;
  y: number;
  at: number;
  count?: number;
  radius?: number;
  size?: number;
  dur?: number;
  seed?: number;
  colors?: string[];
  emoji?: string[];
  /** 已不再发声，保留以兼容旧调用 */
  sound?: boolean;
  volume?: number;
}> = ({ x, y, at, count = 14, radius = 140, size = 12, dur = 26, seed = 1, colors = PALETTE, emoji, }) => {
  const f = useCurrentFrame();
  const p = (f - at) / dur;
  return (
    <>
      {p >= 0 && p <= 1 && (
        <div style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, zIndex: 120, pointerEvents: 'none' }}>
          {Array.from({ length: count }).map((_, i) => {
            const a = (i / count) * Math.PI * 2 + rand(seed * 31 + i) * 0.6;
            const r = radius * (0.6 + rand(seed * 17 + i) * 0.6);
            const e = 1 - Math.pow(1 - p, 3);
            const px = x + Math.cos(a) * r * e;
            const py = y + Math.sin(a) * r * e + p * p * 40;
            const s = size * (0.6 + rand(seed * 7 + i) * 0.8) * (1 - p * 0.6);
            const shape = i % 3;
            const col = colors[(i + seed) % colors.length];
            if (emoji) {
              return (
                <div key={i} style={{ position: 'absolute', left: px - s, top: py - s, fontSize: s * 2, opacity: 1 - p, transform: `rotate(${(rand(i) - 0.5) * 60 * p}deg)` }}>
                  {emoji[i % emoji.length]}
                </div>
              );
            }
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: px - s / 2,
                  top: py - s / 2,
                  width: shape === 2 ? s * 0.45 : s,
                  height: s,
                  borderRadius: shape === 0 ? '50%' : shape === 1 ? 3 : 2,
                  background: col,
                  opacity: 1 - p,
                  transform: `rotate(${a * 57 + p * 200}deg)`,
                  boxShadow: `0 0 ${s}px ${col}88`,
                }}
              />
            );
          })}
          {/* 中心闪光 */}
          <div
            style={{
              position: 'absolute',
              left: x - 60,
              top: y - 60,
              width: 120,
              height: 120,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 60%)',
              transform: `scale(${0.3 + p * 1.6})`,
              opacity: Math.max(0, 1 - p * 2.2),
            }}
          />
        </div>
      )}
    </>
  );
};

/** 彩带雨 */
export const Confetti: React.FC<{ at: number; count?: number; dur?: number; seed?: number; sound?: boolean; originY?: number }> = ({
  at,
  count = 90,
  dur = 80,
  seed = 3,
  originY = -40,
}) => {
  const f = useCurrentFrame();
  const t = f - at;
  return (
    <>
      {t >= 0 && t <= dur && (
        <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 130, overflow: 'hidden' }}>
          {Array.from({ length: count }).map((_, i) => {
            const r1 = rand(seed * 13 + i), r2 = rand(seed * 29 + i), r3 = rand(seed * 41 + i);
            const delay = r3 * 12;
            const tt = Math.max(0, t - delay);
            const x = r1 * 1920 + Math.sin(tt / 8 + i) * 30;
            const y = originY + tt * (9 + r2 * 9) + 0.05 * tt * tt;
            const rot = tt * (6 + r2 * 10) * (i % 2 ? 1 : -1);
            const flip = Math.abs(Math.cos(tt / (4 + r1 * 4)));
            const o = interpolate(t, [dur - 20, dur], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) * (t > delay ? 1 : 0);
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: x,
                  top: y,
                  width: 12 + r2 * 10,
                  height: 7 + r1 * 6,
                  background: PALETTE[i % PALETTE.length],
                  borderRadius: i % 4 === 0 ? '50%' : 2,
                  transform: `rotate(${rot}deg) scaleY(${flip})`,
                  opacity: o,
                }}
              />
            );
          })}
        </AbsoluteFill>
      )}
    </>
  );
};

/** 扫光：放在 overflow:hidden 的卡片里 */
export const Shine: React.FC<{ at: number; dur?: number; opacity?: number }> = ({ at, dur = 22, opacity = 0.75 }) => {
  const f = useCurrentFrame();
  const p = (f - at) / dur;
  if (p < 0 || p > 1) return null;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 'inherit', pointerEvents: 'none', zIndex: 5 }}>
      <div
        style={{
          position: 'absolute',
          top: '-50%',
          bottom: '-50%',
          width: '35%',
          left: `${-40 + p * 150}%`,
          transform: 'rotate(18deg)',
          background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,${opacity}) 50%, rgba(255,255,255,0) 100%)`,
        }}
      />
    </div>
  );
};

/** 冲击波光环 */
export const Shockwave: React.FC<{ x: number; y: number; at: number; color?: string; size?: number; dur?: number }> = ({
  x,
  y,
  at,
  color = 'rgba(123,77,255,0.8)',
  size = 300,
  dur = 22,
}) => {
  const f = useCurrentFrame();
  const p = (f - at) / dur;
  if (p < 0 || p > 1) return null;
  const e = 1 - Math.pow(1 - p, 3);
  return (
    <div
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        borderRadius: '50%',
        border: `${6 * (1 - p) + 1}px solid ${color}`,
        boxShadow: `0 0 30px ${color}`,
        transform: `scale(${0.1 + e})`,
        opacity: 1 - p,
        pointerEvents: 'none',
        zIndex: 110,
      }}
    />
  );
};

/** 漂浮粒子背景 */
export const Particles: React.FC<{ dark?: boolean; count?: number; seed?: number }> = ({ dark = false, count = 26, seed = 5 }) => {
  const f = useCurrentFrame();
  const beat = useBeat();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: count }).map((_, i) => {
        const r1 = rand(seed + i * 3), r2 = rand(seed + i * 7), r3 = rand(seed + i * 11);
        const speed = 0.4 + r2 * 0.9;
        const y = ((r1 * 1180 - f * speed) % 1180 + 1180) % 1180 - 50;
        const x = r3 * 1920 + Math.sin(f / 40 + i) * 26;
        const s = 4 + r2 * 9;
        const col = PALETTE[i % PALETTE.length];
        const plus = i % 5 === 0;
        return plus ? (
          <div key={i} style={{ position: 'absolute', left: x, top: y, color: col, fontSize: s * 2.6, fontWeight: 300, opacity: (dark ? 0.55 : 0.4) + beat * 0.3, transform: `rotate(${f * speed}deg) scale(${1 + beat * 0.25})`, lineHeight: 1 }}>
            +
          </div>
        ) : (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: s,
              height: s,
              borderRadius: '50%',
              background: col,
              opacity: (dark ? 0.5 : 0.28) + beat * 0.25,
              transform: `scale(${1 + beat * 0.35})`,
              boxShadow: dark ? `0 0 ${s * 2}px ${col}` : 'none',
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
