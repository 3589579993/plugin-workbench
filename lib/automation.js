'use strict';
/**
 * 自动任务：到点、按间隔、文件夹来新文件、或打开工作台时，自动运行某个插件动作。
 * 规则存成一份 JSON；只记“哪个插件的哪个动作”，命令始终以插件清单为准。
 * 只在工作台开着时生效。本文件不依赖 Electron，可直接单测。
 */
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const MIN_MINUTES = 5, MAX_MINUTES = 7 * 24 * 60, MAX_QUEUE = 20;
const ON_TIME_MS = 2 * 60e3;                 // 晚于这个时间才算“错过”
const TEMP = /^(\.|~\$)|\.(part|crdownload|download|tmp|temp|ytdl)$/i;

function fail(message) { throw new Error(message); }

/** 校验并整理一条规则；不合法就抛出能直接给用户看的中文原因 */
function normalize(raw) {
  const r = raw && typeof raw === 'object' ? raw : fail('Invalid automation');
  if (typeof r.workspaceId !== 'string' || !r.workspaceId || typeof r.actionId !== 'string' || !r.actionId) fail('Choose a plugin action to run');
  const t = r.trigger || {};
  let trigger;
  if (t.type === 'daily') {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time || '')) fail('Enter a valid time');
    const days = [...new Set((Array.isArray(t.days) ? t.days : []).map(Number))].filter(d => d >= 0 && d <= 6 && Number.isInteger(d)).sort();
    if (!days.length) fail('Choose at least one day');
    trigger = { type: 'daily', time: t.time, days };
  } else if (t.type === 'interval') {
    const minutes = Number(t.minutes);
    if (!Number.isInteger(minutes) || minutes < MIN_MINUTES || minutes > MAX_MINUTES) fail(`The interval must be between ${MIN_MINUTES} minutes and 7 days`);
    trigger = { type: 'interval', minutes };
  } else if (t.type === 'folder') {
    if (typeof t.dir !== 'string' || !path.isAbsolute(t.dir)) fail('Choose a folder to watch');
    const list = Array.isArray(t.exts) ? t.exts : String(t.exts || '').split(/[\s,，、;；]+/);
    trigger = { type: 'folder', dir: t.dir, exts: [...new Set(list.map(e => String(e).trim().replace(/^\*?\./, '').toLowerCase()).filter(Boolean))] };
  } else if (t.type === 'start') trigger = { type: 'start' };
  else fail('Choose when to run');
  return {
    id: typeof r.id === 'string' && r.id ? r.id : randomUUID(),
    enabled: r.enabled !== false, workspaceId: r.workspaceId, actionId: r.actionId, trigger,
    input: String(r.input || '').trim().slice(0, 2000), notify: r.notify !== false, catchUp: r.catchUp !== false,
    since: Number(r.since) || 0, lastRun: Number(r.lastRun) || 0,
    lastStatus: typeof r.lastStatus === 'string' ? r.lastStatus : '', lastNote: String(r.lastNote || '').slice(0, 300)
  };
}

/** 从 now 往前 / 往后找最近的一个定时点；找不到返回 0 */
function dailyPoint(trigger, now, step) {
  const [h, m] = trigger.time.split(':').map(Number);
  for (let i = 0; i <= 7; i++) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i * step);
    d.setHours(h, m, 0, 0);
    if (trigger.days.includes(d.getDay()) && (step < 0 ? d.getTime() <= now : d.getTime() > now)) return d.getTime();
  }
  return 0;
}

function nextTime(rule, now) {
  if (!rule.enabled) return 0;
  if (rule.trigger.type === 'daily') return dailyPoint(rule.trigger, now, 1);
  if (rule.trigger.type === 'interval') return Math.max(rule.since, rule.lastRun) + rule.trigger.minutes * 60e3;
  return 0;
}

/**
 * launch(rule, { file }, onExit) → { ok } 或 { ok:false, busy?, error }
 * onExit({ code, stopped, tail }) 在动作结束时调用一次
 */
