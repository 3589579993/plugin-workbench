/**
 * 个人首页：问候、任务和产物、桌宠、热榜、快捷动作、音乐、足迹、自动任务。
 * 在 index.html 主脚本和 automation.js 之后加载，直接用它们的 workspaces / startAction / selectWorkspace 等。
 * 每个模块只重画自己的 .in，玻璃外壳（含波纹）不动。
 */
(function () {
  'use strict';
  const host = $('homeHost');
  const q = (s, r = host) => r.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mac = /Mac/.test(navigator.platform);
  const isHome = () => viewMode === 'home';
  const pref = { get(k) { try { return localStorage.getItem('home.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('home.' + k, v); } catch { /* 存不了就只在当前窗口有效 */ } } };
  const svg = p => `<svg class="ic" viewBox="0 0 20 20" aria-hidden="true">${p}</svg>`;
  const IC = {
    mic: '<rect x="7.5" y="2.5" width="5" height="9" rx="2.5"/><path d="M4.5 9.500a5.500 5.500 0 0 0 11 0M10 15v2.500"/>', img: '<rect x="2.500" y="3.500" width="15" height="13" rx="2.500"/><circle cx="7" cy="8" r="1.400"/><path d="m3 14 4-3.500 3 2.500 3.500-4 4 4.500"/>',
    doc: '<path d="M5 2.500h6.500l4 4v11H5zM11.500 2.500v4h4M7.700 10.500h5M7.700 13.500h5"/>', dl: '<path d="M10 3v9.500M6 9l4 4 4-4M3.500 16.500h13"/>', git: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="15" r="2"/><circle cx="14" cy="7" r="2"/><path d="M6 7v6M14 9c0 3-5 2-7.200 4.200"/>',
    clean: '<path d="M10 2.500 11.800 8l5.700 2-5.700 2L10 17.500 8.200 12l-5.700-2 5.700-2z"/>', find: '<circle cx="9" cy="9" r="5.500"/><path d="m13.200 13.200 3.800 3.800"/>', chk: '<path d="m4 10.500 4 4 8-9"/>', x: '<path d="M5.500 5.500l9 9M14.500 5.500l-9 9"/>', plus: '<path d="M10 4v12M4 10h12"/>',
    edit: '<path d="M4 16l.8-3.400L13.500 4l2.500 2.500-8.700 8.700z"/>', down: '<path d="m5.500 8 4.500 4.500L14.500 8"/>', list: '<path d="M4 6h12M4 10h12M4 14h8"/>', port: '<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c4 4 4 10 0 14-4-4-4-10 0-14z"/>',
    grid: '<rect x="3" y="3" width="6" height="6" rx="1.800"/><rect x="11" y="3" width="6" height="6" rx="1.800"/><rect x="3" y="11" width="6" height="6" rx="1.800"/><path d="M14 11.500v5M11.500 14h5"/>',
    moon: '<path d="M16.500 12A7 7 0 1 1 8 3.500a5.600 5.600 0 0 0 8.500 8.500z"/>', sun: '<circle cx="10" cy="10" r="3.600"/><path d="M10 1.800v2M10 16.200v2M1.800 10h2M16.200 10h2M4.200 4.200l1.400 1.400M14.400 14.400l1.400 1.400M15.800 4.200l-1.400 1.400M5.600 14.400l-1.400 1.400"/>',
    flow: '<circle cx="4" cy="10" r="2"/><circle cx="16" cy="4.500" r="2"/><circle cx="16" cy="15.500" r="2"/><path d="M6 10h3c2.200 0 2.200-5.500 5-5.500M9 10c2.200 0 2.200 5.500 5 5.500"/>', play: '<path d="M6.500 4.500v11l9-5.500z"/>',
    vid: '<rect x="2.500" y="4" width="15" height="12" rx="2.500"/><path d="M8.500 7.700v4.600l4-2.300z"/>'
  };
  /** 快捷动作的短名和线条图标；没收录的用插件自己的名字和图标 */
  const QUICK = {
    'whisper-cpp:transcribe-zh': ['Transcribe audio', 'mic'], 'moments-agent:layout': ['Photo layout', 'img'], 'pandoc:md-to-docx': ['Convert to Word', 'doc'], 'yt-dlp:download-video': ['Download video', 'dl'],
    'yt-dlp:download-audio': ['Download audio', 'dl'], 'dev-panel:git-commit': ['Commit code', 'git'], 'dev-panel:git-pull': ['Pull code', 'git'], 'czkawka:dup': ['Find duplicates', 'clean'], 'czkawka:big': ['Find large files', 'clean'],
    'singlefile:clip-url': ['Clip web page', 'doc'], 'port-process:query-port': ['Check port', 'port'], 'port-process:local-ip': ['Local IP', 'port']
  };

  let S = null, autos = [], hot = null, hotBusy = false, tab = pref.get('tab') || 'todo', toastTimer = null;

  async function call(op, arg) {
    const r = await window.wb.home(op, arg);
    if (!r.ok) throw new Error(r.error);
    return r.value;
  }
  function toast(text) {
    document.querySelector('.hm-toast')?.remove();
    clearTimeout(toastTimer);
    const t = document.createElement('div');
    t.className = 'hm-toast'; t.setAttribute('role', 'status'); t.textContent = text;
    document.body.appendChild(t);
    toastTimer = setTimeout(() => t.remove(), 3200);
  }
  const tryDo = async fn => { try { return await fn(); } catch (e) { toast(e.message); } };

  /* ── 布局 ── */
  host.innerHTML = '<div class="hi"><div><h2></h2><div class="sub"></div></div><div class="hr">' +
    `<button class="ask" type="button" data-a="palette">${svg(IC.find)}<span class="t">What do you want to do?</span><kbd>${mac ? '⌘K' : 'Ctrl K'}</kbd></button>` +
    `<button class="ask one" type="button" data-a="edit" title="Customize home" aria-label="Customize home">${svg(IC.grid)}</button><div class="tools"></div></div></div><div class="grid"></div>`;
  const board = window.HomeEdit.mount({
    host, grid: q('.grid'), tools: q('.tools'), el, btn, modal, esc, launch, isBusy: uid => !!runOf[uid],
    save: v => tryDo(async () => { await call('setLayout', v); S.layout = v; return true; }).then(ok => ok === true),
    redraw: () => { if (S) drawAll(); },
    calmFx() { leave(); for (const s of live) { s.x = s.y = s.vx = s.vy = 0; s.el.style.transform = ''; } live.clear(); if (shut) shut(); }
  });
  const box = m => q(`[data-m="${m}"]>.in`);
  const head = (t, right = '') => `<div class="wh"><h3>${t}</h3><div class="r">${right}</div></div>`;
  /** 内容没变就不重画，免得丢焦点、闪动 */
  const drawn = new WeakMap();
  function put(m, html) {
    const b = box(m);
    if (!b || (drawn.get(b) === html)) return false;
    drawn.set(b, html);
    const old = q('.rows', b), top = old ? old.scrollTop : 0, k = b.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    b.innerHTML = html;
    if (q('.rows', b)) q('.rows', b).scrollTop = top;
    if (k) [...b.querySelectorAll('[data-k]')].find(x => x.dataset.k === k)?.focus();
    return true;
  }

  /* ── 时间 ── */
  const p2 = n => String(n).padStart(2, '0');
  const dayKey = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const addDays = (d, n) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
  const clock = t => { const d = new Date(t); return d.getHours() + ':' + p2(d.getMinutes()); };
  const when = t => { const k = dayKey(new Date(t)), n = new Date(); return k === dayKey(n) ? clock(t) : k === dayKey(addDays(n, -1)) ? 'Yesterday' : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  const dueText = k => { const n = new Date(); return k === dayKey(n) ? 'Today' : k === dayKey(addDays(n, 1)) ? 'Tomorrow' : k === dayKey(addDays(n, -1)) ? 'Yesterday' : new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8))).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };

  /* ── 问候 ── */
  let hiSig = '';
  function drawHi() {
    const h = new Date().getHours();
    const word = h < 5 ? 'Up late' : h < 11 ? 'Good morning' : h < 13 ? 'Good afternoon' : h < 18 ? 'Good afternoon' : 'Good evening';
    const date = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', weekday: 'long' });
    const sig = word + date + S.name;
    if (sig === hiSig || q('.hi input')) return;
    hiSig = sig;
    q('.hi h2').innerHTML = svg(h < 5 || h > 17 ? IC.moon : IC.sun) + `<span>${word}, <button type="button" data-a="rename" title="Click to change your name">${esc(S.name || 'there')}</button></span>`;
    q('.hi .sub').textContent = date;
  }
  function rename(b) {
    const i = document.createElement('input');
    i.value = S.name; i.maxLength = 16; i.setAttribute('aria-label', 'Your name');
    b.replaceWith(i); i.select(); i.focus();
    let over = false;
    const end = keep => { if (over) return; over = true; hiSig = ''; const v = i.value.trim(); i.remove(); if (keep && v && v !== S.name) { S.name = v; tryDo(() => call('setName', v)); } drawHi(); };
    i.onblur = () => end(true);
    i.onkeydown = e => { if (e.isComposing) return; if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); };
  }

  /* ── 最近任务和产物 ── */
  const TABS = [['run', 'Running'], ['done', 'Done'], ['todo', 'To-do']];
  const row = (mark, title, sub, end, cls = '') => `<li class="${cls}">${mark}<div class="grow"><div class="t ell" title="${esc(title)}">${esc(title)}</div>${sub ? `<div class="sub ell">${sub}</div>` : ''}</div>${end}</li>`;
  const NONE = { run: 'Nothing is running right now', done: 'Finished tasks and files they made show up here', todo: 'No to-dos yet' };
  function taskRows(k) {
    if (k === 'run') return S.running.map(t => row(`<span class="tk ${t.service ? 'live' : 'run'}"></span>`, t.title, esc(t.wsName) + ' · ' + 'started ' + clock(t.at),
      `<button type="button" class="chip x" data-a="stop" data-v="${esc(t.runId)}">Stop</button><button type="button" class="chip" data-a="goto" data-v="${esc(t.wsId)}" data-k="g${esc(t.runId)}">View</button>`)).join('');
    if (k === 'done') return S.history.map(t => row(`<span class="tk ${t.ok ? 'ok' : 'bad'}">${svg(t.ok ? IC.chk : IC.x)}</span>`, t.title + (t.ok ? '' : ' (failed)'),
      esc([t.file, t.wsName].filter(Boolean).join(' · ')) + ' · ' + when(t.at),
      t.file && !t.gone ? `<button type="button" class="chip" data-a="product" data-v="${esc(t.id)}" data-k="p${esc(t.id)}" aria-haspopup="menu">Next step</button>`
        : `<button type="button" class="chip x" data-a="again" data-v="${esc(t.uid)}" data-k="p${esc(t.id)}">${t.ok ? 'Run again' : 'Retry'}</button>`)).join('');
    const list = [...S.todos].sort((a, b) => a.done - b.done || (a.due || '9').localeCompare(b.due || '9'));
    return list.map(t => row(`<button type="button" class="tk ${t.done ? 'ok' : ''}" data-a="check" data-v="${esc(t.id)}" data-k="c${esc(t.id)}" aria-pressed="${t.done}" aria-label="Done: ${esc(t.text)}">${svg(IC.chk)}</button>`, t.text,
      t.due ? `<span class="${!t.done && t.due < S.today ? 'late' : ''}">${dueText(t.due)}</span>` : '', `<button type="button" class="mini" data-a="drop" data-v="${esc(t.id)}" aria-label="Delete: ${esc(t.text)}">${svg(IC.x)}</button>`, 'todo' + (t.done ? ' ok' : ''))).join('');
  }
  function drawTasks() {
    if (!board.has('tasks')) return;
    const size = board.sizeOf('tasks');
    const form = `<form class="add"><input name="t" maxlength="80" placeholder="Add a to-do, press Enter to save" data-k="add" aria-label="To-do" autocomplete="off"><input name="d" type="date" aria-label="Due date"></form>`;
    const list = (k, none = NONE[k]) => { const r = taskRows(k); return r ? `<ul class="rows line">${r}</ul>` : `<div class="none">${none}</div>`; };
    let html;
    if (size === 'XL') html = head('Recent tasks and outputs') + `<div class="kan">${['todo', 'run', 'done'].map(k => `<section><h4>${TABS.find(t => t[0] === k)[1]}</h4>${list(k)}${k === 'todo' ? form : ''}</section>`).join('')}</div>`;
    else if (size === 'S') html = head('To-do', `<button type="button" class="mini" data-a="todoNew" data-k="tn" title="Add to-do" aria-label="Add to-do">${svg(IC.plus)}</button>`) + list('todo');
    else html = head('Recent tasks and outputs', `<div class="seg">${TABS.map(([k, t]) => `<button type="button" data-a="tab" data-v="${k}" data-k="tab${k}" aria-pressed="${k === tab}">${t}${k === 'run' && S.running.length ? ' ' + S.running.length : ''}</button>`).join('')}</div>`) +
      list(tab, tab === 'todo' ? 'No to-dos yet; add one below' : undefined) + (tab === 'todo' ? form : '');
    const f = q('.add', box('tasks')), keep = f && [f.t.value, f.d.value];
    if (put('tasks', html) && keep) {
      const g = q('.add', box('tasks'));
      if (g) { g.t.value = keep[0]; g.d.value = keep[1]; }
    }
  }
  function todoNew() {
    const t = el('input', 'hm-input', { type: 'text', maxLength: 80, placeholder: 'What needs doing' }), d = el('input', 'hm-input', { type: 'date' });
    t.setAttribute('aria-label', 'To-do'); d.setAttribute('aria-label', 'Due date');
    const ok = () => { if (t.value.trim()) tryDo(async () => { await call('todoAdd', { text: t.value, due: d.value }); m.close(); }); };
    const m = modal('Add to-do', [t, d], [el('span'), btn('Add', 'primary', ok)]);
    t.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) ok(); };
    t.focus();
  }
  function again(uid) {
    const t = taskInfo(uid);
    if (!t.a) return toast('This plugin was uninstalled');
    launch(uid);
  }
  function launch(uid) {
    const t = taskInfo(uid);
    if (!t.a) return toast('Action not found; click Refresh and try again');
    if (t.a.web) selectWorkspace(t.w.id);              // 内嵌网页要在插件自己的页面里看
    startAction(t.w, t.a, uid);
  }
  function productMenu(b, id) {
    const h = S.history.find(x => x.id === id);
    if (!h) return;
    const items = h.next.map(n => [n.label, () => tryDo(() => call('next', { id, uid: n.uid }))]);
    if (items.length) items.push(null);
    menu(b, [...items, ['Open file', () => tryDo(() => call('open', id))], ['Show in folder', () => tryDo(() => call('reveal', id))], ['Run again', () => again(h.uid)]]);
  }

  /* ── 快捷动作 ── */
  function drawQuick() {
    const btns = S.quick.map(a => { const [name, icon] = QUICK[a.uid] || [a.title.replace(/\s*[(（].*$/, ''), null];
      return `<button type="button" data-a="launch" data-v="${esc(a.uid)}" data-k="q${esc(a.uid)}" class="${S.running.some(r => r.uid === a.uid) ? 'busy' : ''}" title="${esc(a.wsName + ' · ' + a.title)}"><i>${icon ? svg(IC[icon]) : esc(a.icon)}</i><span class="ell">${esc(name)}</span></button>`; }).join('');
    put('quick', head('Quick actions', `<button type="button" class="mini" data-a="quickEdit" data-k="qe" title="Choose quick actions" aria-label="Choose quick actions">${svg(IC.edit)}</button>`) +
      (btns ? `<div class="qa">${btns}</div>` : '<div class="none">Install a few plugins from the store first</div>'));
  }
  async function quickEdit() {
    const all = await tryDo(() => call('actions'));
    if (!all) return;
    let picked = S.quick.map(a => a.uid);
    const find = el('input', 'hm-input', { placeholder: 'Search plugins or actions', type: 'text' }), list = el('div', 'hm-list'), tip = el('span', 'auto-intro');
    const saveQuick = v => tryDo(async () => { await call('setQuick', v); m.close(); });
    const auto = btn('Sort by usage', 'ghost', () => saveQuick(null));
    auto.disabled = S.quickAuto; auto.title = S.quickAuto ? 'Already sorted by how often you use them' : 'Stop pinning and show your most used plugins';
    const right = el('div', 'store-modal-foot-r');
    const m = modal('Choose quick actions', [find, list], [tip, right]);
    right.append(auto, btn('Save', 'primary', () => saveQuick(picked)));
    function draw() {
      const k = find.value.trim().toLowerCase();
      tip.textContent = `Selected ${picked.length} / ${S.quickMax}`;
      list.replaceChildren(...all.filter(a => (a.title + a.wsName).toLowerCase().includes(k)).sort((a, b) => picked.includes(b.uid) - picked.includes(a.uid)).map(a => {
        const on = picked.includes(a.uid), b = el('button', 'hm-pick', { type: 'button', disabled: !on && picked.length >= S.quickMax });
        b.setAttribute('aria-pressed', on);
        b.append(a.icon + ' ' + a.title, el('small', '', { textContent: on ? '✓ Selected' : a.wsName }));
        b.onclick = () => { picked = on ? picked.filter(u => u !== a.uid) : [...picked, a.uid]; const y = list.parentElement.scrollTop; draw(); list.parentElement.scrollTop = y; };
        return b;
      }));
    }
    find.oninput = draw; draw(); find.focus();
  }

  /* ── 自动任务 ── */
  // 流水线任务的 actionId 是流水线 id，不在插件动作里，要去流水线列表里找名字
  function autoName(r) {
    if (r.workspaceId === '@pipeline') {
      const p = ((window.Pipes && window.Pipes.list().items) || []).find(x => x.id === r.actionId);
      return p ? (p.icon || '⛓') + ' ' + p.name : 'Pipeline deleted';
    }
    const t = taskInfo(r.actionId);
    return t.a ? t.title : 'Plugin uninstalled';
  }
  function drawAuto() {
    const next = autos.filter(r => r.enabled && r.next).map(r => Math.max(r.next, Date.now())).sort((a, b) => a - b)[0];
    const rows = [...autos].sort((a, b) => b.enabled - a.enabled).map(r => { const name = autoName(r), cond = window.AutoTasks.triggerText(r.trigger);
      return `<li><span class="ell grow" title="${esc(name)}">${esc(name)}</span><span class="sub ell">${esc(cond)}</span><button type="button" class="sw" role="switch" data-a="auto" data-v="${esc(r.id)}" data-k="a${esc(r.id)}" aria-checked="${!!r.enabled}" aria-label="${esc(cond + ' ' + name)}"></button></li>`; }).join('');
    const n = autos.filter(r => r.enabled).length;
    put('auto', head('Automations', `<span class="sub">${next ? 'Next ' + (dayKey(new Date(next)) === dayKey(new Date()) ? '' : when(next) + ' ') + clock(next) : n ? n + ' enabled' : ''}</span><button type="button" class="mini" data-a="autoNew" data-k="an" title="New automation" aria-label="New automation">${svg(IC.plus)}</button>`) +
      (rows ? `<ul class="rows">${rows}</ul>` : '<div class="none">Let plugins work on a schedule<button type="button" class="chip" data-a="autoNew">New automation</button></div>'));
  }
  async function loadAutos() { const r = await window.wb.autoList(); if (r.ok) { autos = r.value; drawAuto(); } }

  /* ── 存储箱 ── 喂给桌宠的文件；只记位置，处理时交给对口的插件 */
  const KIND = [[/^(mp4|mov|mkv|webm|avi|m4v|flv)$/, 'Video', 'vid'], [/^(mp3|wav|m4a|flac|ogg|aac|opus|aiff?)$/, 'Audio', 'mic'], [/^(png|jpe?g|gif|webp|heic|bmp|svg)$/, 'Image', 'img']];
  const kindOf = ext => KIND.find(k => k[0].test(ext)) || [null, 'File', 'doc'];
  const bytes = n => n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : n >= 1e3 ? Math.round(n / 1e3) + ' KB' : n + ' B';
  function drawInbox() {
    if (!board.has('inbox')) return;
    const list = S.inbox, small = board.sizeOf('inbox') === 'S';
    const rows = list.map(x => {
      const k = kindOf(x.ext), sub = x.gone ? '<span class="late">Original file is gone</span>' : esc([bytes(x.size), when(x.at), x.last && 'Sent to: ' + x.last].filter(Boolean).join(' · '));
      return row(`<span class="fk ${k[2]}" title="${k[1]}">${svg(IC[k[2]])}</span>`, x.name, small ? '' : sub,
        `<button type="button" class="chip${x.gone ? ' x' : ''}" data-a="inboxGo" data-v="${esc(x.id)}" data-k="i${esc(x.id)}" aria-haspopup="menu">${x.gone ? 'Remove' : 'Process'}</button>`, x.gone ? 'gone' : '');
    }).join('');
    const name = esc(S.pet.name || 'Pet');
    put('inbox', head('Inbox', (list.length ? `<span class="sub num">${list.length}</span>` : '') + `<button type="button" class="mini" data-a="inboxPick" data-k="ip" title="Add files" aria-label="Add files">${svg(IC.plus)}</button>`) +
      (rows ? `<ul class="rows line">${rows}</ul>` : `<div class="none">${small ? 'Drop files on ' + name : `Drop files on ${name} on the desktop,<br>or drop them here`}<button type="button" class="chip" data-a="inboxPick">Choose files</button></div>`));
  }
  async function inboxMenu(b, id) {
    const x = S.inbox.find(i => i.id === id);
    if (!x) return;
    const fit = x.gone ? null : await window.wb.pipe('forInbox', id).then(r => r.ok ? r.value : null, () => null);
    const flows = fit ? [...fit.pipes.map(p => [(p.icon || '⛓') + ' ' + p.name, () => tryDo(async () => { if (await window.Pipes.run(p.id, fit.file)) toast('Pipeline “' + p.name + '” started'); })]),
      ['Build a pipeline for this file…', () => window.Pipes.open({ file: fit.file })]] : [];
    const out = () => tryDo(() => call('inboxRemove', id));
    if (x.gone) return menu(b, [['Remove from inbox', out], ['Clear missing files', () => tryDo(async () => toast('Cleared ' + await call('inboxClean')))]]);
    const next = x.next.map(n => [n.label, () => tryDo(async () => { await call('inboxNext', { id, uid: n.uid }); toast('Sent to “' + n.label + '”; watch progress under Running'); })]);
    menu(b, [...(next.length ? next : [['No plugin can handle it yet; check the store', () => openStore()]]), ...(flows.length ? [null, ...flows] : []), null,
      ['Open file', () => tryDo(() => call('inboxOpen', id))], ['Show in folder', () => tryDo(() => call('inboxReveal', id))], ['Remove from inbox', out]]);
  }
  const fed = r => { if (!r) return; if (r.added.length) { act('eat'); say('Ate ' + r.added.length + ' file(s)'); } toast(r.added.length ? 'Added to inbox: ' + (r.added.length === 1 ? r.added[0] : r.added.length + ' file(s)') + (r.skipped.length ? ' (' + r.skipped.length + ' could not be added: ' + r.skipped[0].why + ')' : '') : r.skipped[0]?.why || 'Nothing was added'); };
  const inboxPick = () => tryDo(async () => fed(await call('inboxPick')));
  /* 文件直接拖到存储箱模块上 */
  const dropBox = e => [...(e.dataTransfer?.types || [])].includes('Files') && e.target.closest?.('[data-m="inbox"]');
  host.addEventListener('dragover', e => { const w = dropBox(e); if (!w) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; w.classList.add('drop'); });
  host.addEventListener('dragleave', e => { const w = e.target.closest?.('[data-m="inbox"]'); if (w && !w.contains(e.relatedTarget)) w.classList.remove('drop'); });
  host.addEventListener('drop', e => {
    const w = dropBox(e);
    if (!w) return;
    e.preventDefault(); w.classList.remove('drop');
    const paths = [...e.dataTransfer.files].map(f => window.wb.pathOf(f)).filter(Boolean);
    tryDo(async () => fed(await call('inboxAdd', paths)));
  });

  /* ── 流水线 ── 常用的一键跑；正在跑的那条显示走到第几步 */
  function drawPipes() {
    if (!board.has('pipes') || !window.Pipes) return;
    const D = window.Pipes.list(), size = board.sizeOf('pipes'), T = t => D.types?.[t] || t;
    const live = D.runs.find(r => r.status === 'running'), last = !live && D.runs[0];
    const ready = D.items.filter(p => p.ready).concat(D.items.filter(p => !p.ready));
    const flowText = p => !p.ready ? 'Needs ' + [...new Set(p.steps.filter(s => s.missing).map(s => s.ref.split(':')[0]))].join(', ') || p.why : p.steps.length ? (p.input[0] ? T(p.input[0]) + ' → ' : '') + (p.output && p.output !== 'project' ? T(p.output) : p.steps.at(-1).label) + ' · ' + p.steps.length + ' steps' : '';
    const dots = r => r.steps.map(s => `<i class="pd ${s.status}" title="${esc(s.label)}"></i>`).join('');
    let right = '';
    if (live) { const i = live.steps.findIndex(s => s.status === 'run'); right = `<span class="sub ell">${esc(live.steps[i]?.label || 'Running')} · ${i + 1}/${live.steps.length}</span>`; }
    else if (last) right = last.status === 'ok' && last.steps.at(-1).product
      ? `<button type="button" class="chip" data-a="pipeResult" data-v="${esc(last.steps.at(-1).product)}" data-k="pr" title="${esc(last.name)}">Open last result</button>`
      : `<span class="sub ell${last.status === 'fail' ? ' late' : ''}">${last.status === 'fail' ? 'Last run stopped' : last.status === 'stopped' ? 'Last run stopped' : 'Last run done'}</span>`;
    right += `<button type="button" class="mini" data-a="pipeOpen" data-k="po" title="Open pipelines" aria-label="Open pipelines">${svg(IC.plus)}</button>`;
    const liveRow = live ? `<div class="pp-live" role="status"><span class="t ell">${esc(live.name)}</span><span class="pds">${dots(live)}</span><button type="button" class="chip" data-a="pipeOpen" data-k="pl">View</button></div>` : '';
    const n = size === 'W' ? 4 : size === 'L' ? 6 : size === 'M' ? (live ? 1 : 2) : (live ? 1 : 2);
    const list = ready.slice(0, n);
    let html;
    if (!list.length) html = '<div class="none">Chain plugins: download → transcribe → Word<button type="button" class="chip" data-a="pipeOpen">Build a pipeline</button></div>';
    else if (size === 'W') html = `<div class="pp-cards">${list.map(p => `<button type="button" class="pp-card${p.ready ? '' : ' off'}" data-a="pipeRun" data-v="${esc(p.id)}" data-k="p${esc(p.id)}" title="${esc(p.ready ? 'Run: ' + p.steps.map(s => s.label).join(' → ') : p.why)}"${p.ready ? '' : ' disabled'}><span class="pp-ic">${esc(p.icon || '⛓')}</span><span class="grow"><span class="t ell">${esc(p.name)}</span><span class="sub ell">${esc(p.running ? 'Running…' : flowText(p))}</span></span><span class="pp-go">${svg(IC.play)}</span></button>`).join('')}</div>`;
    else html = `<ul class="rows line">${list.map(p => row(`<span class="pp-ic">${esc(p.icon || '⛓')}</span>`, p.name, size === 'S' ? '' : esc(p.running ? 'Running…' : flowText(p)),
      `<button type="button" class="chip" data-a="pipeRun" data-v="${esc(p.id)}" data-k="p${esc(p.id)}"${p.ready && !p.running ? '' : ' disabled'}>Run</button>`)).join('')}</ul>`;
    put('pipes', head('Pipelines', right) + liveRow + html);
  }
  window.addEventListener('pipes-changed', () => { if (S) { drawPipes(); drawAuto(); } });
  const pipeRun = b => tryDo(async () => { if (await window.Pipes.run(b.dataset.v)) toast('Pipeline started; progress shows here'); });

  /* ── 足迹 ── */
  function drawHeat() {
    const W = board.sizeOf('heat') === 'S' ? 16 : 37, now = new Date(), back = (now.getDay() + 6) % 7;
    let out = '', sum = 0;
    for (let x = 0; x < W; x++) for (let y = 0; y < 7; y++) {
      const ago = (W - 1 - x) * 7 + back - y;
      if (ago < 0) continue;
      const d = addDays(now, -ago), n = S.days[dayKey(d)] || 0;
      sum += n;
      out += `<rect x="${x * 13}" y="${y * 13}" width="10.6" height="10.6" rx="2.6" fill="${n ? `var(--hm-h${n > 6 ? 4 : n > 3 ? 3 : n > 1 ? 2 : 1})` : 'var(--hm-key)'}"><title>${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${n ? n + ' task(s) done' : 'nothing'}</title></rect>`;
    }
    put('heat', head('Footprints', `<span class="sub num">${sum ? 'Finished ' + sum + ' task(s)' : 'Finish tasks to leave footprints'}</span>`) + `<svg viewBox="0 0 ${W * 13 - 2.4} 88.6" preserveAspectRatio="xMinYMid meet" role="img" aria-label="Last ${W} weeks: finished ${sum} task(s)">${out}</svg>`);
  }

  /* ── 热榜 ── */
  function drawHot() {
    const name = (S.hot.sources.find(s => s[0] === S.hot.source) || [])[1];
    const pick = `<button type="button" class="chip" data-a="hotMenu" data-k="hm" aria-haspopup="menu">${esc(name)}</button>`;
    const ok = hot && hot.source === S.hot.source;
    const body = ok && hot.items.length ? `<ol class="rows hot">${hot.items.map((x, i) => `<li><button type="button" data-a="link" data-v="${esc(x.url)}" title="${esc(x.title + (x.info ? ' (' + x.info + ')' : ''))}"><span class="n num">${i + 1}</span><span class="t ell grow">${esc(x.title)}</span></button></li>`).join('')}</ol>`
      : ok && !hotBusy ? `<div class="none">${hot.error ? 'Trending is offline for now' : 'Everything was hidden by blocked words'}<button type="button" class="chip" data-a="hotReload">Retry</button></div>` : '<div class="none">Loading trending…</div>';
    put('hot', head('Trending today', pick) + body);
  }
  async function loadHot(force) {
    const want = S.hot.source;
    hotBusy = true; drawHot();
    const r = await tryDo(() => call('hotList', force));
    if (want !== S.hot.source) return;                  // 期间又换了平台
    hotBusy = false;
    hot = r || { source: want, items: [], error: 'Offline' };
    if (force && hot.error && hot.items.length) toast('Trending is offline; showing the last list');
    drawHot();
  }
  const hotSet = v => tryDo(async () => { await call('hotSet', v); await load(); await loadHot(); });
  function hotMenu(b) {
    menu(b, [...S.hot.sources.map(([id, n]) => [n, () => hotSet({ source: id }), id === S.hot.source]), null, ['Refresh', () => loadHot(true)], ['Blocked words…', hotBlock]]);
  }
  function hotBlock() {
    const i = el('input', 'hm-input', { type: 'text', value: S.hot.block.join(' '), placeholder: 'e.g. celebrity gossip' });
    i.setAttribute('aria-label', 'Blocked words');
    const save = () => { m.close(); hotSet({ block: i.value }); };
    const m = modal('Blocked words', [el('p', 'auto-intro', { textContent: 'Titles with these words are hidden. Separate words with spaces.' }), i], [el('span'), btn('Save', 'primary', save)]);
    i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) save(); };
    i.focus();
  }

  /* ── 音乐 ── 播放器不在页面里，切到别处也不断播 */
  const audio = new Audio();
  audio.preload = 'metadata';
  let tracks = [], at = 0, bad = 0, want = false, seeking = false;
  const mmss = s => Number.isFinite(s) ? Math.floor(s / 60) + ':' + p2(Math.floor(s % 60)) : '0:00';
  /* 两个来源：电脑里的文件，或正在运行的 YesPlayMusic（Y 是它最近一次的状态） */
  let src = pref.get('musicSrc'), Y = null, yBusy = false, yCover = { key: '', url: '' };
  const hasYpm = () => workspaces.some(w => w.id === 'yesplaymusic');
  const useYpm = () => hasYpm() && src !== 'local';
  const ypmBtn = () => '<button type="button" class="chip" data-a="launch" data-v="yesplaymusic:launch">Open YesPlayMusic</button>';
  const srcBtn = v => `<button type="button" class="chip x" data-a="musicSrc" data-v="${v}">${v === 'ypm' ? 'Use YesPlayMusic' : 'Local music'}</button>`;
  /** 现在该显示的歌 */
  function nowSong() {
    if (useYpm()) return Y && Y.on && Y.has ? { title: Y.title, artist: Y.artist, play: Y.playing, dur: Y.duration, pos: Math.min(Y.duration || 0, Y.position + (Y.playing ? (Date.now() - Y.at) / 1000 : 0)), cover: yCover.key === Y.key ? yCover.url : '' } : null;
    const t = tracks[at];
    return t ? { title: t.title, artist: t.artist, play: !audio.paused, dur: audio.duration, pos: audio.currentTime, cover: '' } : null;
  }
  function noSong() {
    if (!useYpm()) return `${S.music.dir ? 'No music found in this folder' : 'Play music from this computer'}<button type="button" class="chip" data-a="musicPick">Choose music folder</button>${hasYpm() ? srcBtn('ypm') : ''}`;
    if (!Y) return 'Connecting to YesPlayMusic…';
    const tip = Y.on ? 'YesPlayMusic  has nothing queued' : Y.auth ? 'Turn off token verification in YesPlayMusic Settings → MCP' : '<span>Not connected to YesPlayMusic<br><small>Turn it on in its Settings → MCP</small></span>';
    return tip + `<div class="two">${ypmBtn()}${srcBtn('local')}</div>`;
  }
  function drawMusic() {
    const t = nowSong();
    if (!t) { seeking = false; put('music', head('Music') + `<div class="none">${noSong()}</div>`); return; }
    const tone = [...t.title].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 997, 7) % 5;
    const P = { prev: 'M10 10l7-5v10zM3 10l7-5v10z', next: 'M10 10L3 5v10zM17 10l-7-5v10z', play: 'M6 3l11 7-11 7z', pause: 'M5 3h3.500v14H5zM11.500 3H15v14h-3.500z' };
    const b = (a, label, d, cls = '') => `<button type="button" class="${cls}" data-a="${a}" data-k="${a}" aria-label="${label}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${d}"/></svg></button>`;
    put('music', `<div class="mu"><div class="cov c${tone}"></div><div class="r"><div style="display:flex;gap:8px"><div class="grow"><b class="ell" title="${esc(t.title)}">${esc(t.title)}</b><div class="sub ell">${esc(t.artist)}</div></div><button type="button" class="mini" data-a="musicMenu" data-k="mm" aria-label="Track list" title="Track list" aria-haspopup="menu">${svg(IC.list)}</button></div>
      <div class="tm num"><span class="now"></span><input type="range" min="0" max="1000" value="0" aria-label="Progress" data-k="seek"><span class="len"></span></div><div class="ctl">${b('prev', 'Previous', P.prev)}${b('play', t.play ? 'Pause' : 'Play', t.play ? P.pause : P.play, 'pp')}${b('skip', 'Next', P.next)}</div></div></div>`);
    const c = q('.mu .cov');
    if (c && (c.wbUrl || '') !== t.cover) { c.wbUrl = t.cover; c.style.background = t.cover ? `center/cover url("${t.cover}")` : ''; }
    tick();
  }
  function tick() {
    const i = q('.tm input'), t = nowSong();
    if (!i || !t) return;
    const d = t.dur, r = d > 0 ? (seeking ? i.value / 1000 : t.pos / d) : 0;
    if (!seeking) i.value = r * 1000;
    i.style.setProperty('--p', r * 100 + '%');
    q('.tm .now').textContent = mmss(d > 0 ? r * d : 0);
    q('.tm .len').textContent = mmss(d);
  }
  let yGen = 0;
  async function ypmPoll() {
    if (yBusy || !S || !useYpm() || !isHome() || document.hidden || !board.has('music')) return;
    yBusy = true;
    const gen = yGen;
    try {
      const n = await call('ypmState', yCover.key);
      if (gen !== yGen) return;                              // 这期间点了按钮，这份已经旧了
      if (n.cover !== undefined) yCover = { key: n.key, url: n.cover };
      Y = { ...n, at: Date.now() };
      drawMusic();
    } catch { /* 下次再试 */ } finally { yBusy = false; }
  }
  /** 让 YesPlayMusic 做一件事，界面先变，再去核对 */
  const ypmDo = (op, arg, guess) => tryDo(async () => {
    yGen++;
    if (Y && guess) { Y = { ...Y, position: nowSong()?.pos || 0, at: Date.now(), ...guess }; drawMusic(); }
    try { await call(op, arg); } finally { yGen++; setTimeout(ypmPoll, 250); }
  });
  function musicSrc(v) {
    if (v === (useYpm() ? 'ypm' : 'local')) return;
    if (v === 'ypm') audio.pause();                          // 两边别同时出声
    else if (Y && Y.on && Y.playing) call('ypmControl', { action: 'pause' }).catch(() => {});
    src = v; pref.set('musicSrc', v); Y = null; yGen++; want = false; seeking = false;
    drawMusic(); ypmPoll();
  }
  setInterval(ypmPoll, 2000);
  setInterval(() => { if (useYpm() && Y && Y.playing && isHome() && !document.hidden) tick(); }, 500);
  function go(i, play) {
    if (!tracks.length) return;
    at = (i + tracks.length) % tracks.length;
    want = play;
    audio.src = 'wbm://track/' + tracks[at].id;
    pref.set('track', tracks[at].title);
    if (play) audio.play().catch(() => {});
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: tracks[at].title, artist: tracks[at].artist });
    drawMusic();
  }
  function toggle() { if (!audio.src) return go(at, true); want = audio.paused; if (want) audio.play().catch(() => {}); else audio.pause(); }
  audio.onplay = audio.onpause = () => drawMusic();
  audio.ontimeupdate = audio.onloadedmetadata = tick;
  audio.onplaying = () => { bad = 0; };
  audio.onended = () => go(at + 1, true);
  audio.onerror = () => {
    if (!want || !tracks[at]) return;
    if (++bad >= Math.min(5, tracks.length)) { bad = 0; want = false; toast('These songs cannot play'); drawMusic(); return; }
    toast('“' + tracks[at].title + '” cannot play; skipping'); go(at + 1, true);
  };
  if ('mediaSession' in navigator) for (const [k, fn] of [['play', () => ACT.play()], ['pause', () => ACT.play()], ['previoustrack', () => useYpm() ? ACT.prev() : go(at - 1, true)], ['nexttrack', () => useYpm() ? ACT.skip() : go(at + 1, true)]]) navigator.mediaSession.setActionHandler(k, fn);
  async function loadTracks() {
    tracks = await tryDo(() => call('musicList')) || [];
    const last = pref.get('track');
    at = Math.max(0, tracks.findIndex(t => t.title === last));
    drawMusic();
  }
  const musicPick = () => tryDo(async () => {
    const n = await call('musicPick');
    if (n == null) return;
    audio.pause(); audio.removeAttribute('src'); want = false;
    await load(); await loadTracks();
    toast(n ? 'Found ' + n + ' songs' : 'No music found in this folder');
  });
  const musicMenu = b => tryDo(async () => {
    const y = useYpm(), end = hasYpm() ? [null, ['Listen in YesPlayMusic', () => musicSrc('ypm'), y], ['Listen to local music', () => musicSrc('local'), !y]] : [];
    if (!y) return menu(b, [...tracks.slice(0, 300).map((t, i) => [t.title, () => go(i, true), i === at]), null, ['Choose another folder…', musicPick], ...end]);
    const list = await call('ypmQueue').catch(() => []);
    if (!b.isConnected) b = q('[data-a=musicMenu]') || host;
    menu(b, [...list.map(t => [t.title + (t.artist ? ' - ' + t.artist : ''), () => ypmDo('ypmPlayAt', t.index), t.current]), null, ['Open YesPlayMusic', () => launch('yesplaymusic:launch')], ...end]);
  });

  /* ── 桌宠 ── */
  /* 背景做成和卷卷组一样的手工钩织感：毛线针脚纹理、平针缝线、毛毡太阳和小地垫；颜色仍是首页的淡雅色，不抢模块的玻璃感 */
  const KNIT = n => `<defs><pattern id="pk-knit" width="6" height="5" patternUnits="userSpaceOnUse"><path d="M0 .5 3 4.300 6 .5" fill="none" stroke="#fff" stroke-opacity="${n ? .06 : .24}" stroke-width="1.300" stroke-linecap="round"/><path d="M0 2 3 5.800 6 2" fill="none" stroke="#000" stroke-opacity="${n ? .12 : .045}" stroke-width="1"/></pattern>
    <filter id="pk-fuzz" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .4  0 0 0 0 .33  0 0 0 .09 0"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs>`;
  /** 一片毛线地：底色 + 针脚纹理 + 沿上沿的一道缝线 */
  const yarn = (top, fill, n, d = 6) => `<path d="${top}V200H0Z" fill="${fill}"/><path d="${top}V200H0Z" fill="url(#pk-knit)"/><path d="${top}" transform="translate(0 ${d})" fill="none" stroke="${n ? '#E9E3D0' : '#FFFDF6'}" stroke-opacity="${n ? .28 : .75}" stroke-width="1.300" stroke-dasharray="5 4" stroke-linecap="round"/>`;
  const sun = (x, y, n) => `<g class="sun"><circle cx="${x}" cy="${y}" r="19" fill="${n ? '#E3DCC6' : '#F2C996'}"/><circle cx="${x}" cy="${y}" r="19" fill="url(#pk-knit)"/><circle cx="${x}" cy="${y}" r="14.500" fill="none" stroke="${n ? '#B9B19A' : '#FFF6E6'}" stroke-width="1.200" stroke-dasharray="3 3" stroke-linecap="round"/></g>`;
  const puff = (x, y, k, n) => `<g transform="translate(${x} ${y}) scale(${k})" fill="${n ? '#3B4553' : '#FBF8F1'}" stroke="${n ? '#5A6574' : '#E7DFCF'}" stroke-width="1" stroke-dasharray="2.500 2.500"><path d="M-22 6a9 9 0 0 1 6-15 12 12 0 0 1 22-3 10 10 0 0 1 16 8 7 7 0 0 1 0 10Z"/></g>`;
  /** 宠物脚下的钩针小地垫，让照片“站”在场景里 */
  const rug = n => `<g transform="translate(200 187)"><ellipse rx="66" ry="10.500" fill="${n ? '#4A4038' : '#F1E3CF'}" opacity=".9"/><ellipse rx="66" ry="10.500" fill="url(#pk-knit)"/>${[58, 44, 30].map((r, i) => `<ellipse rx="${r}" ry="${r * .16}" fill="none" stroke="${n ? '#8B7A66' : i % 2 ? '#E2A99A' : '#FFFBF3'}" stroke-width="1.300" stroke-dasharray="4 3" opacity=".8"/>`).join('')}</g>`;
  const fuzz = '<rect width="400" height="200" fill="#000" filter="url(#pk-fuzz)"/>';
  const SCENE = {
    hill: n => KNIT(n) + sun(142, 84, n) + puff(282, 52, 1, n) + puff(70, 70, .7, n) +
      yarn('M0 138Q70 92 150 130T300 112T400 128', n ? '#2E3B48' : '#DCE2CC', n) + yarn('M0 160Q100 122 210 150T400 140', n ? '#28353D' : '#C7D3B5', n) +
      yarn('M0 178Q200 164 400 176', n ? '#222E32' : '#B3C3A2', n, 5) + rug(n) + fuzz,
    sea: n => KNIT(n) + sun(142, 92, n) + puff(300, 56, .9, n) +
      yarn('M0 126H400', n ? '#26394A' : '#C0D6DD', n, 9) + yarn('M0 144Q25 138 50 144T100 144T150 144T200 144T250 144T300 144T350 144T400 144', n ? '#213443' : '#A9C8D2', n) +
      yarn('M0 172Q200 158 400 170', n ? '#3C362D' : '#EBDDBF', n, 5) + rug(n) + fuzz,
    snow: n => KNIT(n) + puff(310, 40, .8, n) +
      `<path d="M40 170 150 66 260 170Z" fill="${n ? '#36404E' : '#CED8E0'}"/><path d="M40 170 150 66 260 170Z" fill="url(#pk-knit)"/><path d="M180 170 280 88 390 170Z" fill="${n ? '#2E3744' : '#DCE3EA'}"/><path d="M180 170 280 88 390 170Z" fill="url(#pk-knit)"/>` +
      `<path d="M150 66 122 92 140 100 152 90 166 102 178 92Z" fill="${n ? '#9FAAB8' : '#FFFDF8'}" stroke="${n ? '#C6D0DC' : '#D7DEE5'}" stroke-dasharray="2.500 2.500"/><path d="M280 88 258 106 276 112 290 104 304 108Z" fill="${n ? '#8C97A6' : '#FFFDF8'}" stroke="${n ? '#C6D0DC' : '#D7DEE5'}" stroke-dasharray="2.500 2.500"/>` +
      [[70, 60], [120, 40], [210, 54], [250, 36], [160, 130], [230, 110]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="${n ? '#C6D0DC' : '#fff'}" stroke="${n ? '#8C97A6' : '#D2DBE3'}" stroke-width=".8"/>`).join('') +
      yarn('M0 170Q200 154 400 168', n ? '#4A5361' : '#EFF3F6', n) + rug(n) + fuzz
  };
  let sayTimer = null, sayText = '', spot = 0.5;
  /** 神态和走动的规则在 pet-art.js；首页里它只在小场景里左右走走 */
  const pm = window.PetArt.mind(() => q('.cat'), {
    food: () => S ? S.pet.food : 100,
    walk: dir => new Promise(done => {
      const c = q('.cat');
      if (!c || !isHome() || board.editing() || !board.has('pet')) return done();
      let to = spot + dir * (0.12 + Math.random() * 0.14);
      if (to < 0.3 || to > 0.7) { to = spot - dir * 0.15; c.classList.toggle('left', dir > 0); }
      to = Math.max(0.3, Math.min(0.7, to));
      const ms = Math.round(Math.abs(to - spot) * 9000) + 300;
      spot = to; c.style.transition = `left ${ms}ms linear`; c.style.setProperty('--spot', spot);
      setTimeout(() => { c.style.transition = ''; done(); }, ms);
    })
  });
  function drawPet() {
    if (!board.has('pet')) return;
    const p = S.pet, night = currentTheme() === 'dark';
    put('pet', `<div class="scene"><svg class="land" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${SCENE[p.scene](night)}</svg><div class="ptag">${esc(p.name)}<span class="sub">Lv.${p.level}</span></div><button type="button" class="cat" data-a="pat" data-k="cat" data-mood="${pm.mood()}" style="--spot:${spot}" aria-label="摸摸${esc(p.name)}（${esc(window.PetArt.nameOf(p.kind))}）"><span class="hrt">♥</span>${window.PetArt.html(p.kind)}</button><div class="say" role="status"></div></div><div class="pinfo"></div>`);
    // 状态单独画，免得打断小猫的动作
    const info = `<div class="st">饱食<div class="bar"><i style="width:${p.food}%"></i></div></div><div class="st">心情<div class="bar"><i style="width:${p.mood}%"></i></div></div><div class="pbtn"><button type="button" class="chip" data-a="feed" data-k="feed" title="还有 ${p.fish} 条小鱼干，完成任务会再得">喂食 ${p.fish}</button><button type="button" class="chip" data-a="dress" data-k="dress">装扮</button></div>`;
    const n = q('.pinfo'), st = n.querySelectorAll('.bar i');
    if (st.length) { st[0].style.width = p.food + '%'; st[1].style.width = p.mood + '%'; const f = q('[data-a="feed"]', n); f.textContent = '喂食 ' + p.fish; f.title = `还有 ${p.fish} 条小鱼干，完成任务会再得`; } else n.innerHTML = info;
    showSay();
  }
  function showSay() { const s = q('.say'); if (s) { s.textContent = sayText || s.textContent; s.classList.toggle('on', !!sayText); } }
  function say(text) { if (!text) return; sayText = text; clearTimeout(sayTimer); sayTimer = setTimeout(() => { sayText = ''; showSay(); }, 4200); showSay(); }
  /** act('happy', 'love')：换个神态，love 再冒个小心心 */
  function act(mood, love) {
    pm.show(mood);
    const c = q('.cat');
    if (love && c) { c.classList.remove('love'); void c.offsetWidth; c.classList.add('love'); }
  }
  const upText = up => '升到 ' + up.level + ' 级啦！' + (up.unlocked.length ? '解锁了' + up.unlocked.join('、') : '');
  const PURR = ['喵～', '好舒服', '再摸摸', '呼噜呼噜', '今天也加油'];
  async function pat() { act('happy', 'love'); const r = await tryDo(() => call('petPat')); if (r) say(r.up ? upText(r.up) : PURR[Math.floor(Math.random() * PURR.length)]); }
  async function feed() { const r = await tryDo(() => call('petFeed')); if (!r) return; if (r.ok) act('eat'); say(r.up ? upText(r.up) : r.say); }
  function react(m) {
    if (m.ok) { act('happy', 'love'); say(m.up ? upText(m.up) : '完成啦，小鱼干 +1'); }
    else { act('sad'); say('“' + m.title.replace(/\s*[(（].*$/, '') + '”没成功，要不要再试试？'); }
  }
  /** 装扮：左边实时预览（和首页同一个场景），右边选伙伴、背景，下面是桌面桌宠开关 */
  function dressUp() {
    const p = S.pet, night = () => currentTheme() === 'dark';
    const nick = el('input', 'hm-input', { type: 'text', value: p.name, maxLength: 12, placeholder: '给它起个名字' });
    nick.setAttribute('aria-label', '桌宠的名字');
    const stage = el('div', 'hm-prev'), side = el('div', 'hm-side');
    const body = el('div', 'hm-st');
    body.append(el('div', 'hm-left', {}), side);
    body.firstChild.append(stage, el('label', 'hm-lab', { textContent: '名字' }), nick);
    const xp = el('div', 'hm-xp');
    xp.innerHTML = `<span>Lv.${p.level}</span><i><b style="width:${Math.min(100, p.xp / p.need * 100)}%"></b></i><small>${Math.round(p.xp)} / ${p.need} 经验${p.streak > 1 ? ' · 连续见面 ' + p.streak + ' 天' : ''}</small>`;
    const m = modal(p.name + '的小窝', [body], [xp,
      btn('完成', 'primary', async () => { if (nick.value.trim() && nick.value.trim() !== p.name) await tryDo(() => call('petName', nick.value)); m.close(); })]);
    document.querySelector('.store-modal-backdrop:last-child .store-modal')?.classList.add('hm-studio');
    let cheer = 0;
    const scene = (id, cls = '') => `<svg class="${cls}" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${SCENE[id](night())}</svg>`;
    function paintStage(happy) {
      const k = S.pet.kind;
      stage.innerHTML = scene(S.pet.scene) + `<div class="pv" data-mood="${happy ? 'happy' : 'normal'}">${window.PetArt.html(k)}</div><div class="cap"><b>${esc(window.PetArt.nameOf(k))}</b></div>`;
      if (happy) { clearTimeout(cheer); cheer = setTimeout(() => { const v = stage.querySelector('.pv'); if (v) v.dataset.mood = 'normal'; }, 1300); }
    }
    async function choose(kind, id) { await tryDo(() => call('petDress', { kind, id })); await load(); draw(); paintStage(true); }
    function draw() {
      const kinds = el('div', 'hm-grid');
      for (const x of S.pet.kinds) {
        const on = S.pet.kind === x.id, b = el('button', 'hm-tile', { type: 'button', title: x.name });
        b.setAttribute('aria-pressed', on);
        b.innerHTML = `<img src="pets/${x.id}/normal.webp" alt=""><span>${esc(x.name)}</span>`;
        b.onmouseenter = () => { b.firstChild.src = `pets/${x.id}/happy.webp`; };
        b.onmouseleave = () => { b.firstChild.src = `pets/${x.id}/normal.webp`; };
        b.onclick = () => { if (!on) choose('kind', x.id); };
        kinds.append(b);
      }
      const scenes = el('div', 'hm-scenes');
      for (const x of S.pet.scenes) {
        const lock = x.level > S.pet.level, on = S.pet.scene === x.id, b = el('button', 'hm-scn', { type: 'button', disabled: lock });
        b.setAttribute('aria-pressed', on);
        b.innerHTML = scene(x.id) + `<span>${esc(x.name)}${lock ? `<small>${x.level} 级解锁</small>` : ''}</span>`;
        b.onclick = () => { if (!on) choose('scene', x.id); };
        scenes.append(b);
      }
      const sw = el('button', 'hm-sw', { type: 'button' });
      sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', !!S.desk.on); sw.setAttribute('aria-label', '在桌面上陪我');
      sw.onclick = async () => { await tryDo(() => call('deskSet', { on: !S.desk.on })); await load(); draw(); };
      const desk = el('div', 'hm-row');
      desk.innerHTML = '<div><b>在桌面上陪我</b><small>主窗口关了也在；把文件拖给它，就放进存储箱</small></div>';
      desk.append(sw);
      side.replaceChildren(el('div', 'hm-sec', { textContent: '伙伴' }), kinds, el('div', 'hm-sec', { textContent: '背景' }), scenes, desk);
    }
    draw(); paintStage(false);
    // 窗口开着时切换深浅色：预览和背景缩略图跟着换；窗口关了就停
    const mo = new MutationObserver(() => { if (!stage.isConnected) return mo.disconnect(); paintStage(false); draw(); });
    mo.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  }

  /* ── 弹窗与菜单 ── */
  function el(tag, cls, props) { const e = document.createElement(tag); if (cls) e.className = cls; return Object.assign(e, props); }
  function btn(label, cls, fn) { return el('button', 'btn small ' + cls, { type: 'button', textContent: label, onclick: fn }); }
  function modal(title, body, foot) {
    const from = document.activeElement, back = el('div', 'store-modal-backdrop'), win = el('div', 'store-modal auto-modal');
    back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', title);
    const h = el('div', 'store-modal-head'), t = el('div', 'store-modal-title'), b = el('div', 'store-modal-body'), f = el('div', 'store-modal-foot');
    t.append(el('h2', '', { textContent: title })); h.append(t, el('button', 'store-modal-close', { type: 'button', textContent: '✕', title: 'Close', onclick: () => close() }));
    b.append(...body); f.append(...foot); win.append(h, b, f); back.append(win); document.body.append(back);
    const keys = e => {
      if (e.isComposing) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'Tab') {
        const all = [...win.querySelectorAll('button,input')].filter(x => x.offsetParent && !x.disabled), edge = e.shiftKey ? all[0] : all[all.length - 1];
        if (document.activeElement === edge || !win.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus(); }
      }
    };
    function close() { window.removeEventListener('keydown', keys); back.remove(); if (from && from.isConnected) from.focus(); }
    window.addEventListener('keydown', keys);
    back.addEventListener('mousedown', e => { if (e.target === back) close(); });
    h.querySelector('.store-modal-close').focus();
    return { close };
  }
  let shut = null;
  function menu(anchor, items) {
    if (shut) { const same = shut.anchor === anchor; shut(); if (same) return; }
    const m = el('div', 'hm-menu');
    m.setAttribute('role', 'menu');
    for (const it of items) {
      if (!it) { m.append(el('hr')); continue; }
      const b = el('button', '', { type: 'button', textContent: (it[2] ? '✓ ' : '') + it[0], title: it[0] });
      b.setAttribute('role', it[2] === undefined ? 'menuitem' : 'menuitemradio');
      if (it[2] !== undefined) b.setAttribute('aria-checked', it[2]);
      b.onclick = () => { close(); it[1](); };
      m.append(b);
    }
    document.body.append(m);
    const a = anchor.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(innerWidth - w - 8, a.right - w)) + 'px';
    m.style.top = (a.bottom + 6 + h > innerHeight - 8 ? Math.max(8, a.top - h - 6) : a.bottom + 6) + 'px';
    const out = e => { if (!m.contains(e.target) && !anchor.contains(e.target)) close(); };
    const keys = e => {
      if (e.key === 'Escape') { close(); anchor.focus?.(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const all = [...m.querySelectorAll('button')], i = all.indexOf(document.activeElement); all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus(); }
    };
    function close() { m.remove(); document.removeEventListener('mousedown', out, true); window.removeEventListener('keydown', keys); window.removeEventListener('blur', close); shut = null; }
    document.addEventListener('mousedown', out, true); window.addEventListener('keydown', keys); window.addEventListener('blur', close);
    shut = close; shut.anchor = anchor;
    (m.querySelector('[aria-checked="true"]') || m.querySelector('button')).focus();
  }

  /* ── 点击 ── */
  const ACT = {
    palette: () => window.wb.openPalette(), rename: b => rename(b), tab: b => { tab = b.dataset.v; pref.set('tab', tab); drawTasks(); },
    stop: b => window.wb.stop(b.dataset.v), goto: b => selectWorkspace(b.dataset.v), again: b => again(b.dataset.v), product: b => productMenu(b, b.dataset.v),
    check: b => tryDo(async () => { const r = await call('todoToggle', b.dataset.v); if (r.ok) { act('joy', 'love'); say(r.up ? upText(r.up) : 'One done!'); } }), drop: b => tryDo(() => call('todoRemove', b.dataset.v)),
    launch: b => launch(b.dataset.v), quickEdit, todoNew,
    edit: board.start, edAdd: board.add, edRemove: b => board.remove(b.dataset.v), edSize: b => board.size(b.dataset.v, b.dataset.s), autoNew: () => window.AutoTasks.create(),
    auto: b => tryDo(async () => { const r = await window.wb.autoToggle(b.dataset.v, b.getAttribute('aria-checked') !== 'true'); if (!r.ok) throw new Error(r.error); await loadAutos(); }),
    hotMenu, hotReload: () => loadHot(true), link: b => window.wb.openExternal(b.dataset.v),
    inboxPick, inboxGo: b => inboxMenu(b, b.dataset.v), pipeRun, pipeOpen: () => window.Pipes.open(),
    pipeResult: b => tryDo(async () => { const r = await window.wb.pipe('open', b.dataset.v); if (!r.ok) throw new Error(r.error); }), musicPick, musicMenu, musicSrc: b => musicSrc(b.dataset.v), play: () => useYpm() ? Y && ypmDo('ypmControl', { action: Y.playing ? 'pause' : 'play' }, { playing: !Y.playing }) : toggle(),
    prev: () => useYpm() ? ypmDo('ypmControl', { action: 'prev' }) : audio.currentTime > 4 ? (audio.currentTime = 0) : go(at - 1, !audio.paused), skip: () => useYpm() ? ypmDo('ypmControl', { action: 'next' }) : go(at + 1, !audio.paused),
    pat, feed, dress: dressUp
  };
  host.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && S) ACT[b.dataset.a]?.(b); });
  host.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, t = f.t.value;
    if (t.trim()) tryDo(async () => { await call('todoAdd', { text: t, due: f.d.value }); f.t.value = ''; const g = q('.add'); if (g) g.t.value = ''; });
  });
  host.addEventListener('input', e => { if (e.target.matches('.tm input')) { seeking = true; tick(); } });
  host.addEventListener('change', e => { if (e.target.matches('.tm input')) { seeking = false; if (useYpm()) { const s = Math.round(e.target.value / 1000 * (Y?.duration || 0)); if (Y?.duration) ypmDo('ypmControl', { action: 'seek', value: s }, { position: s }); } else if (audio.duration > 0) audio.currentTime = e.target.value / 1000 * audio.duration; tick(); } });

  /* ── 数据 ── */
  function drawAll() { drawHi(); drawTasks(); drawQuick(); drawHeat(); drawHot(); drawMusic(); drawPet(); drawAuto(); drawInbox(); drawPipes(); }
  async function load() { S = await call('state'); board.update(S.layout, workspaces); drawAll(); }
  let loadTimer = null;
  const reload = () => { if (!S || !isHome() || loadTimer) return; loadTimer = setTimeout(() => { loadTimer = null; tryDo(load); }, 60); };
  window.wb.onEvent(m => {
    if (m.type === 'home-changed') reload();
    else if (m.type === 'automation-changed') { if (isHome()) loadAutos(); }
    else if (m.type === 'home-task' && S) react(m);
  });
  let shown = false;
  function sync() {
    const on = isHome();
    if (on && !shown && S) { reload(); ypmPoll(); loadAutos(); if (!hot || Date.now() - hot.at > 10 * 60e3) loadHot(); }
    if (!on && shut) shut();
    shown = on;
  }
  window.Home = { sync, open() { viewMode = 'home'; closeStoreModal(); renderSidebar(); renderMain(); } };
  $('btnHome').onclick = window.Home.open;
  window.addEventListener('focus', reload);              // 从别的软件回来（可能刚删了存储箱里的文件）就刷新一下
  new MutationObserver(() => { if (S) drawPet(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  setInterval(() => { if (isHome() && !document.hidden) { reload(); loadAutos(); } }, 60e3);
  setInterval(() => { if (isHome() && !document.hidden) loadHot(); }, 10 * 60e3 + 5000);

  (async () => {
    for (let i = 0; i < 100 && !workspaces.length; i++) await new Promise(r => setTimeout(r, 30));   // 等插件列表读完，快捷动作和自动任务要用
    await tryDo(async () => {
      const hello = await call('visit');
      await load();
      shown = isHome();
      loadAutos(); loadTracks(); loadHot(); ypmPoll();
      const p = S.pet;
      if (hello.up || hello.say) act('happy');
      say(hello.up ? upText(hello.up) : hello.say || (p.food < 30 ? 'Getting a bit hungry…' : ''));
    });
  })();

  /* ── 玻璃动效：跟手倾斜、回弹摇晃、水波 ── */
  const still = matchMedia('(prefers-reduced-motion:reduce)'), glass = new WeakMap(), live = new Set();
  let raf = 0, hov = null;
  function fxOf(e) { let s = glass.get(e); if (!s) { const fx = el('span', 'fx'); e.prepend(fx); s = { el: e, fx, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, lx: -999, ly: 0, lt: 0 }; glass.set(e, s); } return s; }
  function leave() { if (!hov) return; const s = glass.get(hov); s.tx = s.ty = 0; s.fx.style.setProperty('--o', 0); hov = null; }
  function frame() {
    raf = 0;
    for (const s of live) {
      s.vx = (s.vx + (s.tx - s.x) * .055) * .89; s.vy = (s.vy + (s.ty - s.y) * .055) * .89; s.x += s.vx; s.y += s.vy;
      if (Math.abs(s.x - s.tx) + Math.abs(s.y - s.ty) + Math.abs(s.vx) + Math.abs(s.vy) < .004) {
        if (s.el !== hov) { s.x = s.y = s.vx = s.vy = 0; s.el.style.transform = ''; }
        live.delete(s); continue;
      }
      s.el.style.transform = `perspective(1000px) rotateX(${(-s.y).toFixed(3)}deg) rotateY(${s.x.toFixed(3)}deg) scale(${(1 + Math.min(.006, (Math.abs(s.x) + Math.abs(s.y)) * .003)).toFixed(4)})`;
    }
    if (live.size) raf = requestAnimationFrame(frame);
  }
  /* 水波：低分辨率的波动方程。每个落点像水滴一样起伏几下，波自己扩散、交叠、衰减 */
  const CELL = 3, ponds = new Set();
  let wraf = 0, wlast = 0;
  function pond(s) {
    const W = s.el.offsetWidth, H = s.el.offsetHeight;
    if (s.p && s.p.W === W && s.p.H === H) return s.p;
    if (s.p) { s.p.cv.remove(); ponds.delete(s.p); }
    const w = Math.ceil(W / CELL) + 2, h = Math.ceil(H / CELL) + 2, cv = el('canvas', '', { width: w, height: h });
    s.fx.append(cv);
    const g = cv.getContext('2d'), damp = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.min(x, y, w - 1 - x, h - 1 - y); damp[y * w + x] = d < 1 ? 0 : .99 * (d < 8 ? .9 + .1 * d / 8 : 1); }
    return s.p = { W, H, w, h, cv, g, damp, img: g.createImageData(w, h), cur: new Float32Array(w * h), old: new Float32Array(w * h), src: [] };
  }
  function drop(s, x, y, a) { const p = pond(s); if (p.src.length < 14) p.src.push({ x: x / CELL + 1, y: y / CELL + 1, a, t: 0 }); ponds.add(p); if (!wraf) { wlast = performance.now(); wraf = requestAnimationFrame(flow); } }
  function stir(p) {
    for (const o of p.src) {
      const f = o.a * Math.sin(o.t * .36) * Math.exp(-o.t / 26) * Math.min(1, o.t / 10); o.t++;
      const R = 5, cx = Math.round(o.x), cy = Math.round(o.y);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = cx + i, Y = cy + j; if (X < 1 || Y < 1 || X >= p.w - 1 || Y >= p.h - 1) continue; p.cur[Y * p.w + X] += f * Math.exp(-((X - o.x) ** 2 + (Y - o.y) ** 2) / 5); }
    }
    p.src = p.src.filter(o => o.t < 70);
    const { w, h, cur: c, old: o, damp: d } = p;
    for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) o[i] = (2 * c[i] - o[i] + .25 * ((c[i - 1] + c[i + 1] + c[i - w] + c[i + w]) * .8 + (c[i - w - 1] + c[i - w + 1] + c[i + w - 1] + c[i + w + 1]) * .2 - 4 * c[i])) * d[i];
    p.cur = o; p.old = c;
  }
  function paint(p) {
    const { w, h, cur: c, img } = p, D = img.data, dark = currentTheme() === 'dark', up = dark ? 55 : 150, dn = dark ? 55 : 30;
    let peak = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
      const k = (c[i + 1] - c[i - 1]) + (c[i + w] - c[i - w]) * 1.2, m = k < 0 ? -k : k, n = i * 4;
      if (m > peak) peak = m;
      if (k < 0) { D[n] = D[n + 1] = D[n + 2] = 255; D[n + 3] = Math.min(up, m * up * 1.5); }
      else { D[n] = dark ? 0 : 84; D[n + 1] = dark ? 0 : 96; D[n + 2] = dark ? 0 : 108; D[n + 3] = dn * (1 - Math.exp(-m * 2.2)); }
    }
    p.g.putImageData(img, 0, 0);
    return peak;
  }
  function flow(t) {
    wraf = 0;
    const n = Math.max(1, Math.min(4, Math.round((t - wlast) / 8.3)));
    wlast = t;
    for (const p of ponds) {
      for (let k = 0; k < n; k++) stir(p);
      if (!isHome() || (paint(p) < .006 && !p.src.length)) { p.src = []; p.cur.fill(0); p.old.fill(0); p.g.clearRect(0, 0, p.w, p.h); ponds.delete(p); }
    }
    if (ponds.size) wraf = requestAnimationFrame(flow);
  }
  host.addEventListener('pointermove', e => {
    if (still.matches || e.pointerType === 'touch' || board.editing()) return;
    // 小猫的眼睛跟着鼠标
    const look = q('.cat .look');
    if (look) { const r = q('.cat').getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height * .42, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 80) * 2.2; look.setAttribute('transform', `translate(${(dx / d * k).toFixed(2)} ${(dy / d * k).toFixed(2)})`); }
    const w = e.target.closest('.w,.ask');
    if (w !== hov) leave();
    if (!w) return;
    const s = fxOf(w), b = w.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, max = Math.min(3.2, 900 / b.width), may = Math.min(3.2, 620 / b.height);
    if (hov !== w) { hov = w; s.lx = -999; s.fx.style.setProperty('--o', 1); s.vx += Math.max(-1, Math.min(1, e.movementX / 12)) * max * .16; s.vy += Math.max(-1, Math.min(1, e.movementY / 12)) * may * .16; }
    s.tx = (x / b.width - .5) * 2 * max; s.ty = (y / b.height - .5) * 2 * may;
    s.fx.style.setProperty('--x', x + 'px'); s.fx.style.setProperty('--y', y + 'px');
    const t = performance.now();
    if (Math.hypot(x - s.lx, y - s.ly) > 70 && t - s.lt > 170) { drop(s, x, y, s.lx < 0 ? .34 : .26); s.lx = x; s.ly = y; s.lt = t; }
    live.add(s);
    if (!raf) raf = requestAnimationFrame(frame);
  });
  host.addEventListener('pointerleave', leave);
})();
