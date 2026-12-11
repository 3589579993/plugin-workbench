import React from 'react';
import { AbsoluteFill, Audio, Easing, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { SceneCtx } from './components/fx';
import { circleReveal, flash, stripeWipe, whipPan, zoomBlur } from './components/transitions';
import { S01Intro } from './scenes/S01Intro';
import { S02Manifest } from './scenes/S02Manifest';
import { S03Run } from './scenes/S03Run';
import { S04Home } from './scenes/S04Home';
import { S05Store } from './scenes/S05Store';
import { S06Pipeline } from './scenes/S06Pipeline';
import { S07Auto } from './scenes/S07Auto';
import { S08Pet } from './scenes/S08Pet';
import { S09Secure } from './scenes/S09Secure';
import { S10Outro } from './scenes/S10Outro';
import { SCENES, T, TOTAL, sceneStart } from './theme';

const SCENE_COMPONENTS = [S01Intro, S02Manifest, S03Run, S04Home, S05Store, S06Pipeline, S07Auto, S08Pet, S09Secure, S10Outro];

// 第 i 个转场连接第 i 幕和第 i+1 幕
const TRANSITIONS = [
  circleReveal({ x: 50, y: 42 }), // 开场 → 清单（暗 → 亮）
  whipPan(), // 清单 → 执行
  zoomBlur(), // 执行 → 首页
  stripeWipe(), // 首页（深色）→ 商店
  whipPan({ dir: -1 }), // 商店 → 流水线
  zoomBlur(), // 流水线 → 定时
  stripeWipe({ dir: -1 }), // 定时 → 桌宠
  circleReveal({ x: 74, y: 62 }), // 桌宠 → 安全（亮 → 暗）
  flash(), // 安全 → 结尾
];

const timing = linearTiming({ durationInFrames: T, easing: Easing.bezier(0.65, 0, 0.35, 1) });

// 镜头缓慢推近，让每一幕都在动
const Drift: React.FC<{ i: number; children: React.ReactNode }> = ({ i, children }) => {
  const f = useCurrentFrame();
  const p = f / SCENES[i];
  const dir = i % 2 ? 1 : -1;
  return (
    <AbsoluteFill style={{ transform: `scale(${1 + p * 0.035}) rotate(${dir * p * 0.35}deg)` }}>{children}</AbsoluteFill>
  );
};

const MUSIC = 0.2; // 背景音乐音量（整片唯一的声音）
const musicVolume = (f: number) => MUSIC * interpolate(f, [TOTAL - 20, TOTAL], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

export const Promo: React.FC = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <TransitionSeries>
      {SCENE_COMPONENTS.map((Scene, i) => (
        <React.Fragment key={i}>
          <TransitionSeries.Sequence durationInFrames={SCENES[i]}>
            <SceneCtx.Provider value={{ start: sceneStart(i), dur: SCENES[i] }}>
              <Drift i={i}>
                <Scene />
              </Drift>
            </SceneCtx.Provider>
          </TransitionSeries.Sequence>
          {i < TRANSITIONS.length && <TransitionSeries.Transition presentation={TRANSITIONS[i] as never} timing={timing} />}
        </React.Fragment>
      ))}
    </TransitionSeries>

    {/* 背景音乐：整片唯一的音轨，转场上升音与冲击音已混在音乐里，和画面同步 */}
    <Audio src={staticFile('audio/music.wav')} volume={musicVolume} />
  </AbsoluteFill>
);
