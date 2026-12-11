/* Builds readable task summaries from action events. */
(function (global) {
  'use strict';

  const MAX_LINES = 500;
  const svc = (noun, open) => ({ kind: 'service', noun, next: open && { id: open, label: 'Open interface' } });
  const open = noun => ({ kind: 'open', noun });
  const doing = (verb, noun, extra) => ({ verb, noun, ...extra });
  const list = { expand: true };
  const scanned = { expand: true, noteFrom: 'first' };   // The first line is the conclusion.
  // Format recognized tab-separated network output for the task panel.
  const portLine = l => {
    const c = l.split('\t');
    if (!/^\d+$/.test(c[0]) || c.length < 2) return l;
    if (/^(?:available|free|\u7a7a\u95f2)$/i.test(c[1])) return 'Port ' + c[0] + ': Free';
    const state = c[1] === 'LISTEN' ? 'in use by ' + (c[3] || 'an unknown process') : (c[3] || 'Unknown process') + ' is connected';
    return 'Port ' + c[0] + ': ' + state + ' (' + c[2] + ')';
  };
  const ports = { expand: true, line: portLine };
  const ip = { expand: true, line: l => { const c = l.split('\t'); return c.length > 1 ? c[0] + ': ' + c[1] : l; } };
  const procs = { expand: true, line: l => { const c = l.split('\t'); return c.length > 2 ? c[1] + ' (PID ' + c[0] + '), memory: ' + c[2] : l; } };

  // Built-in action descriptions. External actions use their manifest titles.
  const COPY = {
    'ai-assistant': {
      'ai-claude': open('Claude'), 'ai-deepseek': open('DeepSeek'), 'ai-gemini': open('Gemini'),
      'ai-doubao': open('Doubao'), 'ai-chatgpt': open('ChatGPT'), 'ai-qwen': open('Qwen')
    },
    'custom-portal': {
      'must-home': open('MUST website'), 'must-moodle': open('Moodle'), 'must-mail': open('MUST email'),
      hint: doing('View', 'Instructions', list)
    },
    '\u8def\u5f84\u793a\u4f8b': {
      '0-\u6211\u5728\u54ea\u4e2a\u76ee\u5f55\u91cc\u8dd1': doing('View', 'working folder'),
      '1-\u5305\u91cc\u6709\u54ea\u4e9b\u6587\u4ef6': doing('View', 'package files', list),
      '2-\u9009\u4e00\u4e2a\u6587\u4ef6\u5939\u5e76\u5217\u5185\u5bb9': doing('List', 'folder contents', list)
    },
    '\u9713\u8679\u770b\u677f': { 'open-computer': open('Computer'), 'show-time': doing('View', 'Time') },
    'dev-panel': {
      'pick-project': doing('Select', 'Project Folder'), overview: doing('View', 'Project overview', list),
      'git-status': doing('View', 'Code changes', list), 'git-pull': doing('Pull', 'latest changes'),
      'git-log': doing('View', 'recent commits', list), 'git-commit': doing('Commit', 'Changes'),
      'git-push': doing('Push', 'Code'), 'install-deps': doing('Install', 'dependencies'),
      'run-tests': doing('Run', 'Test'), 'dev-server': svc('Dev server'),
      'open-vscode': open('VS Code'), 'open-explorer': open('Project Folder'), 'open-terminal': open('System Terminal')
    },
    'port-process': {
      'common-ports': doing('View', 'common ports', ports), 'query-port': doing('Look up', 'Port', ports),
      'kill-by-port': doing('Release', 'Port'), 'dev-processes': doing('View', 'development processes', procs),
      'kill-by-pid': doing('End', 'Process'), 'local-ip': doing('View', 'IP address', ip)
    },
    'moments-agent': {
      'import-phone': doing('Import from phone', 'photos'), 'import-folder': doing('Import', 'photos'),
      'pick-photos': doing('Select', 'photos'), 'color-grade': doing('Edit', 'photo colors'),
      layout: doing('Edit', 'photo layout'), 'write-caption': doing('Write', 'caption', list),
      export: doing('Export', 'Release package'), preferences: doing('View', 'preferences', list),
      'ai-settings': doing('View', 'AI Settings', list), engine: svc('Moments Assistant'),
      'engine-info': { hidden: true }          // The interface automatically initiates back-office detection, and the user does not need to see it.
    },
    czkawka: {
      'pick-dir': doing('Settings', 'Scan Folders'), dup: doing('Scan', 'duplicate files', scanned),
      big: doing('Find', 'large files', scanned), 'similar-img': doing('Find', 'similar photos', scanned),
      'empty-dirs': doing('Find', 'empty folders', scanned), 'empty-files': doing('Find', 'empty files', scanned),
      broken: doing('Check', 'damaged files', scanned), 'delete-dup': doing('Clean up', 'duplicate files', { noteFrom: 'last' }),
      version: doing('View', 'cleanup tool status', scanned)
    },
    'whisper-cpp': {
      'transcribe-zh': doing('Transcribe', 'audio', { next: { id: 'open-output', label: 'Open results' } }),
      'transcribe-srt': doing('Generate', 'Subtitles', { next: { id: 'open-output', label: 'Open results' } }),
      'transcribe-auto': doing('Transcribe', 'audio', { next: { id: 'open-output', label: 'Open results' } }),
      'demo-sample': doing('Transcribe', 'sample audio', { next: { id: 'open-output', label: 'Open results' } }),
      'open-output': open('transcript folder'), 'change-model': doing('Change', 'speech model', { noteFrom: 'last' }), 'default-model': doing('Restore', 'bundled model')
    },
    ezbookkeeping: {
      start: svc('Accounting dashboard', 'open-ui'), 'open-ui': open('Accounting dashboard'),
      'open-browser': open('Accounting dashboard'), 'open-data': open('ledger folder')
    },
    wallos: {
      start: svc('Subscription Manager', 'open-ui'), 'open-ui': open('Subscription Manager'),
      'open-browser': open('Subscription Manager'), 'open-data': open('billing folder')
    },
    'pixel-agents': {
      start: svc('Pixel Office', 'open-ui'), 'open-ui': open('Pixel Office'), 'open-browser': open('Pixel Office')
    },
    yesplaymusic: { launch: open('YesPlayMusic'), reveal: open('application folder'), info: doing('View', 'version details', list) }
  };

  function copyOf(uid, title, mode) {
    const cut = String(uid).indexOf(':');
    const ws = String(uid).slice(0, cut), id = String(uid).slice(cut + 1);
    const hit = (Object.hasOwn(COPY, ws) && Object.hasOwn(COPY[ws], id)) ? COPY[ws][id] : null;
    if (hit) return hit;
    if (mode === 'service') return { kind: 'service', noun: title };
    const m = /^(?:Open\s+|\u6253\u5f00\s*)(.+)$/i.exec(title || '');
    return m ? open(m[1]) : { noun: title || 'Task' };
  }

  // Remove terminal control codes and noisy diagnostic lines.
  function cleanLines(text) {
    return String(text)
      .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/[⁦-⁩]/g, '')
      .split('\n').map(l => l.replace(/^.*\r(?=.)/, '').replace(/\s+$/, ''))
      .filter(l => l.trim() && !/^[-─=\s]{4,}$/.test(l) && !/^-{5,}/.test(l))
      .filter(l => !/^(Results of searching|\(Before optimizations|Properly saved to file|whisper_|ggml_|\u63d0\u793a：|↳)/.test(l.trim()))
      .map(l => l.replace(/^\s*(\[OK\]|\[\u8b66\u544a\]|✓|▸)\s*/, '').replace(/\t/g, '   '));
  }

  const FAILURE = /^\s*\[(?:FAIL(?:URE)?|ERROR|\u5931\u8d25)\]\s*/i;
  const READY = /\[OK\]|\u5f15\u64ce\u5df2\u7ecf\u5728\u8fd0\u884c|\u5df2\u5c31\u7eea|\u5df2\u542f\u52a8|https?:\/\/(localhost|127\.0\.0\.1)|listening on|service is ready|already running|service started/i;
  const CANCELLED = /^\s*[\uff08(]?(?:Cancelled|Canceled|\u5df2\u53d6\u6d88)/i;

  function createModel() {
    let tasks = [];          // New in front; only last action
    const byRun = new Map();
    let seq = 0;

    function put(task) {
      tasks = [task, ...tasks.filter(t => t.uid !== task.uid)];
      return task;
    }
    function make(info, state) {
      return put({ key: 't' + (++seq), uid: info.uid, wsId: info.wsId, wsName: info.wsName || '',
        copy: copyOf(info.uid, info.title, info.mode), title: info.title || 'Task', state, text: '', failText: '',
        ready: false, runId: null, expanded: null, webOnly: !!info.webOnly });
    }
    return {
      started(runId, info) {
        const t = make(info, 'running');
        t.runId = runId;
        byRun.set(runId, t);
      },
      output(runId, stream, text) {
        const t = byRun.get(runId);
        if (!t) return;
        t.text += text;
        const all = t.text.split('\n');
        if (all.length > MAX_LINES) t.text = all.slice(-MAX_LINES).join('\n');
        if (t.text.length > 200000) t.text = t.text.slice(-200000);
        if (t.copy.kind === 'service' && READY.test(t.text)) t.ready = true;
      },
      exited(runId, code, stopped) {
        const t = byRun.get(runId);
        if (!t) return;
        byRun.delete(runId);
        const lines = cleanLines(t.text);
        if (stopped) t.state = 'stopped';
        else if (code !== 0) t.state = 'failed';
        else t.state = lines.length && CANCELLED.test(lines[lines.length - 1]) ? 'cancelled' : 'done';
      },
      startFailed(info, error) { make(info, 'failed').failText = error || ''; },
      opened(info) { make({ ...info, webOnly: true }, 'done'); },
      notice(text, ok) {
        put({ key: 't' + (++seq), uid: 'notice:' + text, notice: true, title: text.replace(/^[✓✗]\s*/, ''),
          state: ok ? 'done' : 'failed', text: '', wsId: null, copy: {} });
        // The tip class only leaves the nearest five. Don't crowd out the task.
        const keep = new Set(tasks.filter(t => t.notice).slice(0, 5));
        tasks = tasks.filter(t => !t.notice || keep.has(t));
      },
      toggle(key) { const t = tasks.find(x => x.key === key); if (t) t.expanded = !describe(t).expanded; },
      clear() { tasks = tasks.filter(t => t.state === 'running'); },
      /*:: The current plugin is in front; the same group is running at the top */
      visible(wsId) {
        const rank = t => (t.wsId === wsId || t.notice ? 0 : 2) + (t.state === 'running' ? 0 : 1);
        return tasks.filter(t => !t.copy.hidden).map((t, i) => [t, i])
          .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
      },
      summary() {
        const seen = tasks.filter(t => !t.copy.hidden);
        const n = f => seen.filter(f).length;
        const live = n(t => t.state === 'running' && t.copy.kind === 'service' && t.ready);
        const running = n(t => t.state === 'running') - live;
        const failed = n(t => t.state === 'failed');
        const parts = [];
        if (running) parts.push(running + ' running');
        if (live) parts.push(live + (live === 1 ? ' service running' : ' services running'));
        if (failed) parts.push(failed + ' failed');
        return { text: parts.join(', ') || (seen.length ? 'All tasks finished' : ''), running: running + live, failed, total: seen.length };
      }
    };
  }

  // Prepare the title, details, and controls for a task row.
  function describe(t) {
    if (t.notice) return { icon: t.state, title: t.title, note: '', lines: [], expanded: false };
    const { kind, verb, noun, next } = t.copy;
    const s = t.state;
    const lines = cleanLines(t.copy.line ? [...new Set(t.text.split('\n').map(t.copy.line))].join('\n') : t.text);
    const last = lines[lines.length - 1] || '';
    const action = verb ? verb + ' ' + noun : noun;
    let title;
    if (kind === 'service') {
      if (s === 'running') title = t.ready ? noun + ' is running' : 'Starting ' + noun;
      else if (s === 'failed') title = 'Could not start ' + noun;
      else if (s === 'done' && READY.test(t.text)) title = noun + ' is running';
      else title = noun + ' stopped';
    } else if (kind === 'open') {
      const labels = { running: 'Opening ', failed: 'Could not open ', done: 'Opened ', stopped: 'Stopped opening ', cancelled: 'Cancelled opening ' };
      title = labels[s] + noun;
    } else {
      const labels = { running: 'In progress: ', failed: 'Failed: ', done: 'Completed: ', stopped: 'Stopped: ', cancelled: 'Cancelled: ' };
      title = labels[s] + action;
    }

    let note;
    const reason = t.failText || (lines.find(l => FAILURE.test(l)) || '').replace(FAILURE, '');
    if (s === 'running') note = kind === 'service'
      ? (t.ready ? 'Select Stop to shut down the service.' : 'Waiting for the service to start…')
      : 'Results will appear here.';
    else if (s === 'failed') note = reason || 'Try again or view the error details.';
    else if (s === 'stopped') note = 'You stopped this task.';
    else if (s === 'cancelled') note = 'You cancelled this task.';
    else if (kind === 'open' || !lines.length) note = 'Completed';
    else if (t.copy.noteFrom) note = t.copy.noteFrom === 'first' ? lines[0] : last;
    else note = lines.length === 1 ? last : lines.length + ' lines of output';

    const showLines = s === 'done' && kind !== 'open' && lines.length > 1 ? (t.copy.noteFrom === 'first' ? lines.slice(1) : lines) : [];
    const expanded = showLines.length > 0 && (t.expanded === null ? !!t.copy.expand : t.expanded);
    return {
      icon: s === 'running' && kind === 'service' && t.ready ? 'live' : s, title, note, lines: showLines, expanded,
      canStop: s === 'running', canRetry: !t.webOnly && (s === 'failed' || s === 'stopped'), canExplain: s === 'failed',
      next: next && ((s === 'done') || (s === 'running' && t.ready)) ? next : null
    };
  }

  /* – ... — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — */
  const PATHS = {
    running: 'M8 2a6 6 0 1 1-6 6', done: 'M3.5 8.5l3 3 6-7', failed: 'M8 3.5v5.5M8 12.2v.1',
    stopped: 'M5 5h6v6H5z', cancelled: 'M5 5h6v6H5z', live: 'M8 6.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z'
  };

  /** deps: currentWsId()、hint()、stop(runId)、run(wsId, uid)、runSibling(wsId, actionId)、stopAll() */
  function mount(doc, deps) {
    const model = createModel();
    const $ = id => doc.getElementById(id);
    const main = doc.querySelector('.main');
    let view = 'simple', isOpen = true, timer = null, lastSig = '';
    const store = {
      get(k) { try { return localStorage.getItem(k); } catch { return null; } },
      set(k, v) { try { localStorage.setItem(k, v); } catch { /* The current window only works when storage is not available */ } }
    };
    const el = (tag, cls, text) => {
      const e = doc.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    function button(label, cls, focusKey, fn) {
      const b = el('button', 'btn small ' + cls, label);
      b.type = 'button';
      b.dataset.key = focusKey;
      b.onclick = fn;
      return b;
    }
    function icon(name) {
      const wrap = el('span', 'sp-icon ' + name);
      const ns = 'http://www.w3.org/2000/svg';
      const svg = doc.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 16 16');
      svg.setAttribute('aria-hidden', 'true');
      const p = doc.createElementNS(ns, 'path');
      p.setAttribute('d', PATHS[name]);
      svg.appendChild(p);
      wrap.appendChild(svg);
      return wrap;
    }

    function render() {
      timer = null;
      const wsId = deps.currentWsId();
      const sum = model.summary();
      $('panelSummary').textContent = sum.text;
      $('barText').textContent = sum.text || 'No ongoing task';
      $('panelBar').dataset.state = sum.failed ? 'failed' : sum.running ? 'running' : 'idle';
      $('btnStopAll').classList.toggle('hidden', !sum.running && view === 'simple');

      const rows = model.visible(wsId).map(t => [t, describe(t)]);
      const sig = JSON.stringify([wsId, deps.hint(), rows.map(([t, d]) => [t.key, d])]);
      if (sig === lastSig) return;       // You don't rewrite until you change, so you don't lose focus and scrolling positions.
      lastSig = sig;

      const box = $('simpleList');
      const top = box.scrollTop;
      const focusKey = box.contains(doc.activeElement) ? doc.activeElement.dataset.key : null;
      box.textContent = '';
      if (!rows.length) {
        const e = el('div', 'sp-empty');
        e.append(el('b', '', 'No tasks yet'), el('span', '', deps.hint()));
        box.appendChild(e);
      }
      let headed = false;
      for (const [t, d] of rows) {
        const other = !t.notice && t.wsId !== wsId;
        if (other && !headed) { headed = true; box.appendChild(el('div', 'sp-group', wsId ? 'Other Plugins' : 'Tasks for each plugin')); }
        const row = el('div', 'sp-row');
        row.dataset.uid = t.uid;
        row.dataset.state = t.state;
        const txt = el('div', 'sp-text');
        txt.appendChild(el('div', 'sp-title', d.title));
        const note = [other ? t.wsName : '', d.note].filter(Boolean).join(' · ');
        if (note) { const n = el('div', 'sp-note', note); n.title = note; txt.appendChild(n); }
        row.append(icon(d.icon), txt);
        if (d.lines.length) row.appendChild(button(d.expanded ? 'Put the results away' : 'View Results', 'ghost', t.key + ':x', () => { model.toggle(t.key); render(); }));
        if (d.canExplain) row.appendChild(button('View Reasons', 'ghost', t.key + ':why', () => setView('terminal')));
        if (d.canRetry) row.appendChild(button('Try again.', 'primary', t.key + ':retry', () => deps.run(t.wsId, t.uid)));
        if (d.canStop) row.appendChild(button('Stop', 'ghost', t.key + ':stop', () => deps.stop(t.runId)));
        if (d.next) row.appendChild(button(d.next.label, 'primary', t.key + ':next', () => deps.runSibling(t.wsId, d.next.id)));
        box.appendChild(row);
        if (d.expanded) box.appendChild(el('pre', 'sp-result', d.lines.join('\n')));
      }
      box.scrollTop = top;
      if (focusKey) [...box.querySelectorAll('button')].find(b => b.dataset.key === focusKey)?.focus();
    }
    function schedule() { if (!timer) timer = setTimeout(render, 80); }

    function applyView() {
      main.dataset.panelView = view;
      $('tabSimple').setAttribute('aria-pressed', String(view === 'simple'));
      $('tabTerminal').setAttribute('aria-pressed', String(view === 'terminal'));
      if (view === 'terminal') $('log').scrollTop = $('log').scrollHeight;
      render();
    }
    function setView(v) { view = v; store.set('ui.panelView', v); applyView(); }
    function applyOpen() {
      main.classList.toggle('panel-closed', !isOpen);
      $('btnPanel').setAttribute('aria-pressed', String(isOpen));
      if (isOpen && view === 'terminal') $('log').scrollTop = $('log').scrollHeight;
    }
    function setOpen(v, focus) {
      isOpen = v;
      store.set('ui.panelOpen', v ? '1' : '0');
      applyOpen();
      if (focus) (v ? $('btnHidePanel') : $('panelBar')).focus();
    }

    $('tabSimple').onclick = () => setView('simple');
    $('tabTerminal').onclick = () => setView('terminal');
    $('btnHidePanel').onclick = () => setOpen(false, true);
    $('panelBar').onclick = () => setOpen(true, true);
    $('btnPanel').onclick = () => setOpen(!isOpen);
    global.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setOpen(!isOpen);
      }
    });

    if (store.get('ui.panelView') === 'terminal') view = 'terminal';
    isOpen = store.get('ui.panelOpen') !== '0';
    applyOpen();
    applyView();

    const wrapped = {};
    for (const name of ['started', 'output', 'exited', 'startFailed', 'opened', 'notice', 'clear']) {
      wrapped[name] = (...args) => { model[name](...args); schedule(); };
    }
    return { ...wrapped, refresh: schedule, view: () => view };
  }

  const api = { createModel, describe, cleanLines, copyOf, COPY, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.SimplePanel = api;
})(typeof window !== 'undefined' ? window : globalThis);
