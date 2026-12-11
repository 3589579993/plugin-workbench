// 合成背景音乐（无外部素材）：node scripts/make-audio.mjs
// 背景音乐是 120 BPM 的轻快流行电子：四拍底鼓、反拍踩镲、拍手、律动贝斯、和弦铺底、琶音拨弦和钟琴旋律。
// 转场时间从 src/theme.ts 读取，每个转场前有上升音效、转场中点有冲击音，与画面同步。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'audio');
fs.mkdirSync(out, { recursive: true });

// ---------- 读取场景时长 ----------
const theme = fs.readFileSync(path.join(root, 'src', 'theme.ts'), 'utf8');
const SCENES = JSON.parse(theme.match(/export const SCENES = (\[[^\]]+\])/)[1]);
const T = Number(theme.match(/export const T = (\d+)/)[1]);
const BEAT_OFFSET = Number(theme.match(/export const BEAT_OFFSET = (\d+)/)[1]);
const FPS = 30;
const starts = SCENES.map((_, i) => SCENES.slice(0, i).reduce((a, b) => a + b, 0) - T * i);
const TOTAL = SCENES.reduce((a, b) => a + b, 0) - T * (SCENES.length - 1);
const hits = starts.slice(1).map((s) => (s + T / 2) / FPS); // 转场中点（秒）
const DUR = TOTAL / FPS + 0.5;
const N = Math.ceil(DUR * SR);

// ---------- 工具 ----------
function writeWav(file, L, R = L, targetPeak = 0.89) {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const g = peak > 0 ? targetPeak / peak : 1;
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), 46 + i * 4);
  }
  fs.writeFileSync(path.join(out, file), buf);
}
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const bus = () => [new Float32Array(N), new Float32Array(N)];

// 在 bus 上叠加一个事件：fn(t) 返回单声道采样，pan ∈ [-1,1]
function add(b, t0, dur, fn, gain = 1, pan = 0) {
  const s0 = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  for (let i = 0; i < n; i++) {
    const k = s0 + i; if (k < 0 || k >= N) continue;
    const v = fn(i / SR);
    b[0][k] += v * gl; b[1][k] += v * gr;
  }
}
// 一阶低通（就地）
function lowpass(b, fc) {
  const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
  for (const ch of b) { let y = 0; for (let i = 0; i < N; i++) { y += a * (ch[i] - y); ch[i] = y; } }
}
// 带通噪声发生器（状态可变滤波器）
function svf() {
  let low = 0, band = 0;
  return (x, fc, q = 0.5) => {
    const f = 2 * Math.sin((Math.PI * Math.min(fc, SR / 6)) / SR);
    low += f * band; const high = x - low - q * band; band += f * high;
    return { low, band, high };
  };
}

// ---------- 段落与节拍 ----------
const beat = 0.5; // 120 BPM
const off = BEAT_OFFSET / FPS;
const grooveStart = hits[0];               // 第一次转场后进入律动
const breakStart = hits[7];                // 安全一幕：去掉底鼓，留出呼吸
const breakEnd = hits[8];                  // 进入结尾，律动回归
const grooveEnd = TOTAL / FPS - 2.6;       // 最后一个和弦
const inGroove = (t) => t >= grooveStart - 0.01 && t < grooveEnd && !(t >= breakStart && t < breakEnd);

// 和弦：C – G – Am – F，每小节一个
const CHORDS = [
  { root: 36, notes: [60, 64, 67, 72] },
  { root: 43, notes: [59, 62, 67, 71] },
  { root: 45, notes: [57, 60, 64, 69] },
  { root: 41, notes: [57, 60, 65, 69] },
];
const chordAt = (t) => CHORDS[((Math.floor((t - off) / (beat * 4)) % 4) + 4) % 4];

const drums = bus(), bass = bus(), pad = bus(), pluck = bus(), bell = bus(), fx = bus();
const kickTimes = [];

