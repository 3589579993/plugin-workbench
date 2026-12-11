/**
 * 流水线页：一句话组装、我的流水线、最近运行。数据和执行都在主进程（lib/pipeline.js）。
 * 在 index.html 的主脚本之后加载，用它的 $ / closeStoreModal 等。
 */
(function () {
  'use strict';
  const el = (tag, cls, text, props) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return Object.assign(e, props);
  };
  const btn = (label, cls, fn, title) => el('button', 'btn small ' + cls, label, { type: 'button', onclick: fn, title: title || '' });
  const base = p => String(p || '').split(/[\\/]/).pop();
  const EXAMPLES = ['Turn this video link into Word notes', '把会议录音整理成纪要', 'Foreign video link to subtitles', '提交前自检：测试通过再提交推送'];

  const back = el('div', 'store-modal-backdrop hidden');
  back.setAttribute('role', 'dialog');
  back.setAttribute('aria-modal', 'true');
  back.setAttribute('aria-label', 'Pipelines');
  const box = back.appendChild(el('div', 'store-modal pipe-modal'));
  document.body.appendChild(back);

  let D = { items: [], runs: [], steps: [], types: {} };
  let editing = null, confirming = null, asking = null, opener = null, aiOpen = false, AI = { on: false, providers: [] };
  let plan = null, planText = '', planFile = '', planBusy = false;
  const isOpen = () => !back.classList.contains('hidden');
  const T = t => D.types[t] || t;

  async function call(op, arg) {
    let r;
    try { r = await window.wb.pipe(op, arg); } catch (e) { r = { ok: false, error: e.message }; }
    if (!r.ok) throw new Error(r.error);
    return r.value;
  }
  function say(text, bad = true) { const e = box.querySelector('.pipe-msg'); if (e) { e.textContent = text; e.classList.toggle('ok', !bad); } }
  /** 刚开跑：等列表刷新后把“最近运行”滚进视野 */
  const showRuns = () => setTimeout(() => runs.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 120);
  const quietly = async fn => { try { return await fn(); } catch (e) { say(e.message); } };

  /* ── 外框：头部固定，正文分三块；数据刷新时只重画列表，输入框不丢焦点 ── */
  const head = el('div', 'store-modal-head');
  const titleBox = el('div', 'store-modal-title');
  titleBox.append(el('h2', '', 'Pipelines'), el('p', 'store-modal-sub', 'Chain plugins together: what one step makes, the next step takes. Everything runs on this computer.'));
  const aiBtn = el('button', 'pipe-aibtn', 'AI: off', { type: 'button', title: 'AI settings', onclick: () => openAi() });
  const headR = el('div', 'pipe-headr');
  headR.append(aiBtn, el('button', 'store-modal-close', '✕', { type: 'button', title: 'Close', onclick: () => close() }));
  head.append(titleBox, headR);
  const body = el('div', 'store-modal-body');
  const foot = el('div', 'store-modal-foot');
  box.append(head, body, foot);

  /* 一句话组装 */
  const sentence = el('input', 'pipe-ask', null, { type: 'text', maxLength: 300, placeholder: 'Describe a job, e.g. “turn this video link into Word notes”', autocomplete: 'off', spellcheck: false });
  sentence.setAttribute('aria-label', 'Describe a job');
  const buildBtn = btn('Build', 'primary', () => build());
  const builder = el('section', 'pipe-builder');
  const askRow = el('div', 'pipe-askrow');
  askRow.append(el('span', 'pipe-spark', '✦'), sentence, buildBtn);
  const fromRow = el('div', 'pipe-from hidden');
  const examples = el('div', 'pipe-examples');
  for (const x of EXAMPLES) examples.appendChild(el('button', 'pipe-ex', x, { type: 'button', onclick: () => { sentence.value = x; build(); } }));
  const preview = el('div', 'pipe-preview hidden');
  builder.append(askRow, fromRow, examples, preview);
  sentence.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); build(); } });
  sentence.addEventListener('input', () => { if (plan && sentence.value.trim() !== planText) { plan = null; drawPreview(); } });

  const mine = el('section', 'pipe-sec');
  const runs = el('section', 'pipe-sec');
  const editor = el('section', 'pipe-editor hidden');

  async function build(useAi = false) {
    const text = sentence.value.trim();
    if (!text || planBusy) return;
    planBusy = true; say('');
    buildBtn.disabled = true; buildBtn.textContent = AI.on ? 'Thinking…' : 'Building…';
    try { plan = await call('plan', { text, file: planFile, useAi }); planText = text; }
    catch (e) { plan = { ok: false, why: e.message }; }
    planBusy = false; buildBtn.disabled = false; buildBtn.textContent = 'Build';
    drawPreview();
  }

  /** 一串步骤画成 [类型] → 步骤 → 步骤 → [类型] */
  function chain(steps, opts = {}) {
    const row = el('div', 'pipe-chain');
    const first = steps[0], last = steps[steps.length - 1];
    if (first && !first.missing && first.in && opts.ends !== false) row.appendChild(el('span', 'pipe-type', T(first.in[0])));
    steps.forEach((s, i) => {
      if (i || (opts.ends !== false && first.in)) row.appendChild(el('span', 'pipe-arrow', '→'));
      const chip = el(opts.click && s.product ? 'button' : 'span', 'pipe-step' + (s.status ? ' s-' + s.status : '') + (s.missing ? ' s-missing' : ''));
      if (s.status) chip.appendChild(el('span', 'pipe-dot'));
      chip.appendChild(document.createTextNode(s.label));
      if (opts.click && s.product) { chip.type = 'button'; chip.title = 'Open ' + base(s.product); chip.onclick = () => quietly(() => call('open', s.product)); }
      else if (s.note) chip.title = s.note;
      row.appendChild(chip);
    });
    if (last && !last.missing && last.out && last.out !== 'project' && opts.ends !== false) row.append(el('span', 'pipe-arrow', '→'), el('span', 'pipe-type out', T(last.out)));
    return row;
  }

  function drawFrom() {
    fromRow.textContent = '';
    fromRow.classList.toggle('hidden', !planFile);
    if (!planFile) return;
    fromRow.append(el('span', '', 'Starting from '), el('b', '', base(planFile)), btn('Clear', 'ghost', () => { planFile = ''; drawFrom(); if (plan) build(); }));
  }

  /** 先看一眼要跑哪几步，再运行或存下来 */
  function drawPreview() {
    preview.textContent = '';
    preview.classList.toggle('hidden', !plan);
    examples.classList.toggle('hidden', !!plan);
    if (!plan) return;
    if (!plan.ok) {
      preview.append(el('div', 'pipe-why', plan.why));
      if (!plan.aiOn) { const r = el('div', 'pipe-pacts'); r.append(btn('Set up AI to handle requests like this', 'ghost', () => openAi())); preview.appendChild(r); }
      return;
    }
    const steps = plan.steps.map(s => ({ ...s }));
    const top = el('div', 'pipe-ptop');
    top.append(el('b', '', plan.name), el('span', 'pipe-count', steps.length + (steps.length === 1 ? ' step' : ' steps')));
    if (plan.by === 'ai') top.appendChild(el('span', 'pipe-byai', '✦ Built by AI'));
    else if (plan.aiOn) { const again = el('button', 'pipe-link', 'Not right? Ask AI', { type: 'button', onclick: () => build(true) }); top.appendChild(again); }
    preview.append(top, chain(steps));
    if (plan.note) preview.appendChild(el('div', 'pipe-note', plan.note));
    const need = steps[0].in;
    const acts = el('div', 'pipe-pacts');
    const input = need.includes('url') ? el('input', 'pipe-input', null, { type: 'text', value: plan.url || '', placeholder: 'Paste a link (https://…)' }) : null;
    if (input) input.setAttribute('aria-label', 'Link');
    const go = () => quietly(async () => {
      const value = await inputFor(need, input ? input.value : planFile);
      if (value == null) return;
      await call('start', { name: plan.name, steps: steps.map(s => s.ref), input: value });
      say('Started — progress is shown under Recent runs.', false); showRuns();
    });
    acts.append(...(input ? [input] : []), btn('Run once', 'primary', go),
      btn('Save as pipeline', '', () => edit({ name: plan.name, steps: steps.map(s => s.ref), desc: planText.slice(0, 80), icon: '⛓' })));
    preview.appendChild(acts);
  }

  /** 按第一步要吃的东西拿输入：链接直接用，文件就弹窗选，代码项目不用给 */
  async function inputFor(need, given) {
    if (need.includes('project')) return '';
    if (need.includes('url')) { if (!/https?:\/\//i.test(given || '')) throw new Error('Paste a link that starts with http or https'); return given; }
    if (given) return given;
    return call('pick', need);
  }

  /* ── 我的流水线 ── */
  function drawMine() {
    mine.textContent = '';
    mine.appendChild(el('h3', 'pipe-h', 'My pipelines'));
    if (!D.items.length) mine.appendChild(el('div', 'auto-empty', 'No pipelines yet. Describe a job above, or build one step by step.'));
    for (const p of D.items) {
      const card = el('div', 'pipe-card' + (p.ready ? '' : ' off'));
      card.dataset.id = p.id;
      const top = el('div', 'pipe-ctop');
      const txt = el('div', 'pipe-ctext');
      txt.append(el('div', 'pipe-name', p.name), el('div', 'pipe-desc', p.ready ? p.desc || '' : p.why));
      const acts = el('div', 'auto-acts');
      if (confirming === p.id) acts.append(btn('Confirm delete', 'danger', () => quietly(async () => { confirming = null; await call('remove', p.id); })), btn('Cancel', 'ghost', () => { confirming = null; drawMine(); }));
      else {
        const run = btn(p.running ? 'Running…' : 'Run', 'primary', () => runSaved(p));
        run.disabled = !p.ready || p.running;
        acts.append(run, btn('Edit', 'ghost', () => edit(p)), btn('Delete', 'ghost', () => { confirming = p.id; drawMine(); }));
      }
      top.append(el('span', 'pipe-icon', p.icon || '⛓'), txt, acts);
      card.append(top, chain(p.steps));
      if (asking === p.id) {
        const row = el('div', 'pipe-pacts');
        const input = el('input', 'pipe-input', null, { type: 'text', placeholder: 'Paste a link (https://…)' });
        input.setAttribute('aria-label', 'Link for ' + p.name);
        const start = () => quietly(async () => { await call('start', { id: p.id, input: await inputFor(p.input, input.value) }); asking = null; say('Started: ' + p.name, false); });
        input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) start(); });
        row.append(input, btn('Start', 'primary', start), btn('Cancel', 'ghost', () => { asking = null; drawMine(); }));
        card.appendChild(row);
        setTimeout(() => input.focus());
      }
      mine.appendChild(card);
    }
  }
  async function startSaved(p, file) {
    const value = await inputFor(p.input, file || '');
    if (value == null) return false;
    await call('start', { id: p.id, input: value });
    say('Started: ' + p.name, false); showRuns();
    return true;
  }
  function runSaved(p) {
    if (p.input.includes('url')) { asking = p.id; drawMine(); return; }
    quietly(() => startSaved(p));
  }

  /* ── 最近运行 ── */
  const when = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return (d.toDateString() === new Date().toDateString() ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ') + p(d.getHours()) + ':' + p(d.getMinutes()); };
  const STATUS = { running: 'Running', ok: 'Done', fail: 'Stopped at a failed step', stopped: 'Stopped' };
  function drawRuns() {
    runs.textContent = '';
    runs.classList.toggle('hidden', !!editing || !D.runs.length);
    const h = el('div', 'pipe-hrow');
    h.appendChild(el('h3', 'pipe-h', 'Recent runs'));
    if (D.runs.some(r => r.status !== 'running')) h.appendChild(btn('Clear', 'ghost', () => quietly(() => call('clearRuns'))));
    runs.appendChild(h);
    if (!D.runs.length) { runs.appendChild(el('div', 'pipe-none', 'Runs show up here, step by step. Click a finished step to open what it made.')); return; }
    for (const r of D.runs.slice(0, 8)) {
      const row = el('div', 'pipe-run r-' + r.status);
      row.dataset.id = r.id;
      const top = el('div', 'pipe-ctop');
      const txt = el('div', 'pipe-ctext');
      const done = r.steps.filter(s => s.status === 'ok').length;
      txt.append(el('div', 'pipe-name', r.name), el('div', 'pipe-desc', when(r.at) + ' · ' + STATUS[r.status] + (r.status === 'running' ? ` (${done + 1}/${r.steps.length})` : '') + (r.input.value ? ' · ' + (r.input.type === 'url' ? r.input.value : base(r.input.value)) : '')));
      const acts = el('div', 'auto-acts');
      const result = r.steps.at(-1).product;
      if (r.status === 'running') acts.appendChild(btn('Stop', 'ghost', () => quietly(() => call('stop', r.id))));
      else if (r.status !== 'ok') acts.appendChild(btn('Continue from step ' + (r.steps.findIndex(s => s.status !== 'ok') + 1), 'primary', () => quietly(async () => { await call('resume', r.id); say('Continuing: ' + r.name, false); showRuns(); }), 'Re-run from the step that stopped, reusing the files already made'));
      if (result) acts.append(btn('Open result', 'primary', () => quietly(() => call('open', result))), btn('Show in folder', 'ghost', () => quietly(() => call('reveal', result))));
      top.append(txt, acts);
      row.append(top, chain(r.steps, { click: true, ends: false }));
      for (const s of r.steps.filter(x => x.status === 'ok' && x.note)) row.appendChild(el('div', 'pipe-note', s.label + ': ' + s.note));
      const bad = r.steps.find(s => s.status === 'fail');
      if (bad && bad.note) row.appendChild(el('div', 'pipe-fail', bad.label + ': ' + bad.note));
      runs.appendChild(row);
    }
  }

  /* ── 编辑：一步步拼，只列能接上的步骤 ── */
  function edit(p) {
    editing = { id: p.id || '', name: p.name || '', desc: p.desc || '', icon: p.icon || '⛓', steps: [...(p.steps || []).map(s => typeof s === 'string' ? s : s.ref)], template: p.template };
    drawEditor();
  }
  function drawEditor() {
    const on = !!editing;
    editor.classList.toggle('hidden', !on);
    for (const s of [builder, mine]) s.classList.toggle('hidden', on);
    runs.classList.toggle('hidden', on || !D.runs.length);
    titleBox.querySelector('h2').textContent = on ? (editing.id ? 'Edit pipeline' : 'New pipeline') : 'Pipelines';
    drawFoot();
    if (!on) return;
    editor.textContent = '';
    const byRef = new Map(D.steps.map(s => [s.ref, s]));
    const name = el('input', 'pipe-input', null, { type: 'text', value: editing.name, maxLength: 40, placeholder: 'Name' });
    name.setAttribute('aria-label', 'Name');
    name.oninput = () => { editing.name = name.value; };
    const desc = el('input', 'pipe-input', null, { type: 'text', value: editing.desc, maxLength: 80, placeholder: 'What it is for (optional)' });
    desc.setAttribute('aria-label', 'Description');
    desc.oninput = () => { editing.desc = desc.value; };
    const f1 = el('label', 'auto-field'); f1.append(el('span', '', 'Name'), name);
    const f2 = el('label', 'auto-field'); f2.append(el('span', '', 'Description'), desc);
    const list = el('ol', 'pipe-elist');
    let cur = null;
    editing.steps.forEach((ref, i) => {
      const s = byRef.get(ref);
      const bad = s && cur && !s.in.includes(cur);
      const li = el('li', 'pipe-eitem' + (!s || bad ? ' bad' : ''));
      const txt = el('div', 'pipe-ctext');
      txt.append(el('div', 'pipe-name', s ? s.label : ref + ' (not installed)'),
        el('div', 'pipe-desc', s ? (bad ? `Can't take ${T(cur).toLowerCase()}` : `Takes ${s.in.map(T).join(' / ').toLowerCase()} · makes ${T(s.out).toLowerCase()}`) + (s.plugin ? ' · ' + s.plugin : '') : 'Install its plugin, or remove this step'));
      const move = (d) => { const a = editing.steps; [a[i], a[i + d]] = [a[i + d], a[i]]; drawEditor(); };
      const up = btn('↑', 'ghost', () => move(-1), 'Move up'), down = btn('↓', 'ghost', () => move(1), 'Move down');
      up.disabled = i === 0; down.disabled = i === editing.steps.length - 1;
      up.setAttribute('aria-label', 'Move step ' + (i + 1) + ' up'); down.setAttribute('aria-label', 'Move step ' + (i + 1) + ' down');
      const rm = btn('Remove', 'ghost', () => { editing.steps.splice(i, 1); drawEditor(); });
      const acts = el('div', 'auto-acts'); acts.append(up, down, rm);
      li.append(el('span', 'pipe-num', String(i + 1)), txt, acts);
      list.appendChild(li);
      cur = s ? s.out : null;
    });
    // 只列能接在最后一步后面的
    const fits = D.steps.filter(s => !editing.steps.length || (cur && s.in.includes(cur)));
    const add = el('select', 'grow');
    add.setAttribute('aria-label', 'Add a step');
    add.appendChild(el('option', '', editing.steps.length ? (fits.length ? `Add a step that takes ${T(cur).toLowerCase()}…` : 'Nothing installed can take ' + T(cur).toLowerCase()) : 'Choose the first step…', { value: '' }));
    for (const s of fits) add.appendChild(el('option', '', `${s.label} — makes ${T(s.out).toLowerCase()}${s.plugin ? ' (' + s.plugin + ')' : ''}`, { value: s.ref }));
    add.disabled = !fits.length || editing.steps.length >= 8;
    add.onchange = () => { if (add.value) { editing.steps.push(add.value); drawEditor(); } };
    const f3 = el('div', 'auto-field'); f3.append(el('span', '', 'Steps'), list, add);
    editor.append(f1, f2, f3);
    if (editing.steps.length) editor.appendChild(chain(editing.steps.map(r => byRef.get(r) || { ref: r, label: r, missing: true })));
    setTimeout(() => { if (!editor.contains(document.activeElement)) name.focus(); });
  }
  function drawFoot() {
    foot.textContent = '';
    if (editing) foot.append(el('span', 'pipe-msg auto-error'), btn('Cancel', 'ghost', () => { editing = null; drawEditor(); drawAll(); }),
      btn('Save', 'primary', () => quietly(async () => { await call('save', editing); editing = null; drawEditor(); await reload(); say('Saved', false); })));
    else foot.append(el('span', 'pipe-msg auto-error'), btn(AI.on ? 'AI settings' : 'Set up AI', 'ghost', () => openAi()), btn('New pipeline', 'primary', () => edit({})));
  }

  /* ── AI 设置 ── key 只在本机加密保存；只有运行“AI 整理”或让 AI 组装时才会发请求 */
  const aiSec = el('section', 'pipe-editor hidden');
  async function openAi() { if (editing) return; aiOpen = true; await quietly(async () => { AI = await call('aiView'); }); drawAiView(); }
  function closeAi() { aiOpen = false; drawAiView(); drawAll(); }
  function drawAiView() {
    aiSec.classList.toggle('hidden', !aiOpen);
    for (const sct of [builder, mine]) sct.classList.toggle('hidden', aiOpen);
    runs.classList.toggle('hidden', aiOpen || !D.runs.length);
    titleBox.querySelector('h2').textContent = aiOpen ? 'AI settings' : 'Pipelines';
    titleBox.querySelector('p').textContent = aiOpen ? 'Use your own AI service. Nothing is sent until an AI step runs.' : 'Chain plugins together: what one step makes, the next step takes. Everything runs on this computer.';
    if (!aiOpen) { drawFoot(); return; }
    aiSec.textContent = '';
    const prov = el('select', 'grow');
    prov.setAttribute('aria-label', 'Provider');
    for (const p of AI.providers) prov.appendChild(el('option', '', p.name, { value: p.id }));
    prov.value = AI.provider;
    const url = el('input', 'pipe-input', null, { type: 'text', value: AI.baseUrl, placeholder: '' });
    const model = el('input', 'pipe-input', null, { type: 'text', value: AI.model, placeholder: '' });
    const key = el('input', 'pipe-input', null, { type: 'password', autocomplete: 'off', placeholder: AI.on ? 'Saved — leave empty to keep it' : 'Paste your API key' });
    url.setAttribute('aria-label', 'Address'); model.setAttribute('aria-label', 'Model'); key.setAttribute('aria-label', 'API key');
    const fill = () => { const p = AI.providers.find(x => x.id === prov.value) || {}; url.placeholder = p.baseUrl || ''; model.placeholder = p.model || 'Model name'; };
    prov.onchange = () => { url.value = ''; model.value = ''; fill(); }; fill();
    const field = (label, node, hint) => { const f = el('label', 'auto-field'); f.append(el('span', '', label), node); if (hint) f.appendChild(el('span', 'auto-hint', hint)); return f; };
    aiSec.append(
      el('p', 'auto-intro', 'Optional. With AI set up, pipelines can write real notes (summary, key points, to-dos), and the one-sentence builder can handle requests the rules don\'t understand. Everything else stays offline.'),
      field('Service', prov), field('Address', url, 'Leave empty for the default'), field('Model', model, 'Leave empty for the default'),
      field('API key', key, AI.secure ? 'Stored encrypted with the system keychain, only on this computer.' : 'This computer cannot store keys securely, so AI cannot be saved here.'),
      el('p', 'auto-hint', 'When an “AI notes” step runs, the transcript text is sent to the service above. When the AI builds a pipeline, only your sentence and the list of step names are sent.'));
    foot.textContent = '';
    const save = btn('Test and save', 'primary', () => quietly(async () => {
      save.disabled = true; save.textContent = 'Testing…';
      try { const r = await call('aiSave', { provider: prov.value, baseUrl: url.value, model: model.value, apiKey: key.value }); AI = r.view; key.value = ''; say('Connected — the model answered “' + r.answer + '”. Saved.', false); syncAi(); }
      finally { save.disabled = false; save.textContent = 'Test and save'; }
    }));
    foot.append(el('span', 'pipe-msg auto-error'));
    if (AI.on) foot.appendChild(btn('Turn off AI', 'danger', () => quietly(async () => { AI = await call('aiClear'); syncAi(); drawAiView(); say('AI turned off; the key was deleted.', false); })));
    foot.append(btn('Back', 'ghost', closeAi), save);
    setTimeout(() => key.focus());
  }
  function syncAi() {
    aiBtn.textContent = AI.on ? '✦ AI: ' + AI.name.replace(/ \(.*\)$/, '') : 'AI: off';
    aiBtn.classList.toggle('on', AI.on);
    aiBtn.title = AI.on ? 'AI is on (' + AI.model + '). Click to change' : 'Set up AI for smarter notes and pipeline building';
  }

  function drawAll() { if (editing || aiOpen) return; drawMine(); drawRuns(); }
  async function reload() {
    D = await call('list');
    AI = await call('aiView').catch(() => AI); syncAi();
    const n = D.runs.filter(r => r.status === 'running').length;
    $('pipeCount').textContent = n ? n + ' running' : String(D.items.length || '—');
    $('pipeCount').classList.toggle('live', !!n);
    if (isOpen()) drawAll();
    if (isOpen() && !editing && !aiOpen) drawFoot();
    window.dispatchEvent(new Event('pipes-changed'));
  }

  /** 打开：可带一句话（命令面板来的）或一个起始文件（存储箱来的） */
  async function open(opts = {}) {
    if (!isOpen()) {
      closeStoreModal();
      opener = document.activeElement;
      editing = confirming = asking = null; aiOpen = false; aiSec.classList.add('hidden');
      back.classList.remove('hidden');
      body.replaceChildren(builder, runs, mine, editor, aiSec);
      drawEditor();
    }
    if (opts.file !== undefined) { planFile = opts.file || ''; drawFrom(); }
    await quietly(reload);
    if (opts.sentence) { sentence.value = opts.sentence; await build(); }
    else if (opts.file && !plan) { plan = null; drawPreview(); }
    if (!editing) sentence.focus();
  }
  function close() {
    back.classList.add('hidden');
    editing = null;
    if (opener && opener.isConnected) opener.focus();
  }
  back.addEventListener('mousedown', e => { if (e.target === back && !editing && !aiOpen) close(); });
  window.addEventListener('keydown', e => {
    if (!isOpen() || e.isComposing) return;
    if (e.key === 'Escape') { if (aiOpen) closeAi(); else if (editing) { editing = null; drawEditor(); drawAll(); } else close(); }
    else if (e.key === 'Tab') {
      const all = [...box.querySelectorAll('button,input,select')].filter(x => x.offsetParent && !x.disabled);
      const edge = e.shiftKey ? all[0] : all[all.length - 1];
      if (document.activeElement === edge || !box.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus(); }
    }
  });
  window.wb.onEvent(m => { if (m.type === 'pipe-changed') quietly(reload); });
  $('btnPipes').onclick = () => open();
  window.Pipes = {
    open, reload,
    list: () => D,
    /** 首页模块用：直接跑一条已存的流水线 */
    async run(id, file) {
      const p = D.items.find(x => x.id === id) || (() => { throw new Error('This pipeline no longer exists'); })();
      if (!p.ready) throw new Error(p.why || 'This pipeline cannot run yet');
      if (p.input.includes('url') && !file) { await open(); asking = id; drawMine(); return false; }
      return startSaved(p, file);
    }
  };
  quietly(reload);
})();