function createAutomation({ file, launch, describe = () => '', notify = () => {}, changed = () => {}, now = Date.now }) {
  let rules = [];
  let readable = true;
  const live = new Map();     // 规则 id -> { running, queue: [待处理文件 | null], seen, pending }
  const state = id => {
    if (!live.has(id)) live.set(id, { running: false, queue: [], seen: null, pending: new Map() });
    return live.get(id);
  };

  try {
    for (const r of JSON.parse(fs.readFileSync(file, 'utf8'))) {
      try { rules.push(normalize(r)); } catch (e) { console.warn('[自动任务无效，已跳过]', e.message); }
    }
  } catch (e) {
    if (e.code !== 'ENOENT') { readable = false; console.warn('[自动任务读取失败]', e.message); }
  }

  function save() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (!readable) { fs.copyFileSync(file, file + '.bak'); readable = true; }   // 坏文件先留底再覆盖
    fs.writeFileSync(file + '.tmp', JSON.stringify(rules, null, 2), 'utf8');
    fs.renameSync(file + '.tmp', file);
    changed();
  }
  function trySave() { try { save(); } catch (e) { console.warn('[自动任务保存失败]', e.message); changed(); } }

  function finish(rule, status, note) {
    const current = rules.find(r => r.id === rule.id);
    if (!current) return;                       // 运行途中被删掉了
    Object.assign(current, { lastStatus: status, lastNote: String(note || '').slice(0, 300) });
    trySave();
    if (current.notify && (status === 'ok' || status === 'fail')) {
      notify({ title: (status === 'ok' ? '✓ Automation finished: ' : '✗ Automation failed: ') + (describe(current) || 'Plugin action'), body: current.lastNote });
    }
  }

  /** 依次处理排队的触发；动作正忙就等下一轮 */
  function drain(rule) {
    const s = state(rule.id);
    if (s.running || !s.queue.length) return;
    const trigger = s.queue[0];
    s.running = true;
    let ended = false;
    const started = now();
    const onExit = r => {
      if (ended) return;
      ended = true;
      s.running = false;
      const note = [trigger ? path.basename(trigger) : '', r.tail].filter(Boolean).join(' · ');
      finish(rule, r.stopped ? 'stopped' : r.code === 0 ? 'ok' : 'fail', note);
      const latest = rules.find(x => x.id === rule.id);
      if (latest) setImmediate(() => drain(latest));
    };
    let res;
    try { res = launch(rule, { file: trigger }, onExit); } catch (e) { res = { ok: false, error: e.message }; }
    if (!res.ok && res.busy) { s.running = false; return; }
    s.queue.shift();
    Object.assign(rule, { lastRun: started });
    if (!res.ok) return onExit({ code: 1, tail: res.error });
    if (!ended) { Object.assign(rule, { lastStatus: 'running', lastNote: '' }); trySave(); }
  }

  function fire(rule, trigger = null) {
    const s = state(rule.id);
    if (trigger ? s.queue.length >= MAX_QUEUE : s.running || s.queue.length) return false;
    s.queue.push(trigger);
    drain(rule);
    return true;
  }

  /** 首次只记下已有的文件；之后新出现、且连续两次大小没变（说明写完了）的才触发 */
  function checkFolder(rule) {
    const s = state(rule.id);
    const { dir, exts } = rule.trigger;
    let names;
    try { names = fs.readdirSync(dir); } catch (e) {
      s.seen = null; s.pending.clear();
      const note = 'Cannot read folder: ' + dir;
      if (rule.lastStatus !== 'fail' || rule.lastNote !== note) { Object.assign(rule, { lastStatus: 'fail', lastNote: note }); trySave(); }
      return;
    }
    if (!s.seen) { s.seen = new Set(names); return; }
    const present = new Set(names);
    for (const n of s.seen) if (!present.has(n)) s.seen.delete(n);
    for (const n of s.pending.keys()) if (!present.has(n)) s.pending.delete(n);
    for (const name of names) {
      if (s.seen.has(name) || TEMP.test(name)) continue;
      if (exts.length && !exts.includes(path.extname(name).slice(1).toLowerCase())) { s.seen.add(name); continue; }
      let st;
      try { st = fs.statSync(path.join(dir, name)); } catch { continue; }
      if (!st.isFile()) { s.seen.add(name); continue; }
      const sig = st.size + ':' + st.mtimeMs;
      if (!st.size || s.pending.get(name) !== sig) { s.pending.set(name, sig); continue; }
      if (s.queue.length >= MAX_QUEUE) break;   // 排满了，留到后面再处理
      s.pending.delete(name);
      s.seen.add(name);
      fire(rule, path.join(dir, name));
    }
  }

  function tick() {
    const t = now();
    for (const rule of rules) {
      if (!rule.enabled) continue;
      drain(rule);
      const type = rule.trigger.type;
      if (type === 'folder') checkFolder(rule);
      else if (type === 'interval') { if (t >= nextTime(rule, t)) fire(rule); }
      else if (type === 'daily') {
        const due = dailyPoint(rule.trigger, t, -1);
        if (!due || due <= rule.since) continue;
        rule.since = due;                        // 这个时间点已处理，不会重复触发
        if (t - due <= ON_TIME_MS || rule.catchUp) { trySave(); fire(rule); }
        else { Object.assign(rule, { lastStatus: 'missed', lastNote: 'The workbench was closed at the scheduled time' }); trySave(); }
      }
    }
  }

  function rearm(rule) { live.delete(rule.id); rule.since = now(); }

  return {
    tick,
    /** 工作台启动时调用一次 */
    start() {
      for (const r of rules) if (r.lastStatus === 'running') Object.assign(r, { lastStatus: 'stopped', lastNote: 'Stopped when the workbench closed' });
      for (const r of rules) if (r.enabled && r.trigger.type === 'start') fire(r);
      tick();
    },
    list: () => rules.map(r => ({ ...r, trigger: { ...r.trigger }, next: nextTime(r, now()) })),
    save(raw) {
      const old = rules.find(r => r.id === (raw && raw.id));
      if (raw && raw.id && !old) throw new Error('This automation has been deleted');
      const rule = normalize({ ...raw, lastRun: old?.lastRun, lastStatus: old?.lastStatus, lastNote: old?.lastNote });
      const busy = old && state(old.id).running;
      const prev = rules;
      const keep = live.get(rule.id);
      rearm(rule);
      if (busy) { keep.queue = []; keep.seen = null; keep.pending.clear(); live.set(rule.id, keep); }
      rules = old ? rules.map(r => r === old ? rule : r) : [...rules, rule];
      try { save(); } catch (e) { rules = prev; throw e; }
      if (rule.enabled && rule.trigger.type === 'folder') checkFolder(rule);   // 马上记下已有文件
      return rule.id;
    },
    setEnabled(id, on) {
      const rule = rules.find(r => r.id === id);
      if (!rule) return;
      rule.enabled = !!on;
      const s = state(id);
      s.queue = []; s.seen = null; s.pending.clear();
      rule.since = now();
      save();
      if (rule.enabled && rule.trigger.type === 'folder') checkFolder(rule);
    },
    remove(id) { rules = rules.filter(r => r.id !== id); live.delete(id); save(); },
    /** 立即试跑一次（停用的也能试） */
    runNow(id) {
      const rule = rules.find(r => r.id === id);
      if (!rule) throw new Error('This automation has been deleted');
      if (!fire(rule)) throw new Error('It is already running; wait for it to finish');
      const s = state(id);
      if (!s.running && s.queue.length) { s.queue = []; throw new Error('This action is already running; wait for it to finish'); }
    }
  };
}
module.exports = { createAutomation, normalize, nextTime, dailyPoint };
