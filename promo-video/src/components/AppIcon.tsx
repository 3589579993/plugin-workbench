import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { GRAD } from '../theme';

/** 产品图标：四块插件拼成的工作台 */
export const AppIcon: React.FC<{ size?: number; delay?: number; glow?: boolean }> = ({ size = 180, delay = 0, glow = true }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tile = (i: number) => spring({ frame: f - delay - 6 - i * 4, fps, config: { damping: 12, mass: 0.6 } });
  const g = size * 0.09;
  const ts = (size - g * 3) / 2;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.26,
        background: GRAD,
        position: 'relative',
        boxShadow: glow ? `0 ${size * 0.15}px ${size * 0.5}px rgba(123,77,255,0.45), inset 0 2px 0 rgba(255,255,255,0.35)` : undefined,
      }}
    >
      {[0, 1, 2, 3].map((i) => {
        const p = tile(i);
        const x = g + (i % 2) * (ts + g);
        const y = g + Math.floor(i / 2) * (ts + g);
        const isPlus = i === 3;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: ts,
              height: ts,
              borderRadius: ts * 0.3,
              background: isPlus ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.95)',
              border: isPlus ? '2px dashed rgba(255,255,255,0.9)' : undefined,
              transform: `scale(${p}) rotate(${interpolate(p, [0, 1], [-30, 0])}deg)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontSize: ts * 0.6,
              fontWeight: 300,
              lineHeight: 1,
            }}
          >
            {isPlus ? '+' : ''}
          </div>
        );
      })}
    </div>
  );
};
