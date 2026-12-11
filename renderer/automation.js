/**
 * 自动任务窗口 + 执行命令面板选中的条目。
 * 在 index.html 的主脚本之后加载，直接用它的 workspaces / startAction / selectWorkspace 等。
 */
(function () {
  'use strict';
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const WEEK = [1, 2, 3, 4, 5, 6, 0];
  const INTERVALS = [[15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [120, '2 hours'], [360, '6 hours'], [720, '12 hours']];
  const el = (tag, cls, text, props) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return Object.assign(e, props);
  };
  const btn = (label, cls, fn) => el('button', 'btn small ' + cls, label, { type: 'button', onclick: fn });
  const mac = /Mac/.test(navigator.platform);

  const back = el('div', 'store-modal-backdrop hidden');
  back.setAttribute('role', 'dialog');
  back.setAttribute('aria-modal', 'true');
  back.setAttribute('aria-label', 'Automations');
  const box = back.appendChild(el('div', 'store-modal auto-modal'));
  document.body.appendChild(back);

  let rules = [], editing = null, confirming = null, opener = null;
  const isOpen = () => !back.classList.contains('hidden');

  async function call(name, ...args) {
    let r;
    try { r = await window.wb[name](...args); } catch (e) { r = { ok: false, error: e.message }; }
    if (!r.ok) throw new Error(r.error);
    return r.value;
  }
  async function quietly(fn) { try { await fn(); } catch (e) { log(e.message, 'l-err'); showError(e.message); } }
  function showError(text) { const e = box.querySelector('.auto-error'); if (e) e.textContent = text; }

  /** 流水线也能当自动任务要做的事：当成一个叫 Pipelines 的“插件”，每条流水线是它的一个动作 */
  const PIPE_WS = '@pipeline';
  const pipeList = () => ((window.Pipes && window.Pipes.list().items) || []);
  const pipeGroup = () => ({ id: PIPE_WS, icon: '⛓', name: 'Pipelines', actions: pipeList() });
  function find(rule) {
    if (rule.workspaceId === PIPE_WS) { const p = pipeList().find(x => x.id === rule.actionId); return p ? { w: pipeGroup(), a: { title: p.name } } : null; }
    const w = workspaces.find(x => x.id === rule.workspaceId);
    const a = w && w.actions.find((x, i) => actionId(w, x, i) === rule.actionId);
    return a ? { w, a } : null;
  }
  const when = t => { const d = new Date(t), p = n => String(n).padStart(2, '0');
    const day = d.toDateString() === new Date().toDateString() ? 'Today' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return day + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  /** 类型多了就说“audio/video”，不把十几个扩展名全列出来 */
  const KINDS = { audio: ['mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac'], video: ['mp4', 'mov', 'mkv', 'webm', 'm4v'] };
  function extText(exts) {
    if (exts.length <= 4) return exts.join('/');
    const named = Object.keys(KINDS).filter(k => KINDS[k].some(e => exts.includes(e)));
    const rest = exts.filter(e => !named.some(k => KINDS[k].includes(e)));
    return rest.length > 2 || !named.length ? exts.slice(0, 3).join('/') + '/…' : [...named, ...rest].join('/');
  }
  function triggerText(t) {
    if (t.type === 'daily') {
      const days = t.days.length === 7 ? 'Every day' : t.days.join() === '1,2,3,4,5' ? 'Weekdays' : WEEK.filter(d => t.days.includes(d)).map(d => DAYS[d]).join(', ');
      return days + ' ' + t.time;
    }
    if (t.type === 'interval') return 'Every ' + ((INTERVALS.find(x => x[0] === t.minutes) || [])[1] || t.minutes + ' minutes');
    if (t.type === 'folder') return 'New ' + (t.exts.length ? extText(t.exts) + ' ' : '') + 'files in "' + t.dir.split(/[\\/]/).pop() + '"';
    return 'When the workbench opens';
  }
  function statusText(r) {
    const parts = [];
    const label = { ok: 'succeeded', fail: 'failed', stopped: 'stopped', missed: 'missed', running: 'running' }[r.lastStatus];
    if (r.lastStatus === 'running') parts.push('Running');
    else if (label) parts.push('Last run ' + label + (r.lastRun && r.lastStatus !== 'missed' ? ' (' + when(r.lastRun) + ')' : '') + (r.lastNote ? ': ' + r.lastNote : ''));
    if (!r.enabled) parts.push('Paused');
    else if (r.next) parts.push('Next ' + when(Math.max(r.next, Date.now())));
    return parts.join(' · ') || 'Not run yet';
  }

  function frame(title, body, foot) {
    const top = box.querySelector('.store-modal-body');
    const keep = top ? top.scrollTop : 0;
    box.textContent = '';
    const head = el('div', 'store-modal-head');
    const t = el('div', 'store-modal-title');
    t.appendChild(el('h2', '', title));
    const x = el('button', 'store-modal-close', '✕', { type: 'button', title: 'Close', onclick: close });
    head.append(t, x);
    const b = el('div', 'store-modal-body'); b.append(...body);
    const f = el('div', 'store-modal-foot'); f.append(...foot);
    box.append(head, b, f);
    b.scrollTop = keep;
  }

  function renderList() {
    const rows = rules.map(r => {
      const hit = find(r);
      const row = el('div', 'auto-row' + (r.enabled ? '' : ' off'));
      row.dataset.id = r.id;
      const on = el('input', '', null, { type: 'checkbox', checked: r.enabled, title: r.enabled ? 'Click to pause' : 'Click to turn on' });
      on.setAttribute('aria-label', 'Enabled');
      on.onchange = () => quietly(async () => { await call('autoToggle', r.id, on.checked); await reload(); });
      const text = el('div', 'auto-text');
      text.append(el('div', 'auto-title', triggerText(r.trigger) + ' → ' + (hit ? hit.a.title : 'Action no longer exists')));
      const sub = el('div', 'auto-sub' + (r.lastStatus === 'fail' ? ' fail' : ''), (hit ? hit.w.name : 'Plugin uninstalled') + ' · ' + statusText(r));
      sub.title = sub.textContent;
      text.append(sub);
      const acts = el('div', 'auto-acts');
      if (confirming === r.id) {
        acts.append(btn('Confirm delete', 'danger', () => quietly(async () => { confirming = null; await call('autoRemove', r.id); await reload(); })),
          btn('Cancel', 'ghost', () => { confirming = null; renderList(); }));
      } else {
        if (r.trigger.type !== 'folder') {
          acts.append(btn('Run now', 'ghost', () => quietly(async () => { await call('autoRun', r.id); await reload(); })));
        }
        acts.append(btn('Edit', 'ghost', () => edit(r)), btn('Delete', 'ghost', () => { confirming = r.id; renderList(); }));
      }
      row.append(on, text, acts);
      return row;
    });
    if (!rows.length) rows.push(el('div', 'auto-empty', 'No automations yet.\nFor example: scan for duplicate files every night at 9, or turn every new recording in a folder into meeting minutes with a pipeline.'));
    frame('Automations', [el('p', 'auto-intro', 'Run plugin actions on a schedule or when new files arrive. Automations only run while the workbench is open.'), ...rows],
      [el('span', 'auto-error'), btn('New automation', 'primary', () => edit(null))]);
  }

  function field(label, ...nodes) {
    const f = el('fieldset', 'auto-field');
    f.append(el('legend', '', label), ...nodes);
    return f;
  }
  const options = (sel, list, value) => {
    sel.textContent = '';
    for (const [v, t] of list) sel.appendChild(el('option', '', t, { value: v }));
    if (list.some(x => String(x[0]) === String(value))) sel.value = value;
  };

  function edit(rule) {
    const usable = w => w.id === PIPE_WS ? w.actions.filter(p => p.ready || (rule && p.id === rule.actionId)).map(p => [p.id, { title: (p.icon || '⛓') + ' ' + p.name }])
      : w.actions.map((a, i) => [actionId(w, a, i), a]).filter(([id, a]) => AutoActions.canAuto(w, a) || (rule && id === rule.actionId));
    const plugins = [pipeGroup(), ...workspaces].filter(w => usable(w).length);
    if (!plugins.length) return showError('None of the installed plugins can run automatically. Try installing yt-dlp or Whisper from the Plugin Store');
    editing = rule || {};
    const t = (rule && rule.trigger) || { type: 'daily', time: '21:00', days: WEEK };
    let dir = t.type === 'folder' ? t.dir : '';

    const plugin = el('select', 'grow'), action = el('select', 'grow');
    plugin.setAttribute('aria-label', 'Plugin'); action.setAttribute('aria-label', 'Action');
    options(plugin, plugins.map(w => [w.id, (w.icon || '📦') + ' ' + w.name]), rule ? rule.workspaceId : (current() || {}).id);
    const pipeHint = el('p', 'auto-hint hidden');
    const hintPipe = () => {
      const p = plugin.value === PIPE_WS && pipeList().find(x => x.id === action.value);
      pipeHint.classList.toggle('hidden', !p);
      pre.classList.toggle('hidden', !!p && !p.input.includes('url'));
      exts.placeholder = p && !p.input.includes('url') && !p.input.includes('project')
        ? 'Leave empty to take only files this pipeline can use (' + p.input.join(', ') + ')' : 'Only these file types, e.g. mp3 m4a; leave empty for all';
      if (!p) return;
      const from = p.input.includes('url') ? 'url' : p.input.includes('project') ? 'project' : 'file';
      pipeHint.textContent = p.steps.map(s => s.label).join(' → ') + '. ' + ({ file: 'Starts from a file: pick “New files in a folder”, and each new file runs through it.',
        url: 'Starts from a link: put the link in “Prefilled input” below.', project: 'Works on your project; runs at the time you choose.' })[from];
      if (from === 'file' && !rule && kinds.querySelector('input:checked').value !== 'folder') { kinds.querySelector('input[value=folder]').checked = true; sync(); }
    };
    const fill = () => { options(action, usable(plugins.find(w => w.id === plugin.value)).map(([id, a]) => [id, a.title]), rule && rule.actionId); hintPipe(); };
    plugin.onchange = fill; action.onchange = hintPipe;
    const what = el('div', 'auto-line'); what.append(plugin, action);

    const kinds = el('div', 'auto-line');
    for (const [v, label] of [['daily', 'At a set time'], ['interval', 'Every so often'], ['folder', 'New files in a folder'], ['start', 'When the workbench opens']]) {
      const chip = el('label', 'auto-chip');
      chip.append(el('input', '', null, { type: 'radio', name: 'autoKind', value: v, checked: t.type === v, onchange: sync }), document.createTextNode(label));
      kinds.appendChild(chip);
    }
    const kind = () => kinds.querySelector('input:checked').value;

    const time = el('input', '', null, { type: 'time', value: t.time || '21:00' });
    time.setAttribute('aria-label', 'Time');
    const days = el('div', 'auto-line');
    for (const d of WEEK) {
      const chip = el('label', 'auto-chip');
      chip.append(el('input', '', null, { type: 'checkbox', value: d, checked: (t.days || WEEK).includes(d) }), document.createTextNode(DAYS[d]));
      days.appendChild(chip);
    }
    const catchUp = el('input', '', null, { type: 'checkbox', checked: !rule || rule.catchUp });
    const catchLabel = el('label', 'auto-check'); catchLabel.append(catchUp, document.createTextNode('If the workbench was closed at that time, run once the next time it opens'));
    const daily = field('Run at', time, days, catchLabel);

    const every = el('select');
    every.setAttribute('aria-label', 'Interval');
    options(every, INTERVALS, t.minutes || 60);
    if (t.type === 'interval' && !INTERVALS.some(x => x[0] === t.minutes)) { every.appendChild(el('option', '', t.minutes + ' minutes', { value: t.minutes })); every.value = t.minutes; }
    const interval = field('Every', every);

    const where = el('span', 'auto-path', dir || 'No folder chosen yet');
    const pickLine = el('div', 'auto-line');
    pickLine.append(btn('Choose folder', '', () => quietly(async () => { const d = await call('autoPickFolder'); if (d) { showError(''); dir = d; where.textContent = where.title = d; } })), where);
    const exts = el('input', '', null, { type: 'text', placeholder: 'Only these file types, e.g. mp3 m4a; leave empty for all', value: (t.exts || []).join(' ') });
    exts.setAttribute('aria-label', 'File types');
    const folder = field('Watch folder', pickLine, exts, el('p', 'auto-hint', 'New files added later are handed to this action automatically; existing files are left alone.'));

    const input = el('input', '', null, { type: 'text', value: (rule && rule.input) || '', placeholder: 'Optional' });
    input.setAttribute('aria-label', 'Prefilled input');
    const pre = field('Prefilled input', input, el('p', 'auto-hint', 'If this action asks you to type something (such as a video link), you can fill it in here. If it is empty, or the action needs another file or a confirmation, it will ask you as usual.'));
    const note = el('input', '', null, { type: 'checkbox', checked: !rule || rule.notify });
    const noteLabel = el('label', 'auto-check'); noteLabel.append(note, document.createTextNode('Notify me when it finishes'));

    function sync() {
      daily.classList.toggle('hidden', kind() !== 'daily');
      interval.classList.toggle('hidden', kind() !== 'interval');
      folder.classList.toggle('hidden', kind() !== 'folder');
    }
    sync(); fill();
    const save = btn('Save', 'primary', async () => {
      showError('');
      save.disabled = true;
      const k = kind();
      const trigger = k === 'daily' ? { type: k, time: time.value, days: [...days.querySelectorAll('input:checked')].map(x => Number(x.value)) }
        : k === 'interval' ? { type: k, minutes: Number(every.value) }
        : k === 'folder' ? { type: k, dir, exts: exts.value } : { type: k };
      try {
        await call('autoSave', { id: rule && rule.id, enabled: rule ? rule.enabled : true, workspaceId: plugin.value, actionId: action.value,
          trigger, input: input.value, notify: note.checked, catchUp: catchUp.checked });
        editing = null;
        await reload();
      } catch (e) { showError(e.message); save.disabled = false; }
    });
    const right = el('div', 'store-modal-foot-r');
    right.append(btn('Cancel', 'ghost', () => { editing = null; renderList(); }), save);
    const err = el('span', 'auto-error'); err.setAttribute('role', 'alert');
    frame(rule ? 'Edit automation' : 'New automation', [field('What to run', what, pipeHint), field('When', kinds), daily, interval, folder, pre, noteLabel], [err, right]);
    plugin.focus();
  }

  async function reload() {
    rules = await call('autoList');
    const n = rules.filter(r => r.enabled).length;
    $('autoCount').textContent = n ? String(n) : '—';
    if (isOpen() && !editing) renderList();
  }
  async function open() {
    if (isOpen()) return;
    closeStoreModal();
    opener = document.activeElement;
    editing = confirming = null;
    back.classList.remove('hidden');
    renderList();
    box.querySelector('.store-modal-close').focus();
    await quietly(reload);
  }
  function close() {
    back.classList.add('hidden');
    editing = null;
    if (opener && opener.isConnected) opener.focus();
  }
  // 填表时误点空白处不关，免得白填
  back.addEventListener('mousedown', e => { if (e.target === back && !editing) close(); });
  window.addEventListener('keydown', e => {
    if (!isOpen() || e.isComposing) return;
    if (e.key === 'Escape') { if (editing) { editing = null; renderList(); } else close(); }
    else if (e.key === 'Tab') {
      const all = [...box.querySelectorAll('button,input,select')].filter(x => x.offsetParent && !x.disabled);
      const edge = e.shiftKey ? all[0] : all[all.length - 1];
      if (document.activeElement === edge || !box.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus(); }
    }
  });
  $('btnAuto').onclick = open;
  window.addEventListener('pipes-changed', () => { if (isOpen() && !editing) renderList(); });
  window.AutoTasks = { open, triggerText, create: async () => { await open(); edit(null); } };

  /* ── 命令面板选中的条目 ── */
  $('btnPalette').onclick = () => window.wb.openPalette();
  window.wb.paletteShortcut().then(s => {
    const global = s ? s.replace('CommandOrControl', mac ? '⌘' : 'Ctrl').replace('Shift', mac ? '⇧' : 'Shift').replace('Alt', mac ? '⌥' : 'Alt').replace('Space', 'Space') : '';
    $('btnPalette').title = 'Search all plugin actions (' + (mac ? '⌘+K' : 'Ctrl+K') + (global ? '; ' + global + ' from any other app' : '') + ')';
  });

  function perform(key) {
    const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    if (kind === 'host') {
      ({ home: () => window.Home?.open(), automation: open, pipelines: () => window.Pipes?.open(), store: openStore, theme: () => $('btnTheme').click(), folder: () => $('btnOpenFolder').click() })[id]?.();
      return;
    }
    close();
    if (kind === 'pipe') { window.Pipes?.open({ sentence: id }); return; }
    if (kind === 'piperun') {
      // 先打开流水线页，进度在那里看得见；要链接或文件的会在页里接着问
      (async () => { try { await window.Pipes.open(); await window.Pipes.run(id); } catch (e) { log(e.message, 'l-err'); } })();
      return;
    }
    if (kind === 'plugin') { if (workspaces.some(w => w.id === id)) selectWorkspace(id); return; }
    for (const w of workspaces) {
      const i = w.actions.findIndex((a, n) => actionId(w, a, n) === id);
      if (i < 0) continue;
      selectWorkspace(w.id);
      startAction(w, w.actions[i], id);      // 已在运行的不会重复启动
      return;
    }
    log('Could not find this action. Click Refresh and try again', 'l-err');
  }
  async function take() {
    // 主窗口可能刚打开，等工作区读完再执行
    for (let i = 0; i < 100 && !workspaces.length; i++) await new Promise(r => setTimeout(r, 50));
    const key = await window.wb.takeCommand();
    if (key) perform(key);
  }

  window.wb.onEvent(msg => {
    if (msg.type === 'automation-changed') quietly(reload);
    else if (msg.type === 'command') take();
    else if (msg.type === 'started' && msg.auto) { runOf[msg.actionId] = msg.runId; renderMain(); }
  });
  quietly(reload);
  take();
})();
