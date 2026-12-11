import React from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { C, F } from '../theme';
import { Particles, useBeat, useScene } from './fx';

/** 平滑进入（无回弹） */
export const useIn = (delay = 0, dur = 24) => {
  const f = useCurrentFrame();
  return interpolate(f - delay, [0, dur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
};

/** 弹性进入 */
export const usePop = (delay = 0, damping = 14, mass = 0.8) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: { damping, mass, stiffness: 140 } });
};

export const ease = (f: number, a: number, b: number, from = 0, to = 1) =>
  interpolate(f, [a, b], [from, to], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(0.65, 0, 0.35, 1),
  });

/** 标题：逐字弹跳入场 + 渐变流光 + 下划线 */
export const Headline: React.FC<{
  text: string;
  accent?: string;
  delay?: number;
  size?: number;
  dark?: boolean;
  style?: React.CSSProperties;
  align?: 'center' | 'left';
  underline?: boolean;
}> = ({ text, accent = '', delay = 0, size = 84, dark = false, style, align = 'center', underline = true }) => {
  const f = useCurrentFrame();
  const beat = useBeat();
  const head = [...text];
  const acc = [...accent];
  const charW = size * 0.56;
  const accW = Math.max(1, acc.length) * charW;
  const letter = (ch: string, i: number, accIdx: number) => {
    const p = popAt(f, delay + i * 1.3, 6.5, 10);
    const o = Math.min(1, Math.max(0, p * 2.2));
    return (
      <span
        key={i}
        style={{
          display: 'inline-block',
          opacity: o,
          filter: `blur(${Math.max(0, 1 - p) * 8}px)`,
          transform: `translateY(${(1 - p) * 64}px) scale(${0.4 + 0.6 * p}) rotate(${(1 - p) * -14}deg)`,
          transformOrigin: '50% 80%',
          ...(accIdx >= 0
            ? {
                backgroundImage: 'linear-gradient(90deg,#2F6BFF,#7B4DFF,#E2458F,#FF8A3D,#7B4DFF,#2F6BFF)',
                backgroundSize: `${accW * 1.6}px 100%`,
                backgroundRepeat: 'repeat-x',
                backgroundPosition: `${-accIdx * charW + f * 5}px 0`,
                WebkitBackgroundClip: 'text',
                color: 'transparent',
              }
            : {}),
        }}
      >
        {ch === ' ' ? '\u00A0' : ch}
      </span>
    );
  };
  const lineStart = delay + (head.length + acc.length) * 1.3 + 4;
  const draw = interpolate(f, [lineStart, lineStart + 16], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.65, 0, 0.35, 1) });
  return (
    <div
      style={{
        fontFamily: F.sans,
        fontSize: size,
        fontWeight: 800,
        letterSpacing: '-0.025em',
        color: dark ? '#fff' : C.ink,
        textAlign: align,
        lineHeight: 1.15,
        whiteSpace: 'nowrap',
        transform: `scale(${1 + beat * 0.012})`,
        ...style,
      }}
    >
      {head.map((ch, i) => letter(ch, i, -1))}
      <span style={{ position: 'relative', display: 'inline-block' }}>
        {acc.map((ch, j) => letter(ch, head.length + j, j))}
        {underline && acc.length > 0 && (
          <div
            style={{
              position: 'absolute',
              left: '3%',
              width: '94%',
              bottom: -size * 0.1,
              height: size * 0.075,
              borderRadius: size,
              background: 'linear-gradient(90deg,#2F6BFF,#7B4DFF,#E2458F,#FF8A3D)',
              transform: `scaleX(${draw}) skewX(-12deg)`,
              transformOrigin: '0% 50%',
              boxShadow: `0 4px 14px rgba(123,77,255,${0.35 * draw})`,
            }}
          />
        )}
      </span>
    </div>
  );
};