// ---------- 鼓组 ----------
const nBeats = Math.ceil(DUR / beat) + 2;
for (let k = -1; k < nBeats; k++) {
  const t = off + k * beat;
  if (t < 0) continue;
  const groove = inGroove(t);
  const brk = t >= breakStart && t < breakEnd;
  if (groove) {
    kickTimes.push(t);
    let ph = 0;
    add(drums, t, 0.4, (x) => {
      ph += (2 * Math.PI * (48 + 120 * Math.exp(-x * 30))) / SR;
      return Math.sin(ph) * Math.exp(-x * 7.5) + rnd() * Math.exp(-x * 350) * 0.25;
    }, 0.95);
  }
  // 拍手：第 2、4 拍
  if ((groove || brk) && k % 2 === 1 && t >= grooveStart) {
    const f = svf();
    add(drums, t, 0.35, (x) => {
      const env = (x < 0.01 ? 1 : 0) + (x >= 0.011 && x < 0.021 ? 0.8 : 0) + (x >= 0.022 ? Math.exp(-(x - 0.022) * 16) : 0);
      return f(rnd(), 1400, 0.6).band * env;
    }, brk ? 0.25 : 0.42, 0.1);
  }
  // 踩镲：反拍开镲 + 16 分闭镲
  if (groove || brk) {
    const fo = svf();
    add(drums, t + beat / 2, 0.22, (x) => fo(rnd(), 9000, 0.4).high * Math.exp(-x * 13), 0.13, -0.25);
    for (const s of [0, 0.25, 0.75]) {
      const fc = svf();
      add(drums, t + beat * s, 0.05, (x) => fc(rnd(), 10000, 0.4).high * Math.exp(-x * 70), s === 0 ? 0.05 : 0.07, 0.3);
    }
  }
}

// ---------- 贝斯：反拍八分音符律动 ----------
for (let k = -1; k < nBeats; k++) {
  const t = off + k * beat;
  if (!inGroove(t)) continue;
  const f0 = midi(chordAt(t).root);
  for (const s of [0.5]) {
    let ph = 0;
    add(bass, t + beat * s, 0.24, (x) => {
      ph += (2 * Math.PI * f0) / SR;
      let v = 0; for (let h = 1; h <= 10; h++) v += Math.sin(ph * h) / h; // 锯齿
      return (v * 0.6 + Math.sin(ph * 0.5) * 0.0) * Math.min(1, x / 0.004) * Math.exp(-x * 6);
    }, 0.32);
  }
  // 强拍上的超低音
  let ph2 = 0;
  add(bass, t, 0.2, (x) => { ph2 += (2 * Math.PI * f0 * 0.5) / SR; return Math.sin(ph2) * Math.exp(-x * 9); }, 0.12);
}
lowpass(bass, 900);

// ---------- 和弦铺底：失谐锯齿 ----------
for (let bar = -1; bar * beat * 4 < DUR; bar++) {
  const t = off + bar * beat * 4;
  const len = beat * 4;
  if (t + len < 0) continue;
  const ch = chordAt(t + 0.01);
  const final = t >= grooveEnd - 0.01;
  if (final && t > grooveEnd + 0.1) continue;
  const intro = t < grooveStart - 0.01;
  const holdLen = final ? 3.2 : len;
  ch.notes.forEach((m, j) => {
    [-0.07, 0, 0.07].forEach((det, v) => {
      const f = midi(m) * Math.pow(2, det / 12);
      let ph = rnd() * 6;
      const H = intro ? 4 : 7;
      add(pad, t, holdLen + 0.4, (x) => {
        ph += (2 * Math.PI * f) / SR;
        let s = 0; for (let h = 1; h <= H; h++) s += Math.sin(ph * h) / h;
        const env = Math.min(1, x / (intro ? 0.6 : 0.04)) * (x > holdLen ? Math.max(0, 1 - (x - holdLen) / 0.4) : 1) * (final ? Math.exp(-x * 0.6) : 1);
        return s * env;
      }, 0.022, (v - 1) * 0.6 + (j - 1.5) * 0.1);
    });
  });
}
lowpass(pad, 2600);

// ---------- 琶音拨弦（带乒乓延迟） ----------
const ARP = [0, 1, 2, 3, 2, 1, 3, 2];
for (let k = 0; k * beat / 2 < DUR; k++) {
  const t = off + (k * beat) / 2;
  if (t < 0.4 || t >= grooveEnd) continue;
  const intro = t < grooveStart;
  if (intro && k % 2) continue;
  const ch = chordAt(t + 0.01);
  const m = ch.notes[ARP[k % 8]] + 12;
  const f = midi(m);
  add(pluck, t, 0.6, (x) => (Math.sin(2 * Math.PI * f * x) + 0.45 * Math.sin(4 * Math.PI * f * x) * Math.exp(-x * 12) + 0.2 * Math.sin(6 * Math.PI * f * x) * Math.exp(-x * 20)) * Math.exp(-x * 8) * Math.min(1, x / 0.002), k % 4 === 0 ? 0.11 : 0.08, k % 2 ? 0.3 : -0.3);
}
{
  // 乒乓延迟：3/8 拍
  const d = Math.floor(beat * 0.75 * SR), fb = 0.32;
  const [l, r] = pluck;
  for (let i = d; i < N; i++) { l[i] += r[i - d] * fb; r[i] += l[i - d] * fb; }
}

