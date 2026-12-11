import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { TransitionPresentation, TransitionPresentationComponentProps } from '@remotion/transitions';

type ZoomProps = { strength?: number };

/** 镜头穿越：旧画面放大+模糊淡出，新画面由远及近、由虚到实 */
const ZoomBlur: React.FC<TransitionPresentationComponentProps<ZoomProps>> = ({
  children,
  presentationDirection,
  presentationProgress: p,
  passedProps,
}) => {
  const s = passedProps.strength ?? 1;
  const entering = presentationDirection === 'entering';
  const scale = entering ? 1.12 - 0.12 * p : 1 + 0.18 * s * p;
  const blur = entering ? (1 - p) * 24 : p * 24;
  const opacity = entering ? Math.min(1, p * 1.6) : 1 - p;
  return (
    <AbsoluteFill style={{ transform: `scale(${scale})`, filter: `blur(${blur}px)`, opacity }}>{children}</AbsoluteFill>
  );
};
export const zoomBlur = (props: ZoomProps = {}): TransitionPresentation<ZoomProps> => ({ component: ZoomBlur, props });

type CircleProps = { x?: number; y?: number };
/** 圆形展开（用于明暗场景切换） */
const CircleReveal: React.FC<TransitionPresentationComponentProps<CircleProps>> = ({
  children,
  presentationDirection,
  presentationProgress: p,
  passedProps,
}) => {
  if (presentationDirection === 'exiting') {
    return <AbsoluteFill style={{ transform: `scale(${1 + p * 0.06})`, filter: `blur(${p * 6}px)` }}>{children}</AbsoluteFill>;
  }
  const x = passedProps.x ?? 50, y = passedProps.y ?? 50;
  const r = p * 140;
  const rpx = (r / 100) * Math.sqrt((1920 * 1920 + 1080 * 1080) / 2);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `circle(${r}% at ${x}% ${y}%)` }}>{children}</AbsoluteFill>
      {/* 发光的圆环边缘 */}
      <div
        style={{
          position: 'absolute',
          left: (x / 100) * 1920 - rpx,
          top: (y / 100) * 1080 - rpx,
          width: rpx * 2,
          height: rpx * 2,
          borderRadius: '50%',
          border: '8px solid rgba(214,200,255,0.95)',
          boxShadow: '0 0 40px 10px rgba(123,77,255,0.75), 0 0 110px 24px rgba(226,69,143,0.45), inset 0 0 40px 6px rgba(123,77,255,0.6)',
          opacity: Math.sin(Math.PI * Math.min(1, p * 1.1)),
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};
export const circleReveal = (props: CircleProps = {}): TransitionPresentation<CircleProps> => ({ component: CircleReveal, props });

type PushProps = { dir?: 1 | -1 };
/** 视差推移：新画面带模糊从右侧推入，旧画面缩小后退 */
const ParallaxPush: React.FC<TransitionPresentationComponentProps<PushProps>> = ({
  children,
  presentationDirection,
  presentationProgress: p,
  passedProps,
}) => {
  const d = passedProps.dir ?? 1;
  if (presentationDirection === 'exiting') {
    return (
      <AbsoluteFill style={{ transform: `translateX(${-d * p * 30}%) scale(${1 - p * 0.12})`, opacity: 1 - p * 0.7, filter: `blur(${p * 8}px)` }}>
        {children}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill
      style={{
        transform: `translateX(${d * (1 - p) * 100}%)`,
        boxShadow: '-40px 0 80px rgba(0,0,0,0.18)',
        filter: `blur(${(1 - p) * 6}px)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
export const parallaxPush = (props: PushProps = {}): TransitionPresentation<PushProps> => ({ component: ParallaxPush, props });

type WhipProps = { dir?: 1 | -1 };
/** 甩镜：两个画面带强烈模糊和倾斜高速划过 */
const WhipPan: React.FC<TransitionPresentationComponentProps<WhipProps>> = ({ children, presentationDirection, presentationProgress: p, passedProps }) => {
  const d = passedProps.dir ?? 1;
  if (presentationDirection === 'exiting') {
    return (
      <AbsoluteFill style={{ transform: `translateX(${-d * p * 70}%) skewX(${d * p * 12}deg) scale(${1 - p * 0.05})`, filter: `blur(${p * 34}px)`, opacity: 1 - p * 0.4 }}>
        {children}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ transform: `translateX(${d * (1 - p) * 70}%) skewX(${d * (1 - p) * 12}deg)`, filter: `blur(${(1 - p) * 34}px)`, opacity: Math.min(1, p * 2.2) }}>
      {children}
    </AbsoluteFill>
  );
};
export const whipPan = (props: WhipProps = {}): TransitionPresentation<WhipProps> => ({ component: WhipPan, props });

type StripeProps = { dir?: 1 | -1 };
const STRIPES = ['#2F6BFF', '#7B4DFF', '#E2458F', '#FF8A3D'];
/** 彩色斜条擦除：一组彩色斜条扫过，新画面紧随其后 */
const StripeWipe: React.FC<TransitionPresentationComponentProps<StripeProps>> = ({ children, presentationDirection, presentationProgress: p, passedProps }) => {
  const d = passedProps.dir ?? 1;
  if (presentationDirection === 'exiting') {
    return <AbsoluteFill style={{ transform: `translateX(${-d * p * 8}%)` }}>{children}</AbsoluteFill>;
  }
  const poly = (edge: number) => {
    // edge: 斜边顶部的横坐标（%），斜边向左下倾斜 30%
    const pts = d > 0 ? `0% 0%, ${edge}% 0%, ${edge - 30}% 100%, 0% 100%` : `100% 0%, ${100 - edge}% 0%, ${130 - edge}% 100%, 100% 100%`;
    return `polygon(${pts})`;
  };
  const e = -20 + p * 175;
  return (
    <AbsoluteFill>
      {STRIPES.map((c, i) => (
        <AbsoluteFill key={c} style={{ background: c, clipPath: poly(e + (STRIPES.length - i) * 6) }} />
      ))}
      <AbsoluteFill style={{ clipPath: poly(e) }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
export const stripeWipe = (props: StripeProps = {}): TransitionPresentation<StripeProps> => ({ component: StripeWipe, props });

/** 闪白交叉溶解 */
const Flash: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({ children, presentationDirection, presentationProgress: p }) => {
  if (presentationDirection === 'exiting') {
    return <AbsoluteFill style={{ transform: `scale(${1 + p * 0.1})`, filter: `brightness(${1 + p * 1.5})` }}>{children}</AbsoluteFill>;
  }
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: p, transform: `scale(${1.08 - p * 0.08})` }}>{children}</AbsoluteFill>
      <AbsoluteFill style={{ background: '#fff', opacity: Math.sin(Math.PI * p) * 0.85, pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
};
export const flash = (): TransitionPresentation<Record<string, never>> => ({ component: Flash, props: {} });
