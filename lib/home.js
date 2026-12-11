'use strict';
/**
 * 个人首页的数据：名字、待办、任务记录与产物、足迹、桌宠、热榜、音乐、快捷动作。
 * 全部存在一份 home.json 里；不依赖 Electron，可直接单测。
 */
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const pets = require('./pet');
const { normalize: normalizeLayout } = require('../renderer/home-layout');
const { copyOf, cleanLines } = require('../renderer/simple-panel');

const MAX_INBOX = 200, MAX_HISTORY = 40, MAX_TODOS = 100, MAX_QUICK = 6, MAX_TRACKS = 2000, KEEP_DAYS = 400, MAX_USED = 200;
const HALF_LIFE = 30 * 24 * 3600e3;          // 常用程度每 30 天减半，久不用的会慢慢让位
const AUDIO = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.opus': 'audio/ogg' };
const HOT_SOURCES = [['weibo', 'Weibo'], ['zhihu', 'Zhihu'], ['bilibili-hot-search', 'Bilibili'], ['baidu', 'Baidu'], ['douyin', 'Douyin'], ['toutiao', 'Toutiao'],
  ['github-trending-today', 'GitHub'], ['sspai', 'SSPai'], ['ithome', 'ITHome']];
const HOT_URL = 'https://newsnow.busiyi.world/api/s?id=';      // 和 NewsNow 热榜插件同一个来源
const HOT_FRESH = 10 * 60e3;
/** 首页默认的快捷动作，装了哪个就用哪个 */
const PREFERRED = ['whisper-cpp:transcribe-zh', 'moments-agent:layout', 'pandoc:md-to-docx', 'yt-dlp:download-video', 'dev-panel:git-commit', 'czkawka:dup',
  'dev-panel:git-pull', 'singlefile:clip-url', 'czkawka:big', 'yt-dlp:download-audio', 'port-process:query-port', 'port-process:local-ip'];
/** 产物能接着交给谁：这些动作一开始都会要一个文件 */
const MEDIA = ['mp3', 'wav', 'm4a', 'flac', 'ogg', 'mp4', 'mov', 'mkv', 'webm'];
const NEXT = [
  { uid: 'whisper-cpp:transcribe-zh', label: 'Transcribe', exts: MEDIA }, { uid: 'whisper-cpp:transcribe-srt', label: 'Make subtitles', exts: MEDIA },
  { uid: 'whisper-cpp:transcribe-auto', label: 'Transcribe (auto language)', exts: MEDIA }, { uid: 'pandoc:md-to-epub', label: 'Convert to e-book', exts: ['md', 'txt'] },
  { uid: 'pandoc:md-to-docx', label: 'Convert to Word', exts: ['md', 'txt'] }, { uid: 'pandoc:md-to-html', label: 'Convert to web page', exts: ['md', 'txt'] },
  { uid: 'pandoc:docx-to-md', label: 'Convert to Markdown', exts: ['docx'] }
];
const text = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
const extOf = f => path.extname(f).slice(1).toLowerCase();

