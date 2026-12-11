import React from 'react';
import { Composition } from 'remotion';
import { Promo } from './Promo';
import { FPS, H, TOTAL, W } from './theme';

export const RemotionRoot: React.FC = () => (
  <Composition id="WorkbenchPromo" component={Promo} durationInFrames={TOTAL} fps={FPS} width={W} height={H} />
);
