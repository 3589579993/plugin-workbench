/**
 * 简洁窗口：把动作的运行过程翻译成普通人看得懂的一行行任务。
 * 上半部分是纯逻辑（可在 Node 里单测），下半部分 mount() 负责画界面。
 */
(function (global) {
  'use strict';

  const MAX_LINES = 500;
  const svc = (noun, open) => ({ kind: 'service', noun, next: open && { id: open, label: '打开界面' } });
  const open = noun => ({ kind: 'open', noun });
  const doing = (verb, noun, extra) => ({ verb, noun, ...extra });
  const list = { expand: true };
  const scanned = { expand: true, noteFrom: 'first' };   // 第一行就是结论，直接当说明显示
  // 端口 / 网络类输出是给开发者看的制表行，这里换成人话；认不出的行原样保留
  const portLine = l => {
    const c = l.split('\t');
    if (!/^\d+$/.test(c[0]) || c.length < 2) return l;
    if (c[1] === '空闲') return '端口 ' + c[0] + '：空闲';
    return '端口 ' + c[0] + '：' + (c[1] === 'LISTEN' ? '被 ' + c[3] + ' 占用' : c[3] + ' 正在连接') + '（' + c[2] + '）';
  };
  const ports = { expand: true, line: portLine };
  const ip = { expand: true, line: l => { const c = l.split('\t'); return c.length > 1 ? c[0] + '：' + c[1] : l; } };
  const procs = { expand: true, line: l => { const c = l.split('\t'); return c.length > 2 ? c[1] + '（PID ' + c[0] + '），占用内存 ' + c[2] : l; } };

  /** 各插件的大白话文案。没收录的插件 / 动作自动用清单里的按钮名，见 copyOf()。 */
  const COPY = {
    'ai-assistant': {
      'ai-claude': open('Claude'), 'ai-deepseek': open('DeepSeek'), 'ai-gemini': open('Gemini'),
      'ai-doubao': open('豆包'), 'ai-chatgpt': open('ChatGPT'), 'ai-qwen': open('通义千问')
    },
    'custom-portal': {
      'must-home': open('MUST 官网'), 'must-moodle': open('Moodle'), 'must-mail': open('MUST 邮箱'),
      hint: doing('查看', '使用说明', list)
    },
    '路径示例': {
      '0-我在哪个目录里跑': doing('查看', '所在文件夹'),
      '1-包里有哪些文件': doing('查看', '包里的文件', list),
      '2-选一个文件夹并列内容': doing('列出', '文件夹内容', list)
    },
    '霓虹看板': { 'open-computer': open('计算机'), 'show-time': doing('查看', '时间') },
    'dev-panel': {
      'pick-project': doing('选择', '项目文件夹'), overview: doing('查看', '项目概况', list),
      'git-status': doing('查看', '代码改动', list), 'git-pull': doing('拉取', '最新代码'),
      'git-log': doing('查看', '最近提交', list), 'git-commit': doing('提交', '改动'),
      'git-push': doing('推送', '代码'), 'install-deps': doing('安装', '依赖'),
      'run-tests': doing('运行', '测试'), 'dev-server': svc('开发服务器'),
      'open-vscode': open('VS Code'), 'open-explorer': open('项目文件夹'), 'open-terminal': open('系统终端')
    },
    'port-process': {
      'common-ports': doing('查看', '常用端口', ports), 'query-port': doing('查询', '端口', ports),
      'kill-by-port': doing('释放', '端口'), 'dev-processes': doing('查看', '开发相关进程', procs),
      'kill-by-pid': doing('结束', '进程'), 'local-ip': doing('查看', '本机 IP 地址', ip)
    },
    'moments-agent': {
      'import-phone': doing('从手机导入', '照片'), 'import-folder': doing('导入', '照片'),
      'pick-photos': doing('挑选', '照片'), 'color-grade': doing('给照片', '调色'),
      layout: doing('给照片', '排版'), 'write-caption': doing('写', '文案', list),
      export: doing('导出', '发布包'), preferences: doing('查看', '我的偏好', list),
      'ai-settings': doing('查看', 'AI 设置', list), engine: svc('朋友圈助手'),
      'engine-info': { hidden: true }          // 界面自动发起的后台探测，用户不需要看到
    },
    czkawka: {
      'pick-dir': doing('设置', '扫描文件夹'), dup: doing('扫描', '重复文件', scanned),
      big: doing('查找', '超大文件', scanned), 'similar-img': doing('查找', '相似照片', scanned),
      'empty-dirs': doing('查找', '空文件夹', scanned), 'empty-files': doing('查找', '空文件', scanned),
      broken: doing('检测', '损坏文件', scanned), 'delete-dup': doing('清理', '重复文件', { noteFrom: 'last' }),
      version: doing('查看', '清理工具状态', scanned)
    },
    'whisper-cpp': {
      'transcribe-zh': doing('转写', '录音', { next: { id: 'open-output', label: '打开结果' } }),
      'transcribe-srt': doing('生成', '字幕', { next: { id: 'open-output', label: '打开结果' } }),
      'transcribe-auto': doing('转写', '录音', { next: { id: 'open-output', label: '打开结果' } }),
      'demo-sample': doing('转写', '示例音频', { next: { id: 'open-output', label: '打开结果' } }),
      'open-output': open('转写结果文件夹'), 'change-model': doing('更换', '语音模型', { noteFrom: 'last' }), 'default-model': doing('恢复', '内置模型')
    },
    ezbookkeeping: {
      start: svc('记账面板', 'open-ui'), 'open-ui': open('记账面板'),
      'open-browser': open('记账面板'), 'open-data': open('账本文件夹')
    },
    wallos: {
      start: svc('订阅管家', 'open-ui'), 'open-ui': open('订阅管家'),
      'open-browser': open('订阅管家'), 'open-data': open('账单文件夹')
    },
    'pixel-agents': {
      start: svc('像素办公室', 'open-ui'), 'open-ui': open('像素办公室'), 'open-browser': open('像素办公室')
    },
    yesplaymusic: { launch: open('YesPlayMusic'), reveal: open('应用所在文件夹'), info: doing('查看', '版本说明', list) }
  };

  function copyOf(uid, title, mode) {
    const cut = String(uid).indexOf(':');
    const ws = String(uid).slice(0, cut), id = String(uid).slice(cut + 1);
    const hit = (Object.hasOwn(COPY, ws) && Object.hasOwn(COPY[ws], id)) ? COPY[ws][id] : null;
    if (hit) return hit;
    if (mode === 'service') return { kind: 'service', noun: title };
    const m = /^打开\s*(.+)$/.exec(title || '');
    return m ? open(m[1]) : { noun: title || '任务' };
  }

  /** 去掉颜色代码、分隔线、引擎自述等对普通人没用的内容，留下能读的行 */
  function cleanLines(text) {
    return String(text)
      .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/[⁦-⁩]/g, '')
      .split('\n').map(l => l.replace(/^.*\r(?=.)/, '').replace(/\s+$/, ''))
      .filter(l => l.trim() && !/^[-─=\s]{4,}$/.test(l) && !/^-{5,}/.test(l))
      .filter(l => !/^(Results of searching|\(Before optimizations|Properly saved to file|whisper_|ggml_|提示：|↳)/.test(l.trim()))
      .map(l => l.replace(/^\s*(\[OK\]|\[警告\]|✓|▸)\s*/, '').replace(/\t/g, '   '));
  }

  const READY = /\[OK\]|引擎已经在运行|已就绪|已启动|https?:\/\/(localhost|127\.0\.0\.1)|listening on/i;
  const CANCELLED = /^\s*[（(]?已取消/;

  function createModel() {
    let tasks = [];          // 新的在前；每个动作只留最近一次
    const byRun = new Map();
    let seq = 0;

    function put(task) {
      tasks = [task, ...tasks.filter(t => t.uid !== task.uid)];
      return task;
    }
    function make(info, state) {
      return put({ key: 't' + (++seq), uid: info.uid, wsId: info.wsId, wsName: info.wsName || '',
        copy: copyOf(info.uid, info.title, info.mode), title: info.title || '任务', state, text: '', failText: '',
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
        // 提示类只留最近 5 条，别把任务挤没了
        const keep = new Set(tasks.filter(t => t.notice).slice(0, 5));
        tasks = tasks.filter(t => !t.notice || keep.has(t));
      },
      toggle(key) { const t = tasks.find(x => x.key === key); if (t) t.expanded = !describe(t).expanded; },
      clear() { tasks = tasks.filter(t => t.state === 'running'); },
      /** 当前插件的排在前面；同组里进行中的在最上面 */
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
        if (running) parts.push(running + ' 个进行中');
        if (live) parts.push(live + ' 个服务正在运行');
        if (failed) parts.push(failed + ' 个没完成');
        return { text: parts.join('，') || (seen.length ? '全部任务已结束' : ''), running: running + live, failed, total: seen.length };
      }
    };
  }

  /** 一条任务 → 界面上要显示的标题、说明、结果与可用按钮 */
  function describe(t) {
    if (t.notice) return { icon: t.state, title: t.title, note: '', lines: [], expanded: false };
    const { kind, verb, noun, next } = t.copy;
    const s = t.state;
    const lines = cleanLines(t.copy.line ? [...new Set(t.text.split('\n').map(t.copy.line))].join('\n') : t.text);
    const last = lines[lines.length - 1] || '';
    let title;
    if (kind === 'service') {
      title = s === 'running' ? (t.ready ? noun + '正在运行' : '正在启动' + noun)
        : s === 'failed' ? noun + '没能启动' : s === 'stopped' ? noun + '已关闭' : (READY.test(t.text) ? noun + '已在运行' : noun + '已结束');
    } else if (kind === 'open') {
      title = s === 'running' ? '正在打开 ' + noun : s === 'failed' ? noun + ' 没能打开'
        : s === 'done' ? noun + ' 已打开' : '已取消打开 ' + noun;
    } else if (verb) {
      title = (s === 'running' ? '正在' : s === 'failed' ? '没能' : s === 'done' ? '已' : '已取消') + verb + noun;
    } else {
      title = { running: '正在进行：', failed: '没能完成：', done: '已完成：', stopped: '已停止：', cancelled: '已取消：' }[s] + noun;
    }
    if (s === 'stopped' && kind !== 'service') title = '已停止' + (kind === 'open' ? '打开 ' + noun : verb ? verb + noun : '：' + noun);

    let note;
    const reason = t.failText || (lines.find(l => /^\s*\[失败\]/.test(l)) || '').replace(/^\s*\[失败\]\s*/, '');
    if (s === 'running') note = kind === 'service' ? (t.ready ? '用完后点“停止”关闭' : '请稍等，准备好后会在这里告诉你') : '请稍等，完成后会在这里告诉你';
    else if (s === 'failed') note = reason || '可以再试一次，或查看原因';
    else if (s === 'stopped') note = '你停止了这个任务';
    else if (s === 'cancelled') note = '你取消了这个任务';
    else if (kind === 'open' || !lines.length) note = '已完成';
    else if (t.copy.noteFrom) note = t.copy.noteFrom === 'first' ? lines[0] : last;
    else note = lines.length === 1 ? last : '共 ' + lines.length + ' 行结果';

    const showLines = s === 'done' && kind !== 'open' && lines.length > 1 ? (t.copy.noteFrom === 'first' ? lines.slice(1) : lines) : [];
    const expanded = showLines.length > 0 && (t.expanded === null ? !!t.copy.expand : t.expanded);
    return {
      icon: s === 'running' && kind === 'service' && t.ready ? 'live' : s, title, note, lines: showLines, expanded,
      canStop: s === 'running', canRetry: !t.webOnly && (s === 'failed' || s === 'stopped'), canExplain: s === 'failed',
      next: next && ((s === 'done') || (s === 'running' && t.ready)) ? next : null
    };
  }

  /* ───────────────────────── 界面 ───────────────────────── */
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
      set(k, v) { try { localStorage.setItem(k, v); } catch { /* 存储不可用时仅当前窗口有效 */ } }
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
      $('barText').textContent = sum.text || '没有正在进行的任务';
      $('panelBar').dataset.state = sum.failed ? 'failed' : sum.running ? 'running' : 'idle';
      $('btnStopAll').classList.toggle('hidden', !sum.running && view === 'simple');

      const rows = model.visible(wsId).map(t => [t, describe(t)]);
      const sig = JSON.stringify([wsId, deps.hint(), rows.map(([t, d]) => [t.key, d])]);
      if (sig === lastSig) return;       // 没变化就不重画，免得丢焦点和滚动位置
      lastSig = sig;

      const box = $('simpleList');
      const top = box.scrollTop;
      const focusKey = box.contains(doc.activeElement) ? doc.activeElement.dataset.key : null;
      box.textContent = '';
      if (!rows.length) {
        const e = el('div', 'sp-empty');
        e.append(el('b', '', '还没有任务'), el('span', '', deps.hint()));
        box.appendChild(e);
      }
      let headed = false;
      for (const [t, d] of rows) {
        const other = !t.notice && t.wsId !== wsId;
        if (other && !headed) { headed = true; box.appendChild(el('div', 'sp-group', wsId ? '其他插件' : '各插件的任务')); }
        const row = el('div', 'sp-row');
        row.dataset.uid = t.uid;
        row.dataset.state = t.state;
        const txt = el('div', 'sp-text');
        txt.appendChild(el('div', 'sp-title', d.title));
        const note = [other ? t.wsName : '', d.note].filter(Boolean).join(' · ');
        if (note) { const n = el('div', 'sp-note', note); n.title = note; txt.appendChild(n); }
        row.append(icon(d.icon), txt);
        if (d.lines.length) row.appendChild(button(d.expanded ? '收起结果' : '查看结果', 'ghost', t.key + ':x', () => { model.toggle(t.key); render(); }));
        if (d.canExplain) row.appendChild(button('查看原因', 'ghost', t.key + ':why', () => setView('terminal')));
        if (d.canRetry) row.appendChild(button('再试一次', 'primary', t.key + ':retry', () => deps.run(t.wsId, t.uid)));
        if (d.canStop) row.appendChild(button('停止', 'ghost', t.key + ':stop', () => deps.stop(t.runId)));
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