/** 底部字幕（旁白），默认在场景结束前淡出 */
export const Subtitle: React.FC<{ text: string; from?: number; to?: number; dark?: boolean }> = ({ text, from = 8, to, dark = false }) => {
  const f = useCurrentFrame();
  const { dur } = useScene();
  const end = to ?? dur - 4;
  const o = interpolate(f, [from, from + 10, end - 8, end], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 54, pointerEvents: 'none', zIndex: 140 }}>
      <div
        style={{
          opacity: o,
          transform: `translateY(${(1 - o) * 10}px) scale(${0.96 + o * 0.04})`,
          fontFamily: F.sans,
          fontSize: 30,
          fontWeight: 500,
          color: dark ? 'rgba(255,255,255,0.9)' : 'rgba(24,24,27,0.8)',
          padding: '12px 26px',
          borderRadius: 999,
          background: dark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.75)',
          backdropFilter: 'blur(12px)',
          border: `1px solid ${dark ? 'rgba(255,255,255,0.12)' : 'rgba(24,24,27,0.06)'}`,
          letterSpacing: '0.01em',
          boxShadow: dark ? 'none' : '0 8px 24px rgba(30,30,60,0.06)',
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

/** 背景：彩色光斑随节拍呼吸 + 点阵 + 漂浮粒子 */
export const SoftBg: React.FC<{ dark?: boolean; hue?: number; particles?: boolean }> = ({ dark = false, hue = 0, particles = true }) => {
  const f = useCurrentFrame();
  const beat = useBeat();
  const x = Math.sin(f / 45) * 90;
  const y = Math.cos(f / 55) * 60;
  const blobs = dark
    ? ['rgba(80,90,255,0.32)', 'rgba(226,69,143,0.22)', 'rgba(34,211,238,0.14)']
    : [`hsla(${220 + hue},95%,68%,0.26)`, `hsla(${310 + hue},90%,70%,0.22)`, `hsla(${30 + hue},95%,65%,0.16)`];
  const blob = (b: string, w: number, pos: React.CSSProperties, k: number) => (
    <div
      style={{
        position: 'absolute',
        width: w,
        height: w,
        borderRadius: '50%',
        background: `radial-gradient(circle, ${b} 0%, transparent 65%)`,
        transform: `scale(${1 + beat * 0.07 * k})`,
        ...pos,
      }}
    />
  );
  return (
    <AbsoluteFill style={{ background: dark ? C.dark : C.bg, overflow: 'hidden' }}>
      {blob(blobs[0], 1200, { left: -300 + x, top: -500 + y }, 1)}
      {blob(blobs[1], 1100, { right: -350 - x, bottom: -550 - y }, 0.8)}
      {blob(blobs[2], 800, { left: 760 + y, top: 500 - x * 0.6 }, 0.6)}
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${dark ? 'rgba(255,255,255,0.10)' : 'rgba(24,24,27,0.07)'} 1.6px, transparent 1.8px)`,
          backgroundSize: '38px 38px',
          backgroundPosition: `${f * 0.4}px ${f * 0.25}px`,
          WebkitMaskImage: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0) 70%)',
        }}
      />
      {particles && <Particles dark={dark} />}
    </AbsoluteFill>
  );
};

/** 鼠标指针 */
export const Cursor: React.FC<{ x: number; y: number; press?: number; opacity?: number }> = ({
  x,
  y,
  press = 0,
  opacity = 1,
}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      opacity,
      transform: `scale(${1 - press * 0.18})`,
      transformOrigin: '6px 4px',
      zIndex: 100,
      filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.25))',
    }}
  >
    <svg width="38" height="46" viewBox="0 0 38 46">
      <path d="M4 3 L4 37 L13 29 L19 43 L25 40 L19 27 L32 27 Z" fill="#111" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
    </svg>
  </div>
);

/** 点击涟漪 */
export const Ripple: React.FC<{ x: number; y: number; at: number; color?: string }> = ({ x, y, at, color = 'rgba(37,99,235,0.35)' }) => {
  const f = useCurrentFrame();
  const p = interpolate(f - at, [0, 18], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  if (f < at || p >= 1) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: x - 40,
        top: y - 40,
        width: 80,
        height: 80,
        borderRadius: '50%',
        border: `3px solid ${color}`,
        transform: `scale(${0.3 + p * 1.4})`,
        opacity: 1 - p,
        zIndex: 99,
      }}
    />
  );
};

/** 应用窗口外框（还原 Workbench 顶栏） */
export const AppWindow: React.FC<{
  width: number;
  height: number;
  dark?: boolean;
  active?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
  sidebar?: boolean;
}> = ({ width, height, dark = false, active = 'Home', children, style, sidebar = true }) => {
  const bg = dark ? '#111113' : '#FAFAF8';
  const text = dark ? '#F4F4F5' : C.ink;
  const line = dark ? 'rgba(255,255,255,0.08)' : C.line;
  const nav = ['Home', 'Plugin Store', 'Automations', 'Pipelines'];
  const icons = ['⌂', '▦', '◷', '⇢'];
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 26,
        background: bg,
        boxShadow: dark
          ? '0 50px 120px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.08)'
          : '0 50px 120px rgba(30,30,60,0.18), 0 0 0 1px rgba(0,0,0,0.05)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: F.sans,
        color: text,
        ...style,
      }}
    >
      <div style={{ height: 64, display: 'flex', alignItems: 'center', padding: '0 26px', borderBottom: `1px solid ${line}`, gap: 14, flex: 'none' }}>
        <div style={{ fontFamily: F.serif, fontSize: 28, fontWeight: 500 }}>Workbench</div>
        <div style={{ fontSize: 12, letterSpacing: '0.16em', color: C.muted }}>PLUGIN PLATFORM</div>
        <div style={{ flex: 1 }} />
        {['Search', 'Plugin Store 75', 'Decor', 'Refresh'].map((t) => (
          <div key={t} style={{ fontSize: 14, padding: '7px 15px', borderRadius: 999, border: `1px solid ${line}`, background: dark ? '#1c1c1f' : '#fff' }}>
            {t}
          </div>
        ))}
        <div style={{ display: 'flex', gap: 18, marginLeft: 14, color: C.muted, fontSize: 16 }}>
          <span>—</span>
          <span>☐</span>
          <span>✕</span>
        </div>
      </div>
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {sidebar && (
          <div style={{ width: 210, borderRight: `1px solid ${line}`, padding: 18, display: 'flex', flexDirection: 'column', gap: 10, flex: 'none' }}>
            {nav.map((n, i) => (
              <div
                key={n}
                style={{
                  padding: '11px 14px',
                  borderRadius: 12,
                  fontSize: 15,
                  fontWeight: 600,
                  display: 'flex',
                  gap: 10,
                  background: n === active ? (dark ? '#fff' : C.ink) : dark ? '#1a1a1d' : '#fff',
                  color: n === active ? (dark ? C.ink : '#fff') : text,
                  border: `1px solid ${line}`,
                }}
              >
                <span style={{ width: 16, textAlign: 'center' }}>{icons[i]}</span>
                {n}
              </div>
            ))}
            <div style={{ fontSize: 11, letterSpacing: '0.2em', color: C.muted, margin: '12px 4px 2px' }}>WORKSPACE</div>
            {['📸 Moments Assistant', '🧑‍💻 Developer Panel', '🔌 Port Manager', '🧹 Disk Cleanup'].map((n) => (
              <div key={n} style={{ fontSize: 14, padding: '8px 12px', color: dark ? '#d4d4d8' : '#3f3f46' }}>
                {n}
              </div>
            ))}
          </div>
        )}
        <div style={{ flex: 1, position: 'relative', minWidth: 0 }}>{children}</div>
      </div>
    </div>
  );
};

/** 玻璃卡片 */
export const Glass: React.FC<{ dark?: boolean; style?: React.CSSProperties; children?: React.ReactNode; title?: string }> = ({
  dark = false,
  style,
  children,
  title,
}) => (
  <div
    style={{
      borderRadius: 24,
      background: dark ? 'linear-gradient(160deg,#232327,#18181b)' : 'linear-gradient(160deg,#ffffff,#f7f7f5)',
      boxShadow: dark
        ? '0 20px 50px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.08), 0 0 0 1px rgba(255,255,255,0.06)'
        : '0 18px 44px rgba(40,40,70,0.10), inset 0 1px 0 #fff, 0 0 0 1px rgba(0,0,0,0.05)',
      padding: 22,
      color: dark ? '#f4f4f5' : C.ink,
      fontFamily: F.sans,
      position: 'relative',
      overflow: 'hidden',
      ...style,
    }}
  >
    {title && <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 14 }}>{title}</div>}
    {children}
  </div>
);

/** 截取打字机效果的文本 */
export const typed = (s: string, frame: number, start: number, cps = 1.2) => {
  const n = Math.max(0, Math.floor((frame - start) * cps));
  return [...s].slice(0, n).join('');
};

/** 弹性曲线（纯函数，可在循环中使用） */
export const popAt = (f: number, at: number, k = 7, w = 11) => {
  if (f < at) return 0;
  const t = (f - at) / 30;
  return 1 - Math.exp(-k * t) * Math.cos(w * t);
};
