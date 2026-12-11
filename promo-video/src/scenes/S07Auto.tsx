import React from 'react';
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Burst, Shine, Shockwave, useBeat } from '../components/fx';
import { Headline, SoftBg, Subtitle, ease, popAt } from '../components/ui';
import { C, F, GRAD } from '../theme';

const RULES = [
  { e: '🔥', t: 'Fetch trending news', s: 'Daily 09:00', next: 'Next · tomorrow 09:00' },
  { e: '🔔', t: 'Watch a page for changes', s: 'Every 30 min', next: 'Next · in 12 min' },
  { e: '💾', t: 'Back up project folder', s: 'Weekdays 18:30', next: 'Next · Mon 18:30' },
];

export const S07Auto: React.FC = () => {
  const f = useCurrentFrame();
  const clockIn = popAt(f, 4, 6, 9);
  const beat = useBeat();
  const ding = f >= 62 ? 0.08 * Math.max(0, 1 - (f - 62) / 10) : 0;
  // 时针从 21:00 转到次日 09:00
  const hours = interpolate(f, [10, 62], [21, 33], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) });
  const hourDeg = (hours % 12) * 30;
  const minDeg = (hours % 1) * 360 + Math.floor(hours - 21) * 360;
  const toast = ease(f, 78, 96);
  const R = 210;
  return (
    <AbsoluteFill>
      <SoftBg hue={60} />
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 80 }}>
        <Headline text="Right on time. " accent="Every time." delay={2} size={80} />
      </AbsoluteFill>
      {/* 时钟 */}
      <div
        style={{
          position: 'absolute',
          left: 520 - R,
          top: 600 - R,
          width: R * 2,
          height: R * 2,
          borderRadius: '50%',
          background: 'linear-gradient(160deg,#ffffff,#f1f0ec)',
          boxShadow: '0 40px 90px rgba(30,30,60,0.16), inset 0 2px 0 #fff, 0 0 0 1px rgba(0,0,0,0.05)',
          transform: `scale(${clockIn + ding + beat * 0.015}) rotate(${(1 - Math.min(1, clockIn)) * -90}deg)`,
        }}
      >
        <svg width={R * 2} height={R * 2} style={{ position: 'absolute', inset: 0 }}>
          <defs>
            <linearGradient id="cg" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#2F6BFF" />
              <stop offset="1" stopColor="#E2458F" />
            </linearGradient>
          </defs>
          <circle cx={R} cy={R} r={R - 16} fill="none" stroke="url(#cg)" strokeWidth={6} strokeDasharray={2 * Math.PI * (R - 16)} strokeDashoffset={2 * Math.PI * (R - 16) * (1 - ease(f, 10, 62))} transform={`rotate(-90 ${R} ${R})`} strokeLinecap="round" />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i * 30 * Math.PI) / 180;
            return <line key={i} x1={R + Math.sin(a) * (R - 40)} y1={R - Math.cos(a) * (R - 40)} x2={R + Math.sin(a) * (R - 56)} y2={R - Math.cos(a) * (R - 56)} stroke="#a1a1aa" strokeWidth={i % 3 ? 3 : 6} strokeLinecap="round" />;
          })}
          <line x1={R} y1={R} x2={R + Math.sin((hourDeg * Math.PI) / 180) * 100} y2={R - Math.cos((hourDeg * Math.PI) / 180) * 100} stroke={C.ink} strokeWidth={12} strokeLinecap="round" />
          <line x1={R} y1={R} x2={R + Math.sin((minDeg * Math.PI) / 180) * 150} y2={R - Math.cos((minDeg * Math.PI) / 180) * 150} stroke={C.ink} strokeWidth={7} strokeLinecap="round" />
          <circle cx={R} cy={R} r={12} fill="#E2458F" />
        </svg>
        <div style={{ position: 'absolute', bottom: 92, width: '100%', textAlign: 'center', fontFamily: F.mono, fontSize: 30, fontWeight: 700, color: C.ink }}>
          {String(Math.floor(hours % 24)).padStart(2, '0')}:{String(Math.floor((hours % 1) * 60)).padStart(2, '0')}
        </div>
      </div>
      <Shockwave x={520} y={600} at={62} size={640} color="rgba(226,69,143,0.7)" />
      <Burst x={520} y={600} at={62} count={22} radius={300} size={14} seed={71} />
      {[0, 1, 2].map((i) => (
        <Burst key={i} x={1664} y={446 + i * 154} at={48 + i * 7} count={10} radius={90} size={9} seed={72 + i} colors={['#22C55E', '#FFC53D', '#22D3EE']} volume={0.2} />
      ))}
      {/* 规则列表 */}
      <div style={{ position: 'absolute', left: 860, top: 380, width: 880, display: 'flex', flexDirection: 'column', gap: 22 }}>
        {RULES.map((r, i) => {
          const p = popAt(f, 16 + i * 7, 6, 9);
          const on = f > 48 + i * 7;
          const knob = ease(f, 48 + i * 7, 56 + i * 7);
          return (
            <div
              key={i}
              style={{
                height: 132,
                borderRadius: 28,
                background: '#fff',
                boxShadow: '0 20px 50px rgba(30,30,60,0.10), 0 0 0 1px rgba(0,0,0,0.05)',
                display: 'flex',
                alignItems: 'center',
                gap: 24,
                padding: '0 34px',
                fontFamily: F.sans,
                transform: `translateX(${(1 - p) * 120}px)`,
                opacity: Math.min(1, p * 1.5),
              }}
            >
              <div style={{ fontSize: 46 }}>{r.e}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 30, fontWeight: 700, color: C.ink }}>{r.t}</div>
                <div style={{ display: 'flex', gap: 12, marginTop: 10, fontSize: 18 }}>
                  <span style={{ padding: '4px 12px', borderRadius: 999, background: '#f1f1ee', color: '#3f3f46', fontWeight: 600 }}>{r.s}</span>
                  <span style={{ color: on ? C.green : C.muted, padding: '4px 0' }}>{on ? r.next : 'Off'}</span>
                </div>
              </div>
              <div style={{ width: 84, height: 46, borderRadius: 999, background: on ? C.green : '#d4d4d8', position: 'relative', transition: 'none' }}>
                <div style={{ position: 'absolute', top: 5, left: 5 + knob * 38, width: 36, height: 36, borderRadius: '50%', background: '#fff', boxShadow: '0 2px 6px rgba(0,0,0,0.2)' }} />
              </div>
            </div>
          );
        })}
      </div>
      {/* 系统通知 */}
      <div
        style={{
          position: 'absolute',
          right: 60,
          top: 200,
          width: 560,
          borderRadius: 24,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          background: 'rgba(255,255,255,0.9)',
          backdropFilter: 'blur(20px)',
          boxShadow: '0 30px 70px rgba(30,30,60,0.2), 0 0 0 1px rgba(0,0,0,0.05)',
          padding: '20px 24px',
          display: 'flex',
          gap: 18,
          alignItems: 'center',
          fontFamily: F.sans,
          transform: `translateX(${(1 - toast) * 660}px)`,
        }}
      >
        <Shine at={94} dur={22} />
        <div style={{ width: 58, height: 58, borderRadius: 16, background: GRAD, color: '#fff', fontSize: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✓</div>
        <div>
          <div style={{ fontSize: 16, color: C.muted }}>Workbench · Automations · now</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: C.ink, marginTop: 4 }}>Trending news updated · 50 items</div>
        </div>
      </div>
      <Subtitle text="Scheduled tasks run right on time, so you don’t have to think about it." />
    </AbsoluteFill>
  );
};