/** 从动作的输出里找出它新生成的文件（运行开始之后才出现或改动的） */
function findProduct(output, since) {
  const found = [];
  for (const line of cleanLines(output)) {
    const m = /(?:^|[\s："'“:「])((?:\/|[A-Za-z]:\\).+)$/.exec(line);
    if (!m) continue;
    let p = m[1];
    for (let i = 0; i < 12 && p.length > 3; i++) {
      p = p.replace(/[\s"'”」。，,;；)）]+$/, '');
      try { const s = fs.statSync(p); if (s.isFile() && s.ctimeMs >= since - 1500) found.push(p); break; } catch { /* 可能路径后面还跟着别的字，去掉一截再试 */ }
      const cut = p.search(/\s+\S*$/);
      if (cut < 1) break;
      p = p.slice(0, cut);
    }
  }
  return found.pop() || '';
}

function scanMusic(dir) {
  const out = [];
  (function walk(d, depth) {
    let list = [];
    try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }));
    for (const e of list) {
      if (out.length >= MAX_TRACKS) return;
      if (e.name.startsWith('.')) continue;
      if (e.isDirectory()) { if (depth < 4) walk(path.join(d, e.name), depth + 1); }
      else if (AUDIO[path.extname(e.name).toLowerCase()]) out.push(path.join(d, e.name));
    }
  })(dir, 0);
  return out;
}
function trackInfo(file, i) {
  const base = path.basename(file, path.extname(file)).replace(/^\d{1,3}[.\s、-]+(?=\S)/, '');
  const cut = base.indexOf(' - ');
  return { id: i, title: cut > 0 ? base.slice(cut + 3).trim() : base, artist: cut > 0 ? base.slice(0, cut).trim() : path.basename(path.dirname(file)) };
}

/** deps：file、find(wsId, uid)、workspaces()、fetch、changed()、username、now() */
function createHome({ file, find, workspaces, fetch, changed = () => {}, username = '', now = Date.now }) {
  let data, tracks = null;
  const live = new Map();                    // runId → 正在跑的任务
  const hotCache = new Map(), hotPending = new Map();

  (function load() {
    let raw = {};
    try { raw = JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch (e) {
      if (e.code !== 'ENOENT') { try { fs.copyFileSync(file, file + '.bak'); } catch { /* 备份不了也要能打开 */ } }
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {};
    const arr = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object');
    data = {
      name: text(raw.name, 16),
      todos: arr(raw.todos).filter(t => t.id && t.text).slice(0, MAX_TODOS),
      history: arr(raw.history).filter(t => t.id && t.title).slice(0, MAX_HISTORY),
      days: Object.fromEntries(Object.entries(raw.days && typeof raw.days === 'object' ? raw.days : {}).filter(([k, v]) => /^\d{4}-\d\d-\d\d$/.test(k) && v > 0).sort().slice(-KEEP_DAYS)),
      pet: pets.normalize(raw.pet, now()),
      hot: { source: HOT_SOURCES.some(s => s[0] === raw.hot?.source) ? raw.hot.source : 'weibo', block: (Array.isArray(raw.hot?.block) ? raw.hot.block : []).map(x => text(x, 20)).filter(Boolean).slice(0, 30) },
      music: { dir: typeof raw.music?.dir === 'string' ? raw.music.dir : '' },
      quick: Array.isArray(raw.quick) ? raw.quick.filter(x => typeof x === 'string').slice(0, MAX_QUICK) : null,
      layout: raw.layout ? normalizeLayout(raw.layout) : null,
      inbox: arr(raw.inbox).filter(x => x.id && typeof x.path === 'string' && path.isAbsolute(x.path)).slice(0, MAX_INBOX)
        .map(x => ({ id: String(x.id), path: x.path, at: Number(x.at) || 0, size: Number(x.size) || 0, last: text(x.last, 30) })),
      desk: { on: raw.desk?.on !== false, top: raw.desk?.top !== false, walk: raw.desk?.walk !== false, x: Number.isFinite(raw.desk?.x) ? raw.desk.x : null, y: Number.isFinite(raw.desk?.y) ? raw.desk.y : null },
      seen: Array.isArray(raw.seen) ? raw.seen.filter(x => typeof x === 'string').slice(0, 20) : [],
      used: {}
    };
    if (data.quick && !data.quick.length) data.quick = null;
    // 存储箱是后来加的：自己排过首页的人，也帮他放上一次（之后删掉就不再加）
    if (!data.seen.includes('inbox')) { if (data.layout && !data.layout.items.some(x => x.m === 'inbox')) data.layout.items.push({ m: 'inbox', s: 'S' }); data.seen.push('inbox'); }
    if (!data.seen.includes('pipes')) { if (data.layout && !data.layout.items.some(x => x.m === 'pipes')) data.layout.items.push({ m: 'pipes', s: 'W' }); data.seen.push('pipes'); }
    if (raw.used && typeof raw.used === 'object') {
      for (const [uid, u] of Object.entries(raw.used)) if (u && u.n > 0 && u.at > 0) data.used[uid] = { n: Number(u.n), at: Number(u.at) };
    } else for (const h of [...data.history].reverse()) use(h.uid, h.at);      // 老数据：先按做过的任务算
  })();
  function save() {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(data));
      fs.renameSync(file + '.tmp', file);
    } catch (e) { console.warn('Failed to save home data', e.message); }
  }
  const commit = () => { save(); changed(); };
  const todo = id => data.todos.find(t => t.id === id) || fail('This to-do no longer exists');
  function fail(m) { throw new Error(m); }
  const bump = n => { const k = pets.dayKey(now()); data.days[k] = Math.max(0, (data.days[k] || 0) + n); if (!data.days[k]) delete data.days[k]; };

  function allActions() {
    const out = [];
    for (const w of workspaces()) (w.actions || []).forEach((a, i) => {
      const uid = w.id + ':' + (a.id || i + '-' + (a.title || 'action'));
      if (a.available === false || copyOf(uid, a.title, a.mode).hidden) return;
      out.push({ uid, wsId: w.id, wsName: w.name, title: a.title, icon: a.icon || w.icon || '▶',
        skip: !!w.decor || (!!w.ui && a.mode === 'service') });   // 背景类、以及插件界面自己拉起的后台服务，不自动放上首页
    });
    return out;
  }
  function score(uid, t = now()) { const u = data.used[uid]; return u ? u.n * 0.5 ** (Math.max(0, t - u.at) / HALF_LIFE) : 0; }
  function use(uid, at = now()) {
    data.used[uid] = { n: score(uid, at) + 1, at };
    const keys = Object.keys(data.used);
    if (keys.length > MAX_USED) delete data.used[keys.sort((a, b) => score(a) - score(b)).find(k => k !== uid)];
  }
  /** 每个用过的插件出一个它最常用的动作，最常用的插件排最前 */
  function favorites(all) {
    const t = now(), plugins = new Map();
    for (const a of all) {
      const n = score(a.uid, t);
      if (!n || a.skip) continue;
      const p = plugins.get(a.wsId) || { total: 0, best: null, n: 0 };
      p.total += n;
      if (n > p.n) { p.best = a; p.n = n; }
      plugins.set(a.wsId, p);
    }
    return [...plugins.values()].sort((a, b) => b.total - a.total).map(p => p.best);
  }
  function quickList(all) {
    const by = new Map(all.map(a => [a.uid, a]));
    if (data.quick) return data.quick.map(u => by.get(u)).filter(Boolean);
    // 没自己选过：常用的在前，不够再用默认的补
    const list = favorites(all).slice(0, MAX_QUICK);
    const add = a => { if (a && list.length < MAX_QUICK && !list.includes(a)) list.push(a); };
    PREFERRED.forEach(u => add(by.get(u)));
    for (const a of all.filter(x => !x.skip)) { if (list.length >= MAX_QUICK) break; if (!list.some(x => x.wsId === a.wsId)) list.push(a); }
    return list.slice(0, MAX_QUICK);
  }
  /** 这个文件能交给哪些动作：上面的表，加上插件清单里写了 "accepts": ["mp4", …] 的动作 */
  function nextFor(f) {
    const ext = extOf(f), out = new Map();
    for (const n of NEXT) if (n.exts.includes(ext) && find(n.uid.split(':')[0], n.uid)) out.set(n.uid, n.label);
    for (const w of workspaces()) (w.actions || []).forEach((a, i) => {
      const uid = w.id + ':' + (a.id || i + '-' + (a.title || 'action'));
      if (a.available !== false && Array.isArray(a.accepts) && a.accepts.some(x => String(x).toLowerCase().replace(/^\./, '') === ext) && !out.has(uid)) out.set(uid, text(a.title, 30));
    });
    return [...out].map(([uid, label]) => ({ uid, label }));
  }
  const box = id => data.inbox.find(x => x.id === id) || fail('This file is no longer in the inbox');
  function boxFile(id) {
    const f = box(id).path;
    if (!fs.existsSync(f)) fail('The original file was moved or deleted');
    return f;
  }
  function entry(id) { return data.history.find(h => h.id === id && h.file) || fail('No such output'); }
  function product(id) {
    const f = entry(id).file;
    if (!fs.existsSync(f)) fail('The file was moved or deleted');
    return f;
  }
  function trackFiles() {
    if (!tracks) tracks = data.music.dir ? scanMusic(data.music.dir) : [];
    return tracks;
  }

  const api = {
    /** 主进程发往界面的事件都从这里过一遍，用来记录任务 */
    track(msg) {
      if (msg.type === 'started') {
        const wsId = msg.workspaceId || String(msg.actionId).split(':')[0];
        const hit = find(wsId, msg.actionId);
        if (!hit) return null;
        const copy = copyOf(msg.actionId, hit.action.title, hit.action.mode);
        if (copy.hidden) return null;
        live.set(msg.runId, { runId: msg.runId, uid: msg.actionId, wsId, wsName: hit.ws.name, title: hit.action.title, service: copy.kind === 'service', open: copy.kind === 'open', at: now(), out: '' });
        if (msg.auto) changed(); else { use(msg.actionId); commit(); }     // 自动任务跑的不算“用户常用”
      } else if (msg.type === 'output') {
        const t = live.get(msg.runId);
        if (t) t.out = (t.out + msg.text).slice(-20000);
      } else if (msg.type === 'exit') {
        const t = live.get(msg.runId);
        if (!t) return null;
        live.delete(msg.runId);
        const last = cleanLines(t.out).pop() || '';
        const cancelled = msg.stopped || /^\s*[（(]?(已取消|cancel)/i.test(last);
        // 打开网页、常驻服务、取消的，都不算“完成了一个任务”
        if (t.open || t.service || cancelled) { changed(); return null; }
        const ok = msg.code === 0;
        data.history = [{ id: randomUUID(), uid: t.uid, wsId: t.wsId, wsName: t.wsName, title: t.title, ok, at: now(), file: ok ? findProduct(t.out, t.at) : '' }, ...data.history].slice(0, MAX_HISTORY);
        let up = null;
        if (ok) { bump(1); up = pets.taskDone(data.pet, now()).up; }
        commit();
        return { ok, title: t.title, up };
      }
      return null;
    },
    state() {
      const all = allActions();
      return {
        name: data.name || username, todos: data.todos,
        running: [...live.values()].map(({ out, ...t }) => t).reverse(),
        history: data.history.map(({ file: f, ...h }) => ({ ...h, file: f ? path.basename(f) : '', gone: !!f && !fs.existsSync(f), next: f ? nextFor(f) : [] })),
        days: data.days, today: pets.dayKey(now()), pet: pets.view(data.pet, now()),
        hot: { ...data.hot, sources: HOT_SOURCES }, quick: quickList(all), quickAuto: !data.quick, quickMax: MAX_QUICK,
        layout: normalizeLayout(data.layout),
        music: { dir: data.music.dir, count: trackFiles().length },
        inbox: data.inbox.map(x => ({ id: x.id, name: path.basename(x.path), ext: extOf(x.path), size: x.size, at: x.at, last: x.last, gone: !fs.existsSync(x.path), next: nextFor(x.path) })),
        desk: { ...data.desk }
      };
    },
    visit() { const r = pets.visit(data.pet, now()); save(); return r; },
    actions: allActions,
    setLayout(v) { data.layout = normalizeLayout(v); commit(); },
    setName(v) { data.name = text(v, 16); commit(); },
    /** 打开内嵌网页不会产生任务，由界面告诉这里记一次 */
    used(uid) { if (allActions().some(a => a.uid === uid)) { use(uid); commit(); } },
    /** 传 null 或空列表 = 恢复成按常用自动排 */
    setQuick(list) {
      const ok = new Set(allActions().map(a => a.uid));
      data.quick = [...new Set(Array.isArray(list) ? list : [])].filter(u => ok.has(u)).slice(0, MAX_QUICK);
      if (!data.quick.length) data.quick = null;
      commit();
    },
    todoAdd({ text: t, due } = {}) {
      const body = text(t, 80) || fail('Type something first');
      if (data.todos.length >= MAX_TODOS) fail('Too many to-dos; clear some first');
      data.todos.push({ id: randomUUID(), text: body, due: /^\d{4}-\d\d-\d\d$/.test(due || '') ? due : '', done: false });
      commit();
    },
    todoToggle(id) {
      const t = todo(id);
      t.done = !t.done;
      let up = null;
      // 每条待办只奖励一次，来回勾选不会刷经验
      if (t.done && !t.paid) { t.paid = true; bump(1); up = pets.taskDone(data.pet, now()).up; }
      commit();
      return { ok: t.done, up };
    },
    todoRemove(id) { todo(id); data.todos = data.todos.filter(t => t.id !== id); commit(); },
    petFeed() { const r = pets.feed(data.pet, now()); commit(); return r; },
    petPat() { const r = pets.pat(data.pet, now()); commit(); return r; },
    petName(v) { data.pet.name = text(v, 12) || data.pet.name; commit(); },
    petDress({ kind, id }) { pets.dress(data.pet, kind, id); commit(); },
    product,
    /** 喂给存储箱：只记住文件在哪，不复制（大视频也不占双份空间） */
    inboxAdd(paths) {
      const added = [], skipped = [];
      for (const p of (Array.isArray(paths) ? paths : []).slice(0, 100)) {
        if (typeof p !== 'string' || !path.isAbsolute(p)) continue;
        let st = null;
        try { st = fs.statSync(p); } catch { /* 下面按找不到算 */ }
        if (!st || !st.isFile()) { skipped.push({ name: path.basename(p), why: st ? 'Folders cannot go in' : 'File not found' }); continue; }
        const old = data.inbox.find(x => x.path === p);
        data.inbox = data.inbox.filter(x => x !== old);
        const it = { id: old ? old.id : randomUUID(), path: p, at: now(), size: st.size, last: old ? old.last : '' };
        data.inbox.unshift(it); added.push(path.basename(p));
      }
      data.inbox = data.inbox.slice(0, MAX_INBOX);
      if (added.length) commit();
      return { added, skipped };
    },
    inboxRemove(id) { box(id); data.inbox = data.inbox.filter(x => x.id !== id); commit(); },
    /** 清掉原文件已经不在的 */
    inboxClean() { const n = data.inbox.length; data.inbox = data.inbox.filter(x => fs.existsSync(x.path)); if (n !== data.inbox.length) commit(); return n - data.inbox.length; },
    inboxFile: boxFile,
    /** 交给插件处理：只允许能处理这种文件的动作 */
    inboxNext({ id, uid }) {
      const f = boxFile(id), n = nextFor(f).find(x => x.uid === uid) || fail('This file cannot be handed to that action');
      box(id).last = n.label; commit();
      return { file: f, uid };
    },
    desk: () => ({ ...data.desk }),
    petLook: () => { const v = pets.view(data.pet, now()); return { name: v.name, kind: v.kind, food: v.food, walk: data.desk.walk }; },
    deskSet(v = {}) {
      for (const k of ['on', 'top', 'walk']) if (typeof v[k] === 'boolean') data.desk[k] = v[k];
      if (Number.isFinite(v.x) && Number.isFinite(v.y)) { data.desk.x = Math.round(v.x); data.desk.y = Math.round(v.y); }
      if (v.x !== undefined || v.y !== undefined) save(); else commit();
      return { ...data.desk };
    },
    /** 把产物交给下一个动作：只允许列表里的搭配 */
    nextStep({ id, uid }) {
      const f = product(id);
      if (!nextFor(f).some(n => n.uid === uid)) fail('This file cannot be handed to that action');
      return { file: f, uid };
    },
    hotSet({ source, block } = {}) {
      if (source !== undefined) { if (!HOT_SOURCES.some(s => s[0] === source)) fail('Unknown source'); data.hot.source = source; }
      if (block !== undefined) data.hot.block = [...new Set(String(block).split(/[\s,，、;；]+/).map(x => text(x, 20)).filter(Boolean))].slice(0, 30);
      commit();
    },
    async hotList(force) {
      const id = data.hot.source;
      let c = hotCache.get(id);
      let error = '';
      if (!c || now() - c.at > (force ? 5000 : HOT_FRESH)) {
        try {
          if (!hotPending.has(id)) hotPending.set(id, (async () => {
            const r = await fetch(HOT_URL + id, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(12000) });
            if (!r.ok) throw new Error('Server returned ' + r.status);
            const items = ((await r.json()).items || []).filter(x => x && x.title && /^https?:\/\//.test(x.url || ''))
              .map(x => ({ title: text(x.title, 120), url: x.url, info: text(x.extra?.info, 16) })).slice(0, 30);
            if (!items.length) throw new Error('No content');
            hotCache.set(id, { at: now(), items });
          })().finally(() => hotPending.delete(id)));
          await hotPending.get(id);
          c = hotCache.get(id);
        } catch (e) { error = e.message || 'Offline'; }
      }
      const block = data.hot.block.map(b => b.toLowerCase());
      return { source: id, at: c ? c.at : 0, error, items: (c ? c.items : []).filter(x => !block.some(b => x.title.toLowerCase().includes(b))) };
    },
    musicSet(dir) { data.music.dir = dir; tracks = null; const n = trackFiles().length; commit(); return n; },
    musicList() { tracks = null; return trackFiles().map(trackInfo); },
    musicFile(id) { return trackFiles()[id] || null; }
  };
  return api;
}

/** 音乐文件 → 支持拖动进度的响应 */
function audioResponse(file, range) {
  const { Readable } = require('node:stream');
  const type = AUDIO[path.extname(file || '').toLowerCase()];
  let size;
  try { size = type && fs.statSync(file).size; } catch { /* 文件没了 */ }
  if (!size) return new Response('not found', { status: 404 });
  let start = 0, end = size - 1;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(end, Number(m[2])); }
    else start = Math.max(0, size - Number(m[2]));
    if (start > end) return new Response('', { status: 416, headers: { 'content-range': 'bytes */' + size } });
  }
  return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), {
    status: m ? 206 : 200,
    headers: { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': String(end - start + 1), ...(m ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}) }
  });
}
module.exports = { createHome, findProduct, scanMusic, trackInfo, audioResponse };