// ---------- 钟琴旋律钩子（4 小节一循环） ----------
const HOOK = [
  [[0, 79], [1, 76], [2, 72], [3, 76]],
  [[0, 74], [1, 71], [2, 74], [3, 79]],
  [[0, 76], [1, 72], [2, 69], [2.5, 72], [3, 76]],
  [[0, 77], [1, 72], [2, 69], [3, 74]],
];
for (let bar = 0; bar * beat * 4 < DUR; bar++) {
  const t0 = off + bar * beat * 4;
  if (t0 < grooveStart - 0.01 || t0 >= grooveEnd) continue;
  const phrase = HOOK[((bar % 4) + 4) % 4];
  for (const [b, m] of phrase) {
    const t = t0 + b * beat;
    const f = midi(m);
    add(bell, t, 1.4, (x) => (Math.sin(2 * Math.PI * f * x) + 0.35 * Math.sin(2 * Math.PI * f * 2.76 * x) * Math.exp(-x * 9) + 0.15 * Math.sin(2 * Math.PI * f * 5.4 * x) * Math.exp(-x * 16)) * Math.exp(-x * 3.2) * Math.min(1, x / 0.002), 0.07, 0.15);
  }
}

// ---------- 转场：上升音 + 冲击音 ----------
hits.forEach((h, i) => {
  const big = i === 0 || i === 8;
  const rise = big ? 1.0 : 0.5;
  const f = svf();
  add(fx, h - rise, rise, (x) => {
    const p = x / rise;
    return f(rnd(), 500 + 7000 * p * p, 0.35).band * p * p;
  }, big ? 0.45 : 0.28);
  // 冲击：镲片 + 低频
  const fc = svf();
  add(fx, h, 1.6, (x) => fc(rnd(), 7000, 0.5).high * Math.exp(-x * (big ? 2.4 : 4.5)), big ? 0.22 : 0.12);
  if (big) {
    let ph = 0;
    add(fx, h, 1.5, (x) => { ph += (2 * Math.PI * (38 + 50 * Math.exp(-x * 14))) / SR; return Math.sin(ph) * Math.exp(-x * 2.6); }, 0.55);
  }
});
// 结尾和弦上的镲片与低频
{
  const fc = svf(); let ph = 0;
  add(fx, grooveEnd, 3, (x) => fc(rnd(), 6500, 0.5).high * Math.exp(-x * 1.6), 0.2);
  add(fx, grooveEnd, 2.5, (x) => { ph += (2 * Math.PI * (40 + 50 * Math.exp(-x * 14))) / SR; return Math.sin(ph) * Math.exp(-x * 2); }, 0.5);
}

// ---------- 侧链压缩（底鼓让位） ----------
const duck = new Float32Array(N).fill(1);
for (const kt of kickTimes) {
  const s0 = Math.floor(kt * SR);
  for (let i = 0; i < SR * 0.45; i++) {
    const k = s0 + i; if (k >= N) break;
    duck[k] = Math.min(duck[k], 1 - 0.6 * Math.exp(-i / SR / 0.1));
  }
}

// ---------- 混音 ----------
const L = new Float32Array(N), R = new Float32Array(N);
const lv = { drums: 1, bass: 1, pad: 1, pluck: 0.9, bell: 0.75, fx: 0.9 };
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fade = Math.min(1, t / 0.3) * Math.min(1, Math.max(0, (DUR - t) / 0.8));
  const d = duck[i];
  const l = drums[0][i] * lv.drums + bass[0][i] * lv.bass * d + pad[0][i] * lv.pad * d + pluck[0][i] * lv.pluck + bell[0][i] * lv.bell + fx[0][i] * lv.fx;
  const r = drums[1][i] * lv.drums + bass[1][i] * lv.bass * d + pad[1][i] * lv.pad * d + pluck[1][i] * lv.pluck + bell[1][i] * lv.bell + fx[1][i] * lv.fx;
  // 柔和限幅
  L[i] = Math.tanh(l * 1.4) / 1.4 * fade;
  R[i] = Math.tanh(r * 1.4) / 1.4 * fade;
}
writeWav('music.wav', L, R);
console.log(`music.wav  ${DUR.toFixed(1)}s, hits at ${hits.map((h) => h.toFixed(2)).join(', ')}`);
