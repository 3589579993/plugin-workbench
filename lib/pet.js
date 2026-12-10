'use strict';
/**
 * 首页桌宠的养成规则（纯函数，不依赖 Electron）。
 * 完成任务得小鱼干和经验；喂食、摸摸涨状态；时间久了会饿、会想你，但不会生病或死掉。
 */
const HOUR = 3600e3, DAY = 24 * HOUR;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const num = (v, d) => (Number.isFinite(v) ? v : d);

/** 可以选的伙伴（卷卷组手工钩织，图片在 renderer/pets/<id>/），随便换 */
const KINDS = [
  { id: 'bear', name: '纽扣小熊' }, { id: 'hedgehog', name: '针线刺猬' }, { id: 'corgi', name: '袜套柯基' }, { id: 'spider', name: '线轴蜘蛛' },
  { id: 'sheep', name: '草莓绵羊' }, { id: 'seal', name: '蝴蝶结海豹' }, { id: 'koala', name: '口袋考拉' }, { id: 'octopus', name: '花边章鱼' },
  { id: 'snake', name: '卷尺小蛇' }, { id: 'dormouse', name: '茶杯睡鼠' }
].map(k => ({ ...k, level: 1 }));
/** 升级解锁的背景；level 是需要的等级 */
const SCENES = [
  { id: 'hill', name: 'Hills', level: 1 }, { id: 'sea', name: 'Seaside', level: 4 }, { id: 'snow', name: 'Snowy peaks', level: 6 }
];
const PAT_XP_PER_DAY = 10, MAX_FISH = 99;

/** 本地日期，如 2026-12-09 */
function dayKey(t) {
  const d = new Date(t), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
const prevDay = t => { const d = new Date(t); d.setHours(12); d.setDate(d.getDate() - 1); return dayKey(d); };
const needXp = level => 40 + level * 20;

function normalize(raw, now) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const p = {
    name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 12) : 'Mochi',
    level: clamp(Math.floor(num(r.level, 1)), 1, 999), xp: Math.max(0, num(r.xp, 0)),
    food: clamp(num(r.food, 80), 0, 100), mood: clamp(num(r.mood, 80), 0, 100),
    fish: clamp(Math.floor(num(r.fish, 3)), 0, MAX_FISH),
    at: Math.min(num(r.at, now), now), seen: num(r.seen, 0), streak: Math.max(0, Math.floor(num(r.streak, 0))), day: typeof r.day === 'string' ? r.day : '',
    patDay: typeof r.patDay === 'string' ? r.patDay : '', pats: num(r.pats, 0),
    kind: r.kind, scene: r.scene
  };
  // Legacy SVG outfits have no equivalent on crochet pets. Preserve the rest of the saved profile.
  if (!KINDS.some(k => k.id === p.kind)) p.kind = 'bear';
  if (!SCENES.some(s => s.id === p.scene && s.level <= p.level)) p.scene = 'hill';
  return p;
}

/** 按流逝的时间变饿、变寂寞，但都有底线 */
function settle(p, now) {
  const h = Math.max(0, now - p.at) / HOUR;
  if (p.food > 10) p.food = Math.max(10, p.food - h * 2);
  if (p.mood > 20) p.mood = Math.max(20, p.mood - h);
  p.at = now;
}
/** 加经验；返回升级后新解锁的东西 */
function gain(p, xp) {
  const from = p.level;
  p.xp += xp;
  while (p.xp >= needXp(p.level)) { p.xp -= needXp(p.level); p.level++; }
  return p.level > from ? { level: p.level, unlocked: SCENES.filter(x => x.level > from && x.level <= p.level).map(x => x.name) } : null;
}

/** 每天第一次打开：连续天数 +1，送小鱼干 */
function visit(p, now) {
  settle(p, now);
  const today = dayKey(now);
  const away = p.seen ? now - p.seen : 0;
  p.seen = now;
  if (p.day === today) return { say: '', up: null };
  p.streak = p.day === prevDay(now) ? p.streak + 1 : 1;
  const first = !p.day;
  p.day = today;
  p.fish = Math.min(MAX_FISH, p.fish + 2);
  const say = first ? 'Hi there, I am ' + p.name : away > 3 * DAY ? 'You are back! I slept for ages' : p.streak > 1 ? 'Day ' + p.streak + ' in a row together' : 'Nice to see you again';
  return { say: say + ', here are 2 fish snacks', up: gain(p, 10) };
}
function taskDone(p, now) {
  settle(p, now);
  p.fish = Math.min(MAX_FISH, p.fish + 1);
  p.mood = clamp(p.mood + 3, 0, 100);
  return { up: gain(p, 10) };
}
function feed(p, now) {
  settle(p, now);
  if (!p.fish) return { ok: false, say: 'Out of fish snacks; finish a task to earn one', up: null };
  if (p.food >= 97) return { ok: false, say: 'I am full, save it for later', up: null };
  p.fish--;
  p.food = clamp(p.food + 15, 0, 100);
  return { ok: true, say: 'Yummy!', up: gain(p, 5) };
}
function pat(p, now) {
  settle(p, now);
  p.mood = clamp(p.mood + 4, 0, 100);
  const today = dayKey(now);
  if (p.patDay !== today) { p.patDay = today; p.pats = 0; }
  return { ok: true, up: p.pats++ < PAT_XP_PER_DAY ? gain(p, 1) : null };
}
function dress(p, kind, id) {
  const item = (kind === 'kind' ? KINDS : kind === 'scene' ? SCENES : []).find(x => x.id === id);
  if (!item) throw new Error('No such pet or scene');
  if (item.level > p.level) throw new Error('Reach level ' + item.level + ' to use this');
  p[kind] = id;
}
/** 给界面看的样子 */
function view(p, now) {
  const q = { ...p };
  settle(q, now);
  return {
    name: q.name, level: q.level, xp: q.xp, need: needXp(q.level), food: Math.round(q.food), mood: Math.round(q.mood),
    fish: q.fish, streak: q.streak, kind: q.kind, scene: q.scene, kinds: KINDS, scenes: SCENES
  };
}
module.exports = { normalize, settle, visit, taskDone, feed, pat, dress, view, dayKey, needXp, KINDS, SCENES };
