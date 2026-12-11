import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { Burst, Particles, Shine, Shockwave, useBeat } from '../components/fx';
import { Cursor, Headline, Subtitle, ease, popAt } from '../components/ui';
import { C, F } from '../theme';

const PET = { x: 1230, y: 470, h: 380 };
const GRAB = 32;
const DROP = 82;
const CLICK = 122;

const lerpPath = (f: number, pts: [number, number, number][]) => {
  // pts: [frame, x, y]
  if (f <= pts[0][0]) return [pts[0][1], pts[0][2]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [f0, x0, y0] = pts[i], [f1, x1, y1] = pts[i + 1];
    if (f <= f1) {
      const t = (f - f0) / (f1 - f0);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e];
    }
  }
  const l = pts[pts.length - 1];
  return [l[1], l[2]];
};

export const S08Pet: React.FC = () => {
  const f = useCurrentFrame();
  const [cx, cy] = lerpPath(f, [
    [8, 760, 900],
    [28, 470, 640],
    [GRAB + 4, 470, 640],
    [DROP - 4, PET.x + 170, PET.y + 200],
    [DROP + 14, PET.x + 170, PET.y + 200],
    [CLICK - 6, 900, 548],
  ]);
  const holding = f >= GRAB && f < DROP;
  const press = (at: number) => (f >= at - 2 && f <= at + 5 ? 1 - Math.abs(f - at - 1) / 4 : 0);
  const eating = f >= DROP && f < DROP + 34;
  const happy = f >= CLICK + 4;
  const petImg = eating ? 'bear-eat' : happy ? 'bear-happy' : 'bear-normal';
  const squash = eating ? 1 + Math.sin((f - DROP) / 2.2) * 0.04 * Math.exp(-(f - DROP) / 20) : 1;
  const beat = useBeat();
  const bob = Math.sin(f / 8) * 6 - beat * 14;
  const menuP = f >= DROP + 14 && f < CLICK + 6 ? popAt(f, DROP + 14, 6, 9) : f >= CLICK + 6 ? 1 - ease(f, CLICK + 6, CLICK + 14) : 0;
  const bubble = f < DROP ? 'Hi! Drop a file on me' : f < CLICK ? 'Got it! What should I do?' : 'All done ✨ Transcript saved';
  const bubbleKey = f < DROP ? 0 : f < CLICK ? DROP : CLICK;
  const bP = popAt(f, bubbleKey + (bubbleKey === 0 ? 10 : 2), 6, 10);
  // 文件：被拖动时跟随鼠标，放下后被吸进桌宠
  const fileIn = ease(f, 4, 20);
  const suck = ease(f, DROP, DROP + 12);
  const fx = holding || f >= DROP ? cx - 70 : 400;
  const fy = holding || f >= DROP ? cy - 90 : 550;
  return (
    <AbsoluteFill>
      {/* 桌面壁纸 */}
      <AbsoluteFill style={{ background: 'linear-gradient(135deg,#e9e4ff 0%,#fbe7ef 45%,#ffeedd 100%)' }} />
      <div style={{ position: 'absolute', width: 900, height: 900, borderRadius: '50%', left: -200, top: 300, background: 'radial-gradient(circle,rgba(120,140,255,0.35),transparent 65%)' }} />
      <div style={{ position: 'absolute', width: 800, height: 800, borderRadius: '50%', right: -200, top: -200, background: 'radial-gradient(circle,rgba(255,150,190,0.35),transparent 65%)' }} />
      <Particles count={20} seed={9} />
      {/* 顶部菜单栏 */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 40, background: 'rgba(255,255,255,0.45)', backdropFilter: 'blur(20px)', display: 'flex', alignItems: 'center', padding: '0 26px', gap: 26, fontFamily: F.sans, fontSize: 17, color: C.ink }}>
        <b>Workbench</b>
        <span>File</span>
        <span>Edit</span>
        <span>View</span>
        <span style={{ marginLeft: 'auto' }}>Fri 9:30 PM</span>
      </div>
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 100 }}>
        <Headline text="Drop it on the pet. " accent="Done." delay={2} size={80} />
      </AbsoluteFill>

      {/* 文件 */}
      {f < DROP + 12 && (
        <div
          style={{
            position: 'absolute',
            left: fx,
            top: fy,
            width: 150,
            fontFamily: F.sans,
            textAlign: 'center',
            opacity: fileIn * (1 - suck),
            transform: `scale(${(holding ? 1.08 : 1) * (1 - suck * 0.8)}) rotate(${holding ? -6 : 0}deg)`,
            zIndex: 50,
            filter: holding ? 'drop-shadow(0 24px 30px rgba(0,0,0,0.25))' : 'drop-shadow(0 10px 16px rgba(0,0,0,0.12))',
          }}
        >
          <div style={{ width: 120, height: 150, margin: '0 auto', borderRadius: 14, background: '#fff', position: 'relative', overflow: 'hidden', boxShadow: '0 0 0 1px rgba(0,0,0,0.06)' }}>
            <div style={{ position: 'absolute', right: 0, top: 0, width: 34, height: 34, background: 'linear-gradient(225deg,#f6f5f2 50%,#e4e4e7 50%)' }} />
            <div style={{ position: 'absolute', left: 22, right: 22, top: 56, display: 'flex', gap: 5, alignItems: 'center', height: 40 }}>
              {[14, 28, 40, 22, 34, 18, 30, 12].map((h, i) => (
                <div key={i} style={{ flex: 1, height: h, borderRadius: 3, background: '#7B4DFF' }} />
              ))}
            </div>
            <div style={{ position: 'absolute', bottom: 12, width: '100%', fontSize: 14, fontWeight: 800, color: '#7B4DFF' }}>M4A</div>
          </div>
          <div style={{ fontSize: 18, marginTop: 10, color: C.ink, fontWeight: 600 }}>standup.m4a</div>
        </div>
      )}

      {/* 桌宠 */}
      <div style={{ position: 'absolute', left: PET.x, top: PET.y, width: 340, height: PET.h, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            width: 230,
            height: 30,
            borderRadius: '50%',
            background: 'rgba(60,40,90,0.15)',
            filter: 'blur(6px)',
          }}
        />
        <Img
          src={staticFile(`pets/${petImg}.webp`)}
          style={{
            height: PET.h,
            transform: `translateY(${bob}px) scale(${squash * (holding && f > DROP - 20 ? 1.04 : 1)})`,
            transformOrigin: '50% 100%',
            filter: 'drop-shadow(0 16px 20px rgba(0,0,0,0.15))',
          }}
        />
      </div>
      {/* 对话气泡 */}
      <div
        style={{
          position: 'absolute',
          left: PET.x + 170,
          top: PET.y - 60,
          transform: `translateX(-50%) scale(${bP})`,
          transformOrigin: '50% 100%',
          padding: '16px 28px',
          borderRadius: 999,
          background: '#fff',
          fontFamily: F.sans,
          fontSize: 26,
          fontWeight: 600,
          color: C.ink,
          whiteSpace: 'nowrap',
          boxShadow: '0 16px 40px rgba(30,30,60,0.15)',
        }}
      >
        {bubble}
      </div>
      {/* 处理菜单 */}
      {menuP > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: 700,
            top: 470,
            width: 470,
            borderRadius: 22,
            background: 'rgba(255,255,255,0.95)',
            boxShadow: '0 40px 90px rgba(30,30,60,0.22), 0 0 0 1px rgba(0,0,0,0.05)',
            padding: 12,
            fontFamily: F.sans,
            transform: `scale(${menuP})`,
            transformOrigin: '100% 0%',
            opacity: Math.min(1, menuP * 1.5),
            overflow: 'hidden',
          }}
        >
          <Shine at={DROP + 18} dur={22} />
          <div style={{ fontSize: 15, color: C.muted, padding: '8px 16px' }}>Hand to a plugin · standup.m4a</div>
          {[
            ['🎙️', 'Transcribe audio to text'],
            ['⚡', 'Build a pipeline for this file…'],
            ['📂', 'Show in folder'],
          ].map(([e, t], i) => (
            <div
              key={t}
              style={{
                display: 'flex',
                gap: 14,
                alignItems: 'center',
                padding: '14px 16px',
                borderRadius: 14,
                fontSize: 22,
                fontWeight: i === 0 ? 700 : 500,
                color: C.ink,
                background: i === 0 && f > CLICK - 14 ? (f >= CLICK ? 'rgba(37,99,235,0.2)' : 'rgba(37,99,235,0.09)') : 'transparent',
              }}
            >
              <span>{e}</span>
              {t}
            </div>
          ))}
        </div>
      )}
      {/* 完成提示 */}
      <div
        style={{
          position: 'absolute',
          left: 600,
          top: 640,
          fontFamily: F.sans,
          fontSize: 24,
          fontWeight: 700,
          color: C.green,
          padding: '14px 24px',
          borderRadius: 999,
          background: '#fff',
          boxShadow: '0 16px 40px rgba(30,30,60,0.12)',
          transform: `scale(${popAt(f, CLICK + 16)})`,
        }}
      >
        ✓ Saved: standup.txt (transcript)
      </div>
      <Shockwave x={PET.x + 170} y={PET.y + 200} at={DROP} size={420} color="rgba(226,69,143,0.7)" />
      <Burst x={PET.x + 170} y={PET.y + 160} at={DROP + 2} count={10} radius={220} size={22} seed={81} emoji={['💖', '✨', '💜', '⭐']} />
      <Shockwave x={900} y={548} at={CLICK} size={240} color="rgba(37,99,235,0.7)" />
      <Burst x={PET.x + 170} y={PET.y + 80} at={CLICK + 8} count={12} radius={240} size={24} seed={82} emoji={['🎉', '✨', '⭐', '💫']} />
      <Burst x={780} y={668} at={CLICK + 16} count={16} radius={170} size={11} seed={83} colors={['#22C55E', '#FFC53D', '#22D3EE', '#7B4DFF']} sound={false} />
      <Cursor x={cx} y={cy} press={Math.max(press(GRAB), press(CLICK), holding ? 0.5 : 0)} opacity={ease(f, 6, 12) * (1 - ease(f, 150, 162))} />
      <Subtitle text="A desk pet keeps you company. Drop a file on it, and a plugin takes care of the rest." />
    </AbsoluteFill>
  );
};
