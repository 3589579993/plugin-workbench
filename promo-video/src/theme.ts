export const W = 1920;
export const H = 1080;
export const FPS = 30;

export const C = {
  bg: '#F6F5F2',
  bgDeep: '#EDEBE6',
  card: '#FFFFFF',
  ink: '#18181B',
  muted: '#71717A',
  line: 'rgba(24,24,27,0.08)',
  green: '#22A35A',
  greenSoft: '#E7F6EC',
  blue: '#2563EB',
  dark: '#0B0B0D',
  darkCard: '#18181B',
};

export const GRAD = 'linear-gradient(92deg,#2F6BFF 0%,#7B4DFF 45%,#E2458F 100%)';

export const F = {
  sans: '"SF Pro Display","PingFang SC","Helvetica Neue",system-ui,sans-serif',
  serif: '"Newsreader","Iowan Old Style","Songti SC",Georgia,serif',
  mono: '"SF Mono","JetBrains Mono",Menlo,monospace',
};

// 每一幕的时长（帧）：既容纳旁白，又让 (时长 - 转场) 是 30 帧（120 BPM 下两拍）的整数倍，
// 这样每个转场的中点都落在强拍上，与背景音乐同步
export const SCENES = [136, 196, 166, 196, 196, 226, 136, 196, 196, 166];
export const T = 16; // 转场重叠帧数
export const TOTAL = SCENES.reduce((a, b) => a + b, 0) - T * (SCENES.length - 1);
export const sceneStart = (i: number) =>
  SCENES.slice(0, i).reduce((a, b) => a + b, 0) - T * i;

// 背景音乐节拍：120 BPM，每拍 15 帧；第一个强拍在第 8 帧（转场中点）
export const BEAT = 15;
export const BEAT_OFFSET = 8;
