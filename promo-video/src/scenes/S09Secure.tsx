import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Burst, Shockwave, useBeat } from '../components/fx';
import { Headline, SoftBg, Subtitle, ease, popAt } from '../components/ui';
import { F } from '../theme';

const LAYERS = [
  { t: 'Renderer', sub: 'Sandboxed · no system access', chip: 'Origin check', c: '47,107,255' },
  { t: 'Preload bridge', sub: 'Exposes only a few safe APIs', chip: 'API allowlist', c: '123,77,255' },
  { t: 'Main process', sub: 'Runs only what the manifest says · auditable', chip: 'Manifest match', c: '226,69,143' },
];
const CX = 700;
const CY = 610;

export const S09Secure: React.FC = () => {
  const f = useCurrentFrame();
  const gap = interpolate(ease(f, 8, 56), [0, 1], [10, 150]);
  const spin = interpolate(f, [0, 180], [-48, -36]);
  const pk = interpolate(f, [70, 150], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const pz = interpolate(pk, [0, 1], [gap + 60, -gap]);
  const beat = useBeat();
  const scan = interpolate(f, [18, 66], [300, 900], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill>
      <SoftBg dark />
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 80 }}>
        <Headline text="Secure " accent="by design." delay={2} size={80} dark />
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: CX, top: CY, width: 0, height: 0 }}>
        <div style={{ position: 'absolute', transformStyle: 'preserve-3d', transform: `rotateX(58deg) rotateZ(${spin}deg)` }}>
          {LAYERS.map((l, i) => {
            const z = (1 - i) * gap;
            const appear = popAt(f, 4 + i * 6, 6, 9);
            const lit = pk > 0 && pk >= i / 3 && pk < (i + 1) / 3 + 0.1;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: -260,
                  top: -260,
                  width: 520,
                  height: 520,
                  borderRadius: 48,
                  transform: `translateZ(${z}px) scale(${appear})`,
                  background: `linear-gradient(135deg, rgba(${l.c},${lit ? 0.55 : 0.32}), rgba(${l.c},0.08))`,
                  border: `2px solid rgba(${l.c},${lit ? 1 : 0.6})`,
                  boxShadow: `0 0 ${(lit ? 120 : 50) + beat * 40}px rgba(${l.c},${lit ? 0.6 : 0.25 + beat * 0.15}), inset 0 0 60px rgba(255,255,255,0.05)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: F.sans,
                  fontSize: 46,
                  fontWeight: 800,
                  color: 'rgba(255,255,255,0.9)',
                }}
              >
                {i === 0 ? '🖥' : i === 1 ? '🛡' : '⚙︎'}
              </div>
            );
          })}
          {/* 数据包拖尾 */}
          {f >= 70 && f <= 156 &&
            [1, 2, 3, 4].map((k) => (
              <div
                key={k}
                style={{
                  position: 'absolute',
                  left: -16 + k * 1.5,
                  top: -16 + k * 1.5,
                  width: 32 - k * 3,
                  height: 32 - k * 3,
                  borderRadius: '50%',
                  background: 'rgba(190,170,255,0.9)',
                  opacity: 0.5 - k * 0.1,
                  transform: `translateZ(${pz + k * 22}px)`,
                  boxShadow: '0 0 20px 6px rgba(123,77,255,0.6)',
                }}
              />
            ))}
          {/* 请求数据包 */}
          {f >= 70 && f <= 156 && (
            <div
              style={{
                position: 'absolute',
                left: -22,
                top: -22,
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: '#fff',
                boxShadow: '0 0 40px 14px rgba(255,255,255,0.7), 0 0 90px 30px rgba(123,77,255,0.7)',
                transform: `translateZ(${pz}px)`,
              }}
            />
          )}
        </div>
      </div>
      {/* 扫描光线 */}
      {f >= 18 && f <= 70 && (
        <div
          style={{
            position: 'absolute',
            left: 260,
            width: 900,
            top: scan,
            height: 3,
            background: 'linear-gradient(90deg, transparent, #22D3EE, #fff, #22D3EE, transparent)',
            boxShadow: '0 0 24px 6px rgba(34,211,238,0.6)',
            opacity: Math.sin(((f - 18) / 52) * Math.PI),
          }}
        />
      )}
      {[0, 1, 2].map((i) => {
        const at = Math.round(70 + ((i + 0.6) / 3) * 80);
        const y = CY - (1 - i) * 150 * 0.85 - 30;
        return (
          <React.Fragment key={i}>
            <Shockwave x={1170} y={y} at={at} size={160} color="rgba(74,222,128,0.8)" />
            <Burst x={1170} y={y} at={at} count={10} radius={90} size={9} seed={90 + i} colors={['#4ade80', '#22D3EE', '#FFC53D']} volume={0.2} />
          </React.Fragment>
        );
      })}
      {/* 右侧标签 */}
      {LAYERS.map((l, i) => {
        const y = CY - (1 - i) * gap * 0.85;
        const o = ease(f, 30 + i * 8, 50 + i * 8);
        const pass = pk >= (i + 0.6) / 3;
        return (
          <div key={i} style={{ position: 'absolute', left: 1080, top: y - 50, opacity: o, transform: `translateX(${(1 - o) * 40}px)`, fontFamily: F.sans, display: 'flex', alignItems: 'center', gap: 30 }}>
            <div style={{ width: 90, height: 2, background: `linear-gradient(90deg, transparent, rgba(${l.c},1))` }} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <span style={{ fontSize: 38, fontWeight: 800, color: '#fff' }}>{l.t}</span>
                <span
                  style={{
                    fontSize: 18,
                    fontWeight: 700,
                    padding: '6px 14px',
                    borderRadius: 999,
                    background: pass ? 'rgba(34,197,94,0.18)' : 'rgba(255,255,255,0.08)',
                    color: pass ? '#4ade80' : 'rgba(255,255,255,0.5)',
                    transform: `scale(${pass ? 0.85 + 0.15 * popAt(f, Math.round(70 + ((i + 0.6) / 3) * 80)) : 1})`,
                  }}
                >
                  {l.chip} {pass ? '✓' : '…'}
                </span>
              </div>
              <div style={{ fontSize: 22, color: 'rgba(255,255,255,0.6)', marginTop: 8 }}>{l.sub}</div>
            </div>
          </div>
        );
      })}
      <div
        style={{
          position: 'absolute',
          left: 1200,
          top: 860,
          display: 'flex',
          gap: 12,
          fontFamily: F.mono,
          fontSize: 18,
          opacity: ease(f, 120, 140),
        }}
      >
        {['contextIsolation ✓', 'sandbox ✓', 'nodeIntegration ✗'].map((t) => (
          <span key={t} style={{ padding: '7px 14px', borderRadius: 10, background: 'rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.75)', border: '1px solid rgba(255,255,255,0.1)' }}>
            {t}
          </span>
        ))}
      </div>
      <Subtitle dark text="The interface runs in a sandbox, and every command can be audited. Secure by design." />
    </AbsoluteFill>
  );
};
