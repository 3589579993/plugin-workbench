// 朋友圈助手 · 自带界面
// 和宿主：只用 ready / run(actionId) / notify，接收 host-init / action-started / output / action-exit。
// 和引擎：打开时运行「启动引擎」（已在运行则运行「查询引擎地址」），从输出里拿到本机端口和口令，之后用 fetch 读写草稿。
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STEP_LIST = [['import', 'Import'], ['pick', 'Puzzle'], ['grade', 'Palette'], ['layout', 'Layout'], ['caption', 'Documentation'], ['export', 'Export']];
const REQUIRED = ['import-phone', 'import-folder', 'pick-photos', 'color-grade', 'layout', 'write-caption', 'export', 'preferences', 'ai-settings', 'engine', 'engine-info'];
const STEP_TITLE = { 'import-phone': 'Import from a mobile phone', 'import-folder': 'Import from Folder', 'pick-photos': 'Pick a photo.', 'color-grade': 'Palette', layout: 'Layout', 'write-caption': 'Write a book.', export: 'Export the release package', preferences: 'My preference.', 'ai-settings': 'AI Settings' };

const app = {
  actions: {}, engine: null, st: null, view: 'import', running: {}, waiters: {}, analyzing: new Set(), analyzeTotal: 0, analyzeDone: 0,
  swapFrom: null, detail: null, gradeFocus: null, ref: null, exportProgress: null, draftsList: null, aiForm: null, ver: Date.now()
};

// ── 宿主通信 ──────────────────────────────────────────────
const post = msg => parent.postMessage(msg, '*');
function hostRun(name) {
  const a = app.actions[name];
  if (!a) return Promise.resolve(1);
  if (app.running[name]) return app.running[name].promise;
  let resolve; const promise = new Promise(r => { resolve = r; });
  app.running[name] = { promise, resolve, started: false };
  post({ type: 'run', actionId: a.id });
  setTimeout(() => { const r = app.running[name]; if (r && !r.started && r.promise === promise) { delete app.running[name]; resolve(1); renderAll(); } }, 8000);
  renderAll();
  return promise;
}
window.addEventListener('message', ev => {
  if (ev.source !== parent) return;
  const m = ev.data || {};
  const name = m.actionId ? m.actionId.slice(m.actionId.lastIndexOf(':') + 1) : '';
  if (m.type === 'host-init') onInit(m);
  else if (m.type === 'action-started') {
    if (!app.running[name]) { let resolve; const promise = new Promise(r => { resolve = r; }); app.running[name] = { promise, resolve }; }
    app.running[name].started = true;
    if (STEP_TITLE[name]) logLine('▶ ' + STEP_TITLE[name], 'h');
    renderAll();
  } else if (m.type === 'workspace-message' && m.name === 'engine-ready') {
    connect(m.data);
  } else if (m.type === 'output') onOutput(name, m.text || '');
  else if (m.type === 'action-exit') {
    const r = app.running[name]; delete app.running[name];
    if (r) r.resolve(m.code);
    if (name === 'engine') { app.engine = null; showConnect('Engine stopped.', 'Click the button below restart; or run the Start Engine in the host\'s action list', true); }
    else if (name === 'engine-info' && m.code !== 0 && !app.engine) hostRun('engine');
    else if (STEP_TITLE[name]) { logLine(m.stopped ? 'Stopped' : m.code === 0 ? '* Completed' : 'Failed (exit code) ' + m.code + '）', m.code === 0 ? 'ok' : 'err'); refresh(); }
    renderAll();
  }
});
function onInit(m) {
  app.actions = {};
  for (const a of m.actions || []) app.actions[a.id.slice(a.id.lastIndexOf(':') + 1)] = a;
  const missing = REQUIRED.filter(k => !app.actions[k]);
  if (missing.length) return showConnect('Plugin interface is out of date', 'Missing actions: ' + missing.join(', ') + '. Reinstall the plugin and try again.');
  if (app.engine || app.running.engine || app.running['engine-info']) return;
  const eng = app.actions.engine;
  if (eng.available === false) return showConnect('The current system is not supported', eng.unavailableReason || '');
  showConnect('Connecting...', 'We\'re starting a friend circle assistant engine.');
  hostRun(eng.running ? 'engine-info' : 'engine');
}
let outBuf = {};
function onOutput(name, text) {
  outBuf[name] = (outBuf[name] || '') + text;
  let i;
  while ((i = outBuf[name].indexOf('\n')) >= 0) {
    const line = outBuf[name].slice(0, i).replace(/\r$/, ''); outBuf[name] = outBuf[name].slice(i + 1);
    if (STEP_TITLE[name]) logLine(line);
  }
}
function showConnect(text, hint, retry) {
  $('connect').classList.remove('hidden');
  $('connectText').textContent = text; $('connectHint').textContent = hint || '';
  $('retry').classList.toggle('hidden', !retry);
  $('engineState').innerHTML = '<span class="dot off"></span>Engine not connected';
}
$('retry').onclick = () => { showConnect('Connecting...', 'We\'re starting a friend circle assistant engine.'); hostRun('engine'); };

// ── 引擎接口 ──────────────────────────────────────────────
async function connect(info) {
  app.engine = { base: 'http://127.0.0.1:' + info.port, token: info.token };
  try { await refresh(); } catch (e) { app.engine = null; return showConnect('It\'s not connected to the engine.', e.message, true); }
  $('connect').classList.add('hidden');
  $('engineState').innerHTML = '<span class="dot"></span>Engine connected.';
  app.view = STEP_LIST.some(s => s[0] === app.st.draft.step) ? app.st.draft.step : 'import';
  if (app.st.memory.needsOnboarding) app.view = 'prefs';
  renderAll();
}
async function api(method, url, body, raw) {
  if (!app.engine) throw new Error('Engine not connected');
  const r = await fetch(app.engine.base + url, {
    method, headers: { 'x-token': app.engine.token, 'content-type': raw ? 'image/jpeg' : 'application/json' },
    body: body === undefined ? undefined : raw ? body : JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || ('Request Failed ' + r.status));
  return j;
}
const imgUrl = (kind, id) => `${app.engine.base}/api/img/${kind}/${id}?t=${encodeURIComponent(app.engine.token)}&v=${app.ver}`;
async function refresh() {
  app.st = await api('GET', '/api/state');
  renderAll();
  queueAnalysis();
  schedulePoll();
}
let pollTimer = null;
function schedulePoll() {
  clearTimeout(pollTimer);
  const busy = Object.keys(app.running).some(k => STEP_TITLE[k]) || (app.st && app.st.phone.import && app.st.phone.import.active);
  if (busy) pollTimer = setTimeout(() => refresh().catch(() => {}), 1500);
}
async function act(fn) {
  try { await fn(); } catch (e) { toast(e.message, 'err'); }
}
function toast(text, kind) { logLine((kind === 'err' ? '[Failure] ' : '') + text, kind); if (kind === 'err') post({ type: 'notify', text: 'Friends circle assistant:' + text }); }
/** 运行清单里的某个步骤动作，结束后刷新 */
async function runStep(name) {
  const code = await hostRun(name);
  await refresh().catch(() => {});
  return code;
}

// ── 进度日志 ──────────────────────────────────────────────
function logLine(text, cls) {
  if (!text) return;
  const div = document.createElement('div');
  if (!cls) cls = /^\[OK\]|^结论/.test(text) ? 'ok' : /^\[警告\]/.test(text) ? 'warn' : /^\[失败\]/.test(text) ? 'err' : /^==/.test(text) ? 'h' : '';
  if (cls) div.className = cls;
  div.textContent = text;
  $('log').appendChild(div);
  $('log').scrollTop = $('log').scrollHeight;
}
$('clearLog').onclick = () => { $('log').innerHTML = ''; };

// ── 照片分析：生成缩略图 + 预筛指标（在界面里用 canvas 算）──────────
function queueAnalysis() {
  const d = app.st.draft;
  const todo = d.photos.filter(p => !p.unsupported && (!p.metrics || !p.thumb) && !app.analyzing.has(p.id));
  if (!todo.length) return;
  if (!app.analyzing.size) { app.analyzeTotal = 0; app.analyzeDone = 0; }
  app.analyzeTotal += todo.length;
  todo.forEach(p => app.analyzing.add(p.id));
  const queue = [...todo];
  const draftId = d.id;
  const worker = async () => {
    while (queue.length) {
      const p = queue.shift();
      try {
        const img = await Imaging.loadImage(imgUrl('orig', p.id));
        const thumb = await Imaging.toJpeg(Imaging.drawScaled(img, 1024), 0.85);
        if (app.st.draft.id !== draftId) return;
        await api('PUT', `/api/photos/${p.id}/thumb`, thumb, true);
        await api('POST', `/api/photos/${p.id}/metrics`, Imaging.metrics(img));
      } catch (e) {
        if (app.st.draft.id === draftId) await api('POST', `/api/photos/${p.id}/metrics`, { unsupported: true }).catch(() => {});
        logLine(`[Warning] ${p.name}: This photo format is not supported and can be replaced with compatible formats in the cell phone album`, 'warn');
      }
      app.analyzing.delete(p.id); app.analyzeDone++;
      if (app.analyzeDone % 4 === 0 || !app.analyzing.size) refresh().catch(() => {});
      else renderTip();
    }
  };
  worker(); worker();
}

// ── 渲染 ────────────────────────────────────────────────
const isRunning = name => !!app.running[name];
const aiOn = () => app.st.ai.configured;
const photo = id => app.st.draft.photos.find(p => p.id === id);
function phImg(p, opts = {}) {
  if (!p) return '<div class="ph"><div class="ph-empty">Deleted</div></div>';
  const inner = p.unsupported ? '<div class="ph-empty">Format Not Supported<br>Change to JPG.</div>' : p.thumb ? `<img loading="lazy" src="${imgUrl('thumb', p.id)}" alt="">` : '<div class="ph-empty">Analysis...</div>';
  return `<div class="ph ${opts.cls || ''}" data-id="${p.id}" ${opts.attrs || ''} title="${esc(p.name)}">${inner}${opts.tag ? `<span class="tag ${opts.tagCls || ''}">${esc(opts.tag)}</span>` : ''}${opts.score != null ? `<span class="score">${Number(opts.score).toFixed(1)}</span>` : ''}${opts.x ? `<button class="x" data-act="${opts.x}" data-id="${p.id}♪ Title= Removed ♪</button>` : ''}</div>`;
}
function renderAll() {
  if (!app.st) return;
  const d = app.st.draft;
  $('draftLabel').textContent = `Draft ${d.id} · ${d.photos.length} Photo${d.aiCalls ? ` • Called AI ${d.aiCalls} Numbers` : ''}`;
  $('navPrefs').classList.toggle('on', app.view === 'prefs');
  $('navAi').classList.toggle('on', app.view === 'ai');
  const order = STEP_LIST.map(s => s[0]), cur = order.indexOf(d.step);
  const stale = { layout: d.layout.stale, caption: d.caption.stale };
  $('steps').innerHTML = STEP_LIST.map(([k, n], i) => `<button data-step="${k}" class="${app.view === k ? 'on' : ''} ${i <= cur ? 'done' : ''}"><span class="n">${i + 1}</span>${n}${stale[k] ? '<span class="stale" title="前面的步骤改过，需要重新生成">●</span>' : ''}</button>`).join('');
  const views = { import: viewImport, pick: viewPick, grade: viewGrade, layout: viewLayout, caption: viewCaption, export: viewExport, prefs: viewPrefs, ai: viewAi };
  const keepScroll = window.scrollY;
  const focused = document.activeElement && document.activeElement.id;
  const sel = focused && document.activeElement.selectionStart;
  if (!($('main').contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && document.activeElement.dataset.live)) {
    $('main').innerHTML = views[app.view]();
    if (focused && $(focused)) { $(focused).focus(); try { $(focused).setSelectionRange(sel, sel); } catch (_) {} }
    afterRender[app.view] && afterRender[app.view]();
  }
  window.scrollTo(0, keepScroll);
  renderTip();
}
function renderTip() {
  const n = app.analyzing.size;
  const parts = [];
  if (n) parts.push(`Analysing photos. ${app.analyzeDone} / ${app.analyzeTotal}( Generate thumbnails, check clarity)`);
  const runningSteps = Object.keys(app.running).filter(k => STEP_TITLE[k]);
  if (runningSteps.length) parts.push('Under implementation:' + runningSteps.map(k => STEP_TITLE[k]).join('、') + '(can click \"   stop\" on host card)');
  $('tip').innerHTML = parts.map(esc).join('<br>') + (n ? `<div class="progress"><i style="width:${app.analyzeTotal ? app.analyzeDone / app.analyzeTotal * 100 : 0}%"></i></div>` : '');
}
const afterRender = {};
const needAi = text => aiOn() ? '' : `<p class="muted small">💡 ${text || 'Configure AI with better effect'}：<button class="link" data-act="goAi">Go AI Settings</button></p>`;
const staleBanner = flag => flag ? '<div class="banner warn">The first step has been reversed and the results of this step need to be regenerated.</div>' : '';
const nextBtn = (to, label) => `<div class="row end" style="margin-top:16px"><button class="primary big" data-step="${to}">${label} →</button></div>`;

// 1. 导入
function viewImport() {
  const d = app.st.draft, im = app.st.phone.import;
  const active = im && im.active && im.draftId === d.id;
  const usable = d.photos.filter(p => !p.unsupported).length;
  return `<div class="card">
    <h2>Step 1: Import photos</h2>
    <p class="muted">Scans directly from the mobile album, without first having to store it in the folder. The original image is only copied into the draft and will never be modified.</p>
    <div class="row" style="margin-top:12px">
      <button class="primary big" data-act="importPhone" ${isRunning('import-phone') || !app.st.lan ? 'disabled' : ''}>    Import from mobile phone</button>
      <button class="big" data-act="importFolder" ${isRunning('import-folder') ? 'disabled' : ''}>    Import from Folder</button>
    </div>
    ${!app.st.lan ? '<div class="banner warn">The computer is not connected to the local area network. It cannot sweep the map. It can be imported from a folder.</div>' : ''}
    ${active ? `<div class="qr"><div class="code">${im.qr || ''}</div><div class="grow">
        <p><b>Cell phones and computers with a Wi-Fi, micromail or camera scan.</b></p>
        <p class="muted small">On the mobile phone page, click "Select a Photo" will open up the system album, which will be available for more selection.</p>
        <p class="muted small">If Windows Firewall prompts you, allow access on your private network so your phone can connect.</p>
        <p>Received <b>${im.received}</b> Chang... 10 minutes without a new photo will automatically expire.</p>
        <button data-act="stopPhone">Finished Import</button>
        <details><summary>Can't you get a cell phone on the web?</summary><ol class="small muted" style="padding-left:18px;margin:4px 0">
          <li>Confirming cell phone connection:<b>The same Wi-Fi as the computer</b>(not 4G/5G) and turn off VPN/ proxy on the phone.</li>
          <li>The schools, companies, and mall Wi-Fi have mostly turned on "equipment isolation," and mobile phones have no access to computers.<b>Hotphones.</b>Then regenerate two-dimensional codes or use home Wi-Fi.</li>
          <li>When computers open the "enhanced mode / TUN mode" of proxy software, they may block access to the cell phone and turn it off before they try.</li>
          <li>Still no: Sending photos to computers using space-separated distribution, micromail file transfer assistants, etc., and then " Importing from folders".</li>
        </ol><p class="small muted">You can also enter directly in a mobile browser:${esc(im.url || '')}</p></details></div></div>` : im && !im.active && im.endReason === 'expired' && im.draftId === d.id ? '<div class="banner warn">The two-dimensional code is disabled (10 minutes without new uploads).</div>' : ''}
  </div>
  <div class="card">
    <div class="row"><h3 class="grow" style="margin:0">Photos (${d.photos.length} Chang.${d.photos.length - usable ? `，${d.photos.length - usable} Format Not Supported` : ''}）</h3><span class="muted small">Sort by time of shoot</span></div>
    ${d.photos.length ? `<div class="grid" style="margin-top:8px">${d.photos.map(p => phImg(p, { x: 'removePhoto', tag: p.unsupported ? 'Not supported' : '', tagCls: 'bad' })).join('')}</div>` : '<p class="muted" style="padding:24px 0;text-align:center">No pictures yet.</p>'}
    ${usable ? nextBtn('pick', 'Next step: Picking photos') : ''}
  </div>`;
}

// 2. 挑图
function viewPick() {
  const d = app.st.draft, pk = d.pick;
  const flags = pk.flags || {};
  const scores = pk.scores || {};
  const analyzed = d.photos.filter(p => p.metrics);
  const unscored = analyzed.filter(p => !p.ai).length;
  const calls = Math.ceil(Math.min(60, unscored) / 4);
  const sel = pk.selected || [];
  const filtered = d.photos.filter(p => flags[p.id] && !pk.candidates.includes(p.id));
  const others = pk.candidates.filter(id => !sel.includes(id) && !(pk.alternates || []).includes(id));
  const w = pk.weightsUsed || app.st.memory.weights;
  return `<div class="card">
    <h2>Step 2: Picking photos</h2>
    <p class="muted">The first local screening of paste, exposure problems, repeated photographs, then the final selection of one group (up to two in the same scenario, covering as many different types as possible) is carried out by AI by five points by structure, subject, character, colour, aesthetic.</p>
    <div class="row" style="margin-top:12px">
      <label class="row">Number of sheets <select id="pickCount" style="width:auto">${['', 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<option value="${n}" ${String(pk.count || '') === String(n) ? 'selected' : ''}>${n || 'Auto (up to 9)'}</option>`).join('')}</select></label>
      ${aiOn() ? `<label class="row"><input type="checkbox" id="pickLocal" ${(pk.opts || {}).local ? 'checked' : ''}> AI not required</label>` : ''}
      <button class="primary big" data-act="runPick" ${isRunning('pick-photos') || app.analyzing.size ? 'disabled' : ''}>✨ ${pk.done ? 'Reselect' : 'Start Selection'}</button>
    </div>
    ${app.analyzing.size ? '<p class="muted small">The photographs are still under analysis before they can be selected.</p>' : ''}
    ${aiOn() ? `<p class="muted small">Will call AI about ${calls} Number of times (excessed photographs will not be repeated; up to 60 candidates will be sent to AI at a time).</p>` : needAi('Select now only by clarity and exposure; configure AI to score by aesthetics')}
  </div>
  ${pk.done ? `<div class="card">
    <div class="row"><h3 class="grow" style="margin:0">Selection ${sel.length} Chang. ${pk.usedAi ? '' : '<span class="muted small">(Unused AI)</span>'}</h3>
      <span class="muted small">${app.swapFrom ? 'Now point the alternate or other photo below and switch to the selected one.' : 'If you pick a photo, you can change the map with a little more backup.'}</span></div>
    <div class="grid big" style="margin-top:8px">${sel.map(id => `<div class="pick-item">${phImg(photo(id), { cls: app.swapFrom === id ? 'sel' : '', attrs: 'data-act="pickSel"', score: scores[id] })}<div class="cap">${esc(pk.reasons[id] || '')}</div></div>`).join('')}</div>
    ${sel.length < 9 ? '<p class="muted small">When the number of pages is not enough, the alternate can also be directly added.</p>' : ''}
    <h3>Alternate ${(pk.alternates || []).length} Chang.</h3>
    <div class="grid">${(pk.alternates || []).map(id => phImg(photo(id), { attrs: 'data-act="pickAlt"', score: scores[id], cls: app.swapFrom ? '' : 'dim' })).join('') || '<span class="muted small">No alternates.</span>'}</div>
    ${app.detail && photo(app.detail) ? detailBox(photo(app.detail)) : ''}
    <details ${others.length || filtered.length ? '' : 'hidden'}><summary>Other candidates ${others.length} Chang, sifted. ${filtered.length} Chang.</summary>
      <div class="grid">${others.map(id => phImg(photo(id), { attrs: 'data-act="pickAlt"', score: scores[id], cls: 'dim' })).join('')}</div>
      <h3>Sifted photos (no deleted, put back the candidate)</h3>
      <div class="grid">${filtered.map(p => { const f = flags[p.id]; const why = f.blurry ? 'Maybe we\'ll miss it.' : f.exposure ? 'Exposure issues' : `(Collection) (${f.groupSize} 1 sheet, Zhang)`; return `<div class="pick-item">${phImg(p, { tag: why, tagCls: 'warn', cls: 'dim' })}<button class="link small" data-act="includePhoto" data-id="${p.id}"and put back your candidacy.</button></div>`; }).join('') || '<span class="muted small">Nothing.</span>'}</div>
      ${d.photos.some(p => p.manual === 'include') ? '<p class="muted small">When the candidate returns, the point \"re-selection\" takes effect.</p>' : ''}
    </details>
    <details><summary>Rating weight (%) (${app.st.memory.totalExports ? 'It\'s been fine-tuned according to your habits.' : 'Default'}）</summary>
      <div class="sliders">${app.st.criteria.map(c => `<label>${c.name}<input type="range" min="0" max="60" step="1" data-w="${c.key}" value="${Math.round((w[c.key] || c.weight) * 100)}"><span>${Math.round((w[c.key] || c.weight) * 100)}%</span></label>`).join('')}</div>
      <div class="row" style="margin-top:8px"><button data-act="rescore">Reload with new weight (not call AI)</button><button class="link" data-act="resetWeights">Restore Default</button></div>
    </details>
    ${sel.length ? nextBtn('grade', 'Next step: Palette') : ''}
  </div>` : ''}`;
}
function detailBox(p) {
  if (!p.ai) return `<div class="banner">「${esc(p.name)}There are no AI scores (based on local resolution).</div>`;
  return `<div class="banner"><b>${esc(p.name)}</b> · ${esc(app.st.categories[p.ai.category] || '')} · ${esc(p.ai.comment)}
    <table class="score-table">${app.st.criteria.map(c => `<tr><td>${c.name}</td><td>${p.ai.scores[c.key] == null ? 'No score' : p.ai.scores[c.key]}</td><td class="muted">${esc(p.ai.reasons[c.key] || '')}</td></tr>`).join('')}</table></div>`;
}

// 3. 调色
const SLIDERS = [['exposure', -2, 2, 0.05], ['contrast', -100, 100, 1], ['highlights', -100, 100, 1], ['shadows', -100, 100, 1], ['whites', -100, 100, 1], ['blacks', -100, 100, 1],
  ['temperature', -100, 100, 1], ['tint', -100, 100, 1], ['saturation', -100, 100, 1], ['vibrance', -100, 100, 1], ['grain', 0, 100, 1], ['vignette', 0, 100, 1], ['sharpen', 0, 100, 1]];
function gradeTargets() { const d = app.st.draft; return (d.pick.selected.length ? d.pick.selected : d.photos.map(p => p.id)).map(photo).filter(p => p && p.thumb && !p.unsupported); }
function viewGrade() {
  const d = app.st.draft, g = d.grade, targets = gradeTargets();
  if (!targets.length) return `<div class="card"><h2>Step 3: Alteration</h2><p class="muted">There are not yet enough colourable photos. Please complete the import and selection.</p></div>`;
  if (!targets.some(p => p.id === app.gradeFocus)) app.gradeFocus = targets[0].id;
  const p = Grade.normalize(g.params);
  return `<div class="card">
    <h2>Step 3: Alteration</h2>
    <p class="muted">Only colours and darks, without re-painting pictures, and the human face and image contents remain the same. By default, the same set of parameters is used for all selected photographs, ensuring the overall style is uniform.</p>
    <div class="compare" id="compare" style="margin-top:12px"><canvas id="cvBefore"></canvas><div class="after" id="afterWrap"><canvas id="cvAfter"></canvas></div><div class="handle" id="handle"></div><span class="lbl" style="left:8px">Original</span><span class="lbl" style="right:8px">Effects</span></div>
    <input type="range" id="split" min="0" max="100" value="50" style="width:100%">
    <div class="row" style="overflow-x:auto;flex-wrap:nowrap">${targets.map(t => `<div style="width:64px;flex:none">${phImg(t, { cls: t.id === app.gradeFocus ? 'sel' : '', attrs: 'data-act="gradeFocus"' })}</div>`).join('')}</div>
    <p class="small" style="margin-top:8px">Current:<b>${esc(g.presetName || 'Original')}</b> · <span class="muted">${esc(Grade.describe(p))}</span>${g.explain ? `<br><span class="muted">${esc(g.explain)}</span>` : ''}</p>
    <div class="row"><button data-act="gradeUndo" ${g.history.length ? '' : 'disabled'}> Undo</button><button data-act="gradeReset">Restore the original</button>
      <input type="text" id="presetName" placeholder="给这个效果起个名字" style="width:180px"><button data-act="savePreset">Save it as my preset.</button></div>
  </div>
  <div class="card">
    <h3 style="margin-top:0">Method 1: Preset Filters</h3>
    <div class="row">${app.st.presets.map(x => `<button class="chip ${g.preset === x.id ? 'on' : ''}" data-act="preset" data-id="${x.id}">${esc(x.name)}${x.builtin ? '' : ' ★'}</button>`).join('')}</div>
    <h3>Method 2: A single line of coloring</h3>
    <div class="row"><input type="text" id="gradeText" class="grow" placeholder="例如：日系通透一点，别太黄 / 再暖一点 / 天空再蓝一点" data-live="1"><button class="primary" data-act="gradeText" ${isRunning('color-grade') ? 'disabled' : ''}> Adjust</button></div>
    <p class="muted small">It can be said on a continuous basis that "bringer" will continue to be adjusted for the current effect.${aiOn() ? 'AI will look at photos to determine parameters.' : 'When it doesn\'t match AI, you use the offline rule to understand the usual narrative.'}</p>
    <h3>Method 3: Re-engineer filter</h3>
    <div class="drop-zone" id="refZone" tabindex="0">${app.ref ? '' : 'Click here to select a reference map, or press Ctrl+V/   V to paste it here.'}</div>
    ${app.ref ? `<div class="ref-box" id="refBox" style="margin-top:8px"><canvas id="cvRef"></canvas><div class="sel-rect hidden" id="refRect"></div></div>
      <p class="muted small">Drag Mouse on Reference Diagram<b>Box Photo Range</b>, remove the App button and text.</p>
      <div class="row"><button class="primary" data-act="refApply" ${isRunning('color-grade') ? 'disabled' : ''}> Repeated Same</button><button data-act="refClear">Change it.</button></div>` : ''}
    <p class="muted small">Note: The reference map is compressed by the platform and the scenes are different. The re-engineer effect is "simple close," which does not guarantee complete consistency. This version does not take a linkshot from a little red book, a shivering, etc., and please upload it after the screenshot.</p>
    <details><summary>Manual Fine-tuning</summary>
      <div class="sliders">${SLIDERS.map(([k, lo, hi, st]) => `<label>${Grade.LABEL[k]}<input type="range" min="${lo}" max="${hi}" step="${st}" data-g="${k}" value="${p[k]}"><span>${p[k]}</span></label>`).join('')}</div>
    </details>
    ${nextBtn('layout', 'Next step: Layout')}
  </div>`;
}
let previewParams = null, previewTimer = null;
afterRender.grade = () => {
  if (!$('compare')) return;
  previewParams = app.st.draft.grade.params;
  drawCompare();
  $('split').oninput = () => setSplit($('split').value);
  if (app.ref) drawRef();
  const zone = $('refZone');
  zone.onclick = () => $('fileRef').click();
  zone.onpaste = e => {
    const item = [...(e.clipboardData || {}).items || []].find(i => i.type.startsWith('image/'));
    if (item) return loadRef(item.getAsFile());
    const txt = e.clipboardData.getData('text');
    if (/https?:\/\//.test(txt)) toast('This version does not take a linkshot: please click in App and paste the screenshot', 'err');
  };
};
async function drawCompare() {
  const p = photo(app.gradeFocus);
  if (!p) return;
  const img = await Imaging.loadImage(imgUrl('thumb', p.id));
  const before = $('cvBefore'), after = $('cvAfter');
  if (!before) return;
  const base = Imaging.drawScaled(img, 1024);
  before.width = after.width = base.width; before.height = after.height = base.height;
  before.getContext('2d').drawImage(base, 0, 0);
  after.getContext('2d').drawImage(base, 0, 0);
  Imaging.applyGrade(after, previewParams);
  after.style.width = $('compare').clientWidth + 'px';
  setSplit($('split').value);
}
function setSplit(v) {
  const w = $('compare').clientWidth;
  $('afterWrap').style.clipPath = `inset(0 0 0 ${v}%)`;
  $('handle').style.left = (w * v / 100) + 'px';
}
$('fileRef').onchange = () => { const f = $('fileRef').files[0]; $('fileRef').value = ''; if (f) loadRef(f); };
async function loadRef(file) {
  const url = URL.createObjectURL(file);
  try { const img = await Imaging.loadImage(url); app.ref = { canvas: Imaging.drawScaled(img, 1024), rect: null }; }
  catch (e) { toast('Can not open message:' + e.message, 'err'); }
  finally { URL.revokeObjectURL(url); }
  renderAll();
}
function drawRef() {
  const cv = $('cvRef'), src = app.ref.canvas;
  cv.width = src.width; cv.height = src.height;
  cv.getContext('2d').drawImage(src, 0, 0);
  const box = $('refBox'), rectEl = $('refRect');
  const showRect = () => {
    const r = app.ref.rect; if (!r) return rectEl.classList.add('hidden');
    const k = cv.clientWidth / cv.width;
    Object.assign(rectEl.style, { left: r.x * k + 'px', top: r.y * k + 'px', width: r.w * k + 'px', height: r.h * k + 'px' });
    rectEl.classList.remove('hidden');
  };
  showRect();
  let start = null;
  const pos = e => { const b = cv.getBoundingClientRect(), k = cv.width / b.width; return { x: Math.max(0, Math.min(cv.width, (e.clientX - b.left) * k)), y: Math.max(0, Math.min(cv.height, (e.clientY - b.top) * k)) }; };
  box.onpointerdown = e => { start = pos(e); box.setPointerCapture(e.pointerId); };
  box.onpointermove = e => { if (!start) return; const q = pos(e); app.ref.rect = { x: Math.min(start.x, q.x), y: Math.min(start.y, q.y), w: Math.abs(q.x - start.x), h: Math.abs(q.y - start.y) }; showRect(); };
  box.onpointerup = () => { start = null; if (app.ref.rect && (app.ref.rect.w < 20 || app.ref.rect.h < 20)) { app.ref.rect = null; showRect(); } };
}

// 4. 排版
function viewLayout() {
  const d = app.st.draft, L = d.layout, sel = d.pick.selected;
  if (!sel.length) return `<div class="card"><h2>Step 4: Layout</h2><p class="muted">Please complete step 2 before the photo is selected.</p></div>`;
  const allowed = app.st.allowedCounts.filter(n => n <= sel.length);
  const order = L.order.length ? L.order : [];
  const cols = order.length === 4 ? 'c2' : order.length === 1 ? 'c1' : 'c3';
  const text = d.caption.text || '(Ments writing in the next step)';
  const T = Imaging.TEMPLATES;
  let preview = '';
  if (L.form === 'multi') preview = `<div class="mgrid ${cols}" id="mgrid">${order.map((id, i) => phImg(photo(id), { attrs: 'draggable="true"', tag: i === 0 ? 'Cover' : order.length === 9 && i === 4 ? 'Centre' : '' })).join('')}</div>`;
  else if (L.form === 'grid9') { const p = photo(order[0] || sel[0]); preview = `<div class="tiles9">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => `<div style="background-image:url('${p ? imgUrl('thumb', p.id) : ''}');background-position:${(i % 3) * 50}% ${Math.floor(i / 3) * 50}%"></div>`).join('')}</div><p class="muted small">Cut it to nine pieces with the cover (1st), selected in 1-9 order at the time of dispatch.</p>`; }
  else { const t = T[L.template] || T.grid2x2; preview = `<canvas id="cvCollage" width="600" height="600" style="width:300px;border-radius:2px;background:#fff"></canvas><p class="muted small">${esc(t.name)}: In order of layout ${t.n} Shape as 1 map.</p>`; }
  return `<div class="card">
    <h2>Step 4: Layout</h2>
    <p class="muted">AI decided to send out a few, which one to cover, how to type; the rules ensured the way the circle of friends was displayed: 4 showed 2 x 2,9 with the second most attractive picture in the middle of the time, and the same one was not close to the other.</p>
    <div class="row" style="margin-top:12px">
      <label class="row">Form <select id="layoutForm" style="width:auto"><option value="multi" ${L.form === 'multi' ? 'selected' : ''}> Normal Multiple Diagrams</option><option value="grid9" ${L.form === 'grid9' ? 'selected' : ''}>Nine House Gechetu</option><option value="collage" ${L.form === 'collage' ? 'selected' : ''}> Puzzle</option></select></label>
      ${L.form === 'collage' ? `<select id="layoutTpl" style="width:auto">${Object.entries(T).map(([k, t]) => `<option value="${k}" ${L.template === k ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>` : ''}
      <label class="row">Number of sheets <select id="layoutCount" style="width:auto"><option value="">${aiOn() ? 'AI Decision' : 'Auto'}</option>${allowed.map(n => `<option value="${n}" ${String(L.wantCount || '') === String(n) ? 'selected' : ''}>${n} Chang.</option>`).join('')}</select></label>
      ${aiOn() ? `<label class="row"><input type="checkbox" id="layoutLocal" ${(L.opts || {}).local ? 'checked' : ''}> AI not required</label>` : ''}
      <button class="primary big" data-act="runLayout" ${isRunning('layout') ? 'disabled' : ''}>🧩 ${aiOn() && !(L.opts || {}).local ? 'AI Layout' : 'Layout by Rules'}</button>
    </div>
    ${needAi('Formatting now in rules; configure AI and select the number, cover and order of the pages after AI')}
    ${staleBanner(L.stale)}
  </div>
  ${order.length ? `<div class="card">
    <div class="row"><h3 class="grow" style="margin:0">Friends Circle Preview</h3>${L.form === 'multi' ? '<span class="muted small">Drag pictures to adjust order</span>' : ''}</div>
    <div class="moment" style="margin-top:8px"><div class="avatar"></div><div><div class="name">I'm...</div><div class="text">${esc(text)}</div>${preview}<div class="muted small" style="margin-top:6px">Just now.</div></div></div>
    ${L.form === 'multi' ? `<div class="row" style="margin-top:8px">Adjust number of sheets:${allowed.map(n => `<button class="chip ${order.length === n ? 'on' : ''}" data-act="setCount" data-n="${n}">${n}</button>`).join('')}</div>` : ''}
    ${L.reasons.length ? `<h3>Layout</h3><ul>${L.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
    ${nextBtn('caption', 'Next step: writing a book')}
  </div>` : ''}`;
}
afterRender.layout = () => {
  const g = $('mgrid');
  if (g) {
    let dragId = null;
    g.querySelectorAll('.ph').forEach(el => {
      el.ondragstart = e => { dragId = el.dataset.id; e.dataTransfer.effectAllowed = 'move'; };
      el.ondragover = e => { e.preventDefault(); el.classList.add('drop'); };
      el.ondragleave = () => el.classList.remove('drop');
      el.ondrop = e => {
        e.preventDefault(); el.classList.remove('drop');
        const order = [...app.st.draft.layout.order], a = order.indexOf(dragId), b = order.indexOf(el.dataset.id);
        if (a < 0 || b < 0 || a === b) return;
        order.splice(b, 0, order.splice(a, 1)[0]);
        act(async () => { await api('POST', '/api/layout', { order, drag: true }); await refresh(); });
      };
    });
  }
  const cv = $('cvCollage');
  if (cv) {
    const L = app.st.draft.layout, t = Imaging.TEMPLATES[L.template] || Imaging.TEMPLATES.grid2x2;
    const urls = (L.order.length ? L.order : app.st.draft.pick.selected).slice(0, t.n).map(id => imgUrl('thumb', id));
    Imaging.renderCollage(urls, L.template, app.st.draft.grade.params, 600, 4).then(c => cv.getContext('2d').drawImage(c, 0, 0)).catch(() => {});
  }
};

// 5. 文案
function viewCaption() {
  const d = app.st.draft, c = d.caption;
  const styles = app.st.styles;
  return `<div class="card">
    <h2>Step 5: Writing</h2>
    <p class="muted">AI looks at photos, writes 3–5 articles in context and style. Just mimics style, not originals; doesn't make up pictures that can't be seen and you don't tell.</p>
    <div class="kv" style="margin-top:12px">
      <span>Organisation (optional)</span><input type="text" id="capOccasion" data-live="1" value="${esc(c.occasion)}"placeholder = "for example, a college roommate's graduation trip"
      <span>Style</span><div class="row">${styles.map(s => `<button class="chip ${c.styleId === s.id ? 'on' : ''}" data-act="capStyle" data-id="${s.id}" title="${esc(s.builtin ? '' : 'My style card.')}">${esc(s.name)}${s.builtin ? '' : ' ★'}</button>`).join('')}<button class="chip ${c.styleId === 'ref' ? 'on' : ''}"data-act="capStyle" data-id="ref"</button></div>
    </div>
    ${c.styleId === 'ref' ? `<p style="margin-top:8px">Paste a piece of paper that you like, AI analyses a style card:</p><textarea id="capRef" data-live="1" placeholder="直接复制粘贴文案文字（本版不从链接抓取）">${esc(c.refText)}</textarea>${aiOn() ? '' : '<div class="banner warn">ALI: Configure the AI settings first.</div>'}` : ''}
    ${c.styleCard && c.styleId === 'ref' ? `<div class="banner">Cassidy style${esc(c.styleCardName || '')}」：${esc(Object.entries(app.st.cardFields).map(([k, n]) => c.styleCard[k] ? `${n} ${Array.isArray(c.styleCard[k]) ? c.styleCard[k].join('–') : c.styleCard[k]}` : '').filter(Boolean).join('；'))}
      <div class="row" style="margin-top:6px"><input type="text" id="styleName" value="${esc(c.styleCardName || '')}" style="width:160px"><button data-act="saveStyle">Save as my style</button></div></div>` : ''}
    <div class="row" style="margin-top:12px"><button class="primary big" data-act="runCaption" ${isRunning('write-caption') || (c.styleId === 'ref' && !aiOn()) ? 'disabled' : ''}>✍️ ${c.options.length ? 'Regenerate' : 'Generate Document'}</button></div>
    ${needAi('Only offline templates are available; AI is configured to read the script')}
    ${staleBanner(c.stale)}
  </div>
  ${c.options.length ? `<div class="card">
    <h3 style="margin-top:0">Pick one.</h3>
    <div class="opts">${c.options.map((t, i) => `<div class="opt ${c.chosen === i ? 'on' : ''}" data-act="capChoose" data-i="${i}"><input type="radio" ${c.chosen === i ? 'checked' : ''}><span>${esc(t)}</span></div>`).join('')}</div>
    ${c.chosen != null ? `<h3>It can be modified directly.</h3><textarea id="capText" data-live="1" rows="4">${esc(c.text)}</textarea>
      <div class="row" style="margin-top:8px"><button data-act="capCopy">One key copy</button><span class="muted small">${[...(c.text || '')].length} Words</span></div>` : ''}
    ${c.chosen != null ? nextBtn('export', 'Next: Export') : ''}
  </div>` : ''}`;
}

// 6. 导出
function exportPlan() {
  const d = app.st.draft, L = d.layout;
  const order = L.order.length ? L.order : d.pick.selected;
  if (L.form === 'grid9') return { count: 9, order: order.slice(0, 1) };
  if (L.form === 'collage') return { count: 1, order: order.slice(0, (Imaging.TEMPLATES[L.template] || Imaging.TEMPLATES.grid2x2).n) };
  return { count: order.length, order };
}
function viewExport() {
  const d = app.st.draft, E = d.export, ph = app.st.phone.export;
  const plan = exportPlan();
  const form = { multi: 'Normal multicharts', grid9: 'I\'ve got Gecheto.', collage: 'Puzzle' }[d.layout.form];
  const prog = app.exportProgress;
  return `<div class="card">
    <h2>Step 6: Export the release package</h2>
    <p class="muted">Photos are named 01.jpg, 02.jpg ... in an arranged order, and the case is copied to the clipboard and saved as a document. txt.</p>
    <table style="margin:12px 0"><tr><th>Photo</th><td>${plan.order.length ? `${form}Export ${plan.count} Chang.` : '<span class="muted">No layout yet.</span>'}${d.layout.stale ? ' <span class="muted small">(Teaming needs to be regenerated)</span>' : ''}</td></tr>
      <tr><th>Palette</th><td>${esc(d.grade.presetName || 'Original')}</td></tr>
      <tr><th>Documentation</th><td style="white-space:pre-wrap">${d.caption.text ? esc(d.caption.text) : '<span class="muted">No text selection (can only export photos)</span>'}</td></tr></table>
    <label class="row"><input type="checkbox" id="stripGps" ${E.stripGps !== false ? 'checked' : ''}> Remove location information from the photo (recommended)</label>
    <div class="row" style="margin-top:12px"><button class="primary big" data-act="runExport" ${!plan.order.length || prog || isRunning('export') ? 'disabled' : ''}>    Generate release packages</button></div>
    ${prog ? `<p>${esc(prog.text)}</p><div class="progress"><i style="width:${prog.done / prog.total * 100}%"></i></div>` : ''}
  </div>
  ${E.done ? `<div class="card">
    <div class="banner ok">* The release package has been generated:${E.files.length} Chang.${d.caption.text ? ', the file has been copied to the clipboard' : ''}</div>
    ${ph && ph.active && ph.draftId === d.id ? `<div class="qr"><div class="code">${ph.qr}</div><div class="grow"><p><b>Scanning to return cell phones (recommended)</b></p><p class="muted small">The cell phone and computer, along with a Wi-Fi, will be saved in sequence and saved to the album.</p><button data-act="stopSave">Close 2D Code</button></div></div>` : ''}
    <div class="row"><button data-act="openFolder">Open Folder</button><span class="muted small">You can also send a photo to your cell phone with a micro-mail "document Transfer Assistant."</span></div>
    <div class="grid" style="margin-top:12px">${E.files.map((f, i) => `<div class="ph"><img src="${app.engine.base}/api/img/export/${i + 1}?t=${encodeURIComponent(app.engine.token)}&v=${app.ver}" alt=""><span class="tag">${esc(f)}</span></div>`).join('')}</div>
    <p class="muted small" style="margin-top:12px">This selection (photos, colours, layouts, scripts) is written in my preference, and you will be better informed next time.</p>
    <div class="row end"><button data-act="newDraft">Let's start the next one.</button></div>
  </div>` : ''}`;
}

// 我的偏好
function viewPrefs() {
  const M = app.st.memory;
  const drafts = app.draftsList;
  const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB';
  return `${M.needsOnboarding ? `<div class="card"><h2>Set your preferences</h2><p class="muted">Answer three questions or add examples of your past posts. The assistant uses your preferences when suggesting edits and captions.</p>
    <div class="kv" style="margin-top:12px">${M.questions.map(q => `<span>${esc(q.q)}</span><select id="ob_${q.key}"><option value="">(jumping)</option>${q.options.map(o => `<option>${esc(o)}</option>`).join('')}</select>`).join('')}</div>
    <div class="row" style="margin-top:12px"><button class="primary" data-act="obSave">Save</button><button data-act="obShots" ${aiOn() ? '' : 'disabled'}> Uploading Friends Circle Screenshot to AI Analyze</button><button class="link" data-act="obSkip">Skip</button></div>${aiOn() ? '' : '<p class="muted small">A screenshot analysis needs to be configured first.</p>'}</div>` : ''}
  <div class="card">
    <div class="row"><h2 class="grow">My preference.</h2><button data-act="runPrefs" ${isRunning('preferences') ? 'disabled' : ''}> Refresh</button></div>
    <p class="muted">AI remembers all the contents here, only the home and not the mail. Each article can be modified or deleted.</p>
    <h3>Preferred summary (attached to AI per call, not more than 300 words)</h3>
    <textarea id="memSummary" data-live="1" rows="3" maxlength="300" placeholder="还没有偏好。用几次后会自动生成">${esc(M.summary)}</textarea>
    <div class="row" style="margin-top:6px"><button data-act="memSummary">Save Changes</button>${M.summaryOverride != null ? '<button class="link" data-act="memSummaryAuto">Restore Auto Generating</button>' : '<span class="muted small">It\'s automatically generated.</span>'}</div>
    <h3>What you remember.</h3>
    ${M.items.length ? `<table>${M.items.map(x => `<tr><td class="muted small" style="width:100px">${esc(x.kind)}</td><td>${esc(x.text)}</td><td style="width:110px;text-align:right">${x.editable ? `<button class="link small" data-act="memEdit" data-key="${x.key}"'"and modified</button>` : ''}<button class="link small" data-act="memDelete" data-key="${x.key}"'> Delete</button></td></tr>`).join('')}</table>` : '<p class="muted">No memory yet.</p>'}
    <h3>Palette Preset</h3>${listUser(app.st.presets.filter(p => !p.builtin), 'delPreset')}
    <h3>Document style card</h3>${listUser(app.st.styles.filter(s => !s.builtin), 'delStyle')}
    <h3>Pick the weights</h3><p class="small">${app.st.criteria.map(c => `${c.name} ${Math.round((M.weights[c.key] || c.weight) * 100)}%`).join(' · ')}</p>
    <p class="muted small">Each export is recalculated five times in accordance with your pattern, each with a maximum deviation of ~50% from the default value.${Object.keys(M.catBias || {}).length ? 'Type preferences:' + Object.entries(M.catBias).map(([k, v]) => `${app.st.categories[k]} ${v > 0 ? '+' : ''}${Math.round(v * 100)}%`).join('，') : ''}</p>
    <div class="row" style="margin-top:12px"><button data-act="memClear">One key to empty memory.</button></div>
  </div>
  <div class="card">
    <div class="row"><h2 class="grow">Draft</h2><button data-act="loadDrafts">${drafts ? 'Refresh' : 'View Drafts'}</button></div>
    <p class="muted">Drafts are kept by default for 30 days. The window is confirmed and shows how much space can be released before clearing.</p>
    ${drafts ? `<table><tr><th>Draft</th><th>Progress</th><th>Photo</th><th>Size</th><th></th></tr>${drafts.map(x => `<tr><td>${esc(x.id)}${x.id === app.st.draft.id ? ' <span class="muted small">(current)</span>' : ''}${x.expired ? ' <span class="small" style="color:var(--warn)">More than 30 days</span>' : ''}</td><td>${esc((STEP_LIST.find(s => s[0] === x.step) || [0, x.broken ? 'Damage' : ''])[1])}${x.exported ? ' ✓' : ''}</td><td>${x.photos || 0}</td><td>${kb(x.bytes)}</td>
      <td style="text-align:right">${x.id !== app.st.draft.id && !x.broken ? `<button class="link small" data-act="openDraft" data-id="${x.id}Go on.</button>` : ''}<button class="link small" data-act="delDraft" data-id="${x.id}"'> Delete</button></td></tr>`).join('')}</table>
      <div class="row" style="margin-top:8px"><button data-act="cleanDrafts" ${drafts.some(x => x.expired) ? '' : 'disabled'}> Clear drafts over 30 days</button></div>` : ''}
  </div>`;
}
function listUser(list, delAct) {
  return list.length ? `<div class="row">${list.map(x => `<span class="chip" style="border:1px solid var(--line);border-radius:999px;padding:2px 4px 2px 10px">${esc(x.name)}<button class="link small" data-act="${delAct}" data-id="${x.id}">✕</button></span>`).join('')}</div>` : '<p class="muted small">Not yet. \" Save for My... \" will appear here on the coloring/ essay page.</p>';
}

// AI 设置
function viewAi() {
  const A = app.st.ai;
  const f = app.aiForm || (app.aiForm = { provider: A.provider || 'anthropic', baseUrl: A.baseUrl || A.providers[A.provider || 'anthropic'].baseUrl, model: A.model || A.providers[A.provider || 'anthropic'].model });
  return `<div class="card">
    <h2>AI Settings</h2>
    <p>${A.configured ? `<span class="dot"></span>Configured:${esc(A.providers[A.provider] ? A.providers[A.provider].name : A.provider)} / ${esc(A.model)}` : '<span class="dot off"></span>Not configured yet'}</p>
    <div class="banner">The only thing that's sent to AI is<b>Compressed Thumbnails</b>(Long edge 1024 pixels) and text,<b>Do not send original</b>. API key encryption is saved on this machine and is not sent elsewhere.</div>
    <div class="kv" style="margin-top:12px">
      <span>Interface Type</span><select id="aiProvider">${Object.entries(A.providers).map(([k, p]) => `<option value="${k}" ${f.provider === k ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
      <span>Interface Address</span><input type="text" id="aiBase" data-live="1" value="${esc(f.baseUrl)}">
      <span>API key</span><input type="password" id="aiKey" data-live="1" placeholder="${A.configured ? 'Saved (no display), empty without change' : 'Paste API key'}" autocomplete="off">
      <span>Model Name</span><input type="text" id="aiModel" data-live="1" value="${esc(f.model)}"placeholdr = "must be a model to look at the map."
    </div>
    <p class="muted small" style="margin-top:6px">${f.provider === 'anthropic' ? 'Claude uses Claude-opus-5-5 by default.' : f.provider === 'ark' ? 'Volcanic Ark Console — API Key Management creates key; model name model ID (which needs to support photo understanding) that is open in the Console, and can also fill in the reasoned access point ID (ep-start).' : 'OpenAI compatibility interface: e.g. General Questions https://dashscope.aliyuncs.com/compatible-mode/v1 +qwen-vl-max, think spectrum https://open.bigmodel.cn/api/paas/v4 + glm-4v-plus。'}</p>
    <div class="row" style="margin-top:12px"><button class="primary" data-act="aiTest" ${isRunning('ai-settings') ? 'disabled' : ''}> Test Connect and Save</button>${A.configured ? '<button data-act="aiClear">Clear Configuration</button>' : ''}</div>
    <p class="muted small">Test Connections send a test picture confirming that the model can be seen and saved.</p>
    <h3>Usage</h3><p>This draft has been called AI <b>${app.st.draft.aiCalls || 0}</b> Second, cumulative <b>${A.totalCalls}</b> Next.</p>
    <h3>No AI configuration</h3><p class="muted">Imports, local prescreens, preset filters, local colour migration for reference drawings, manual layouts, export are all used properly; a single line-out rule is used for colouring, and a file is only offline templates.</p>
  </div>`;
}

// ── 交互 ────────────────────────────────────────────────
document.addEventListener('click', e => {
  const stepBtn = e.target.closest('[data-step]');
  if (stepBtn) { app.view = stepBtn.dataset.step; app.swapFrom = null; app.detail = null; renderAll(); window.scrollTo(0, 0); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = handlers[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el); }
});
$('navPrefs').onclick = () => { app.view = 'prefs'; renderAll(); };
$('navAi').onclick = () => { app.view = 'ai'; app.aiForm = null; renderAll(); };
$('btnNewDraft').onclick = () => handlers.newDraft();
const val = id => $(id) ? $(id).value : '';
const handlers = {
  goAi: () => { app.view = 'ai'; app.aiForm = null; renderAll(); },
  newDraft: () => act(async () => { app.st = await api('POST', '/api/draft/new'); app.view = 'import'; app.ref = null; app.ver = Date.now(); renderAll(); }),
  importPhone: () => act(async () => { hostRun('import-phone'); setTimeout(() => refresh().catch(() => {}), 800); }),
  stopPhone: () => act(async () => { await api('POST', '/api/phone/stop', { kind: 'import' }); await refresh(); }),
  importFolder: () => runStep('import-folder'),
  removePhoto: el => act(async () => { await api('POST', `/api/photos/${el.dataset.id}/remove`, {}); await refresh(); }),
  runPick: () => act(async () => {
    await api('POST', '/api/pick/options', { local: $('pickLocal') ? $('pickLocal').checked : false, count: val('pickCount') || null });
    app.swapFrom = null; await runStep('pick-photos');
  }),
  pickSel: el => { const id = el.dataset.id; app.detail = id; app.swapFrom = app.swapFrom === id ? null : id; renderAll(); },
  pickAlt: el => act(async () => {
    const id = el.dataset.id; app.detail = id;
    if (app.swapFrom) { await api('POST', '/api/pick/swap', { out: app.swapFrom, in: id }); logLine('[OK] Changed. Changed in memory.'); app.swapFrom = null; await refresh(); }
    else if (app.st.draft.pick.selected.length < 9) { await api('POST', '/api/pick/swap', { in: id }); await refresh(); }
    else renderAll();
  }),
  includePhoto: el => act(async () => { await api('POST', `/api/photos/${el.dataset.id}/manual`, { manual: 'include' }); logLine('[OK] Responded and the \"reselection\" took effect.'); await refresh(); }),
  rescore: () => act(async () => {
    const weights = {}; document.querySelectorAll('[data-w]').forEach(r => { weights[r.dataset.w] = Number(r.value) / 100; });
    await api('POST', '/api/pick/rescore', { weights, count: val('pickCount') || null }); logLine('[OK] Re-selected by new weight'); await refresh();
  }),
  resetWeights: () => act(async () => { await api('POST', '/api/pick/rescore', { resetWeights: true }); await refresh(); }),
  gradeFocus: el => { app.gradeFocus = el.dataset.id; renderAll(); },
  preset: el => act(async () => { await api('POST', '/api/grade', { preset: el.dataset.id }); await refresh(); }),
  gradeUndo: () => act(async () => { await api('POST', '/api/grade', { undo: true }); await refresh(); }),
  gradeReset: () => act(async () => { await api('POST', '/api/grade', { params: Grade.defaults() }); await refresh(); }),
  savePreset: () => act(async () => { const n = val('presetName').trim(); if (!n) throw new Error('Please have a name for the preset.'); await api('POST', '/api/presets', { name: n }); logLine('[OK] Saved as Preset' + n + ', and you can use one key next time.'); await refresh(); }),
  gradeText: () => act(async () => {
    const t = val('gradeText').trim(); if (!t) throw new Error('Please enter a sentence.');
    await api('POST', '/api/grade/request', { type: 'text', text: t });
    $('gradeText').value = '';
    await runStep('color-grade');
  }),
  refClear: () => { app.ref = null; renderAll(); },
  refApply: () => act(async () => {
    const ref = app.ref; if (!ref) return;
    const rect = ref.rect || { x: 0, y: 0, w: ref.canvas.width, h: ref.canvas.height };
    const refStats = Imaging.statsOf(ref.canvas, rect);
    const targets = gradeTargets().slice(0, 6);
    const srcStats = [];
    for (const p of targets) srcStats.push(Imaging.statsOf(Imaging.drawScaled(await Imaging.loadImage(imgUrl('thumb', p.id)), 256)));
    const local = Grade.statsToParams(refStats, Grade.averageStats(srcStats));
    const crop = Imaging.canvasOf(rect.w, rect.h); crop.getContext('2d').drawImage(ref.canvas, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
    await api('PUT', '/api/grade/reference', await Imaging.toJpeg(crop, 0.88), true);
    await api('POST', '/api/grade/request', { type: 'reference', params: local });
    await runStep('color-grade');
  }),
  runLayout: () => act(async () => {
    await api('POST', '/api/layout', { wantCount: val('layoutCount') || null, local: $('layoutLocal') ? $('layoutLocal').checked : false });
    await runStep('layout');
  }),
  setCount: el => act(async () => {
    const n = Number(el.dataset.n), d = app.st.draft;
    let order = d.layout.order.slice(0, n);
    for (const id of d.pick.selected) if (order.length < n && !order.includes(id)) order.push(id);
    await api('POST', '/api/layout', { order, drag: true }); await refresh();
  }),
  capStyle: el => act(async () => { await api('POST', '/api/caption', { styleId: el.dataset.id, occasion: val('capOccasion') }); await refresh(); }),
  runCaption: () => act(async () => {
    await api('POST', '/api/caption', { occasion: val('capOccasion'), ...($('capRef') ? { refText: val('capRef') } : {}) });
    await runStep('write-caption');
  }),
  capChoose: el => act(async () => { await api('POST', '/api/caption', { choose: Number(el.dataset.i) }); await refresh(); }),
  capCopy: () => act(async () => { await api('POST', '/api/caption', { text: val('capText') }); await api('POST', '/api/caption/copy', {}); logLine('[OK] Text copied to clipboard'); }),
  saveStyle: () => act(async () => { await api('POST', '/api/styles', { name: val('styleName') }); logLine('[OK] It\'s in my style.'); await refresh(); }),
  runExport: () => exportNow(),
  openFolder: () => act(() => api('POST', '/api/export/open', {})),
  stopSave: () => act(async () => { await api('POST', '/api/phone/stop', { kind: 'export' }); await refresh(); }),
  obSave: () => act(async () => { const b = {}; for (const q of app.st.memory.questions) b[q.key] = val('ob_' + q.key); if (!Object.values(b).some(Boolean)) b.skip = true; await api('POST', '/api/memory/onboarding', b); await refresh(); }),
  obSkip: () => act(async () => { await api('POST', '/api/memory/onboarding', { skip: true }); app.view = 'import'; await refresh(); }),
  obShots: () => $('fileShots').click(),
  runPrefs: () => runStep('preferences'),
  memSummary: () => act(async () => { await api('POST', '/api/memory/edit', { key: 'summary', value: val('memSummary') }); logLine('[OK] Preference summary saved'); await refresh(); }),
  memSummaryAuto: () => act(async () => { await api('POST', '/api/memory/delete', { key: 'summary' }); await refresh(); }),
  memDelete: el => act(async () => { await api('POST', '/api/memory/delete', { key: el.dataset.key }); logLine('[OK] Deleted, follow-up generation no longer reflects this preference'); await refresh(); }),
  memEdit: el => { const row = el.closest('tr'); const td = row.children[1]; const old = td.textContent.replace(/^[^：]*：/, ''); td.innerHTML = `<div class="row"><input type="text" id="memEditVal" value="${esc(old)}" class="grow"><button data-act="memEditSave" data-key="${el.dataset.key}">Save</button></div>`; $('memEditVal').focus(); },
  memEditSave: el => act(async () => { await api('POST', '/api/memory/edit', { key: el.dataset.key, value: val('memEditVal') }); await refresh(); }),
  memClear: () => act(async () => { const r = await api('POST', '/api/memory/clear', {}); if (r.cleared) logLine('[OK] Memory is empty, back to first-use status'); await refresh(); }),
  delPreset: el => act(async () => { await api('POST', '/api/presets/delete', { id: el.dataset.id }); await refresh(); }),
  delStyle: el => act(async () => { await api('POST', '/api/styles/delete', { id: el.dataset.id }); await refresh(); }),
  loadDrafts: () => act(async () => { app.draftsList = (await api('GET', '/api/drafts')).drafts; renderAll(); }),
  openDraft: el => act(async () => { app.st = await api('POST', '/api/draft/open', { id: el.dataset.id }); app.ref = null; app.ver = Date.now(); app.view = app.st.draft.step; renderAll(); queueAnalysis(); }),
  delDraft: el => act(async () => { const r = await api('POST', '/api/drafts/delete', { ids: [el.dataset.id] }); logLine(r.message); app.draftsList = (await api('GET', '/api/drafts')).drafts; await refresh(); }),
  cleanDrafts: () => act(async () => { const r = await api('POST', '/api/drafts/delete', { expired: true }); logLine(r.message); app.draftsList = (await api('GET', '/api/drafts')).drafts; await refresh(); }),
  aiTest: () => act(async () => {
    const f = { provider: val('aiProvider'), baseUrl: val('aiBase').trim(), apiKey: val('aiKey').trim(), model: val('aiModel').trim() };
    app.aiForm = { ...f, apiKey: '' };
    await api('POST', '/api/ai/pending', f);
    if ($('aiKey')) $('aiKey').value = '';
    await runStep('ai-settings');
  }),
  aiClear: () => act(async () => { await api('POST', '/api/ai/clear', {}); app.aiForm = null; await refresh(); })
};
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'aiProvider') { const p = app.st.ai.providers[t.value]; app.aiForm = { provider: t.value, baseUrl: p.baseUrl, model: p.model }; renderAll(); }
  if (t.id === 'layoutForm' || t.id === 'layoutTpl') act(async () => { await api('POST', '/api/layout', t.id === 'layoutForm' ? { form: t.value } : { template: t.value }); await refresh(); });
  if (t.id === 'stripGps') app.st.draft.export.stripGps = t.checked;
  if (t.id === 'capOccasion') act(() => api('POST', '/api/caption', { occasion: t.value }));
  if (t.id === 'capRef') act(() => api('POST', '/api/caption', { refText: t.value }));
  if (t.id === 'capText') act(() => api('POST', '/api/caption', { text: t.value }));
  if (t.dataset.g) act(async () => {
    const r = await api('POST', '/api/grade', { params: previewParams, manual: true });
    app.st.draft.grade.params = r.params; await refresh();
  });
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.w) t.nextElementSibling.textContent = t.value + '%';
  if (t.dataset.g) {
    t.nextElementSibling.textContent = t.value;
    previewParams = Grade.merge(previewParams || app.st.draft.grade.params, { [t.dataset.g]: Number(t.value) });
    clearTimeout(previewTimer); previewTimer = setTimeout(drawCompare, 60);
  }
});
$('fileShots').onchange = () => act(async () => {
  const files = [...$('fileShots').files].slice(0, 6); $('fileShots').value = '';
  if (!files.length) return;
  for (let i = 0; i < files.length; i++) {
    const url = URL.createObjectURL(files[i]);
    try { await api('PUT', '/api/memory/screen/' + i, await Imaging.toJpeg(Imaging.drawScaled(await Imaging.loadImage(url), 1024), 0.85), true); }
    finally { URL.revokeObjectURL(url); }
  }
  await api('POST', '/api/memory/onboarding', { skip: true });
  await runStep('preferences');
});

/** 导出：在界面里按排版和调色参数处理原图，逐张上传，再运行「导出发布包」动作 */
async function exportNow() {
  const d = app.st.draft, plan = exportPlan(), params = d.grade.params;
  const stripGps = $('stripGps') ? $('stripGps').checked : true;
  app.exportProgress = { text: 'Ready...', done: 0, total: plan.count };
  renderAll();
  try {
    await api('POST', '/api/export/begin', { count: plan.count, stripGps });
    const upload = async (canvas, n) => {
      await api('PUT', '/api/export/file/' + n, await Imaging.toJpeg(canvas, 0.92), true);
      app.exportProgress = { text: `Dealing with ${n} / ${plan.count} Chang.`, done: n, total: plan.count }; renderAll();
    };
    if (d.layout.form === 'grid9') {
      const tiles = await Imaging.renderGrid9(imgUrl('orig', plan.order[0]), params);
      for (let i = 0; i < 9; i++) await upload(tiles[i], i + 1);
    } else if (d.layout.form === 'collage') {
      await upload(await Imaging.renderCollage(plan.order.map(id => imgUrl('orig', id)), d.layout.template, params), 1);
    } else {
      for (let i = 0; i < plan.order.length; i++) {
        app.exportProgress.text = `Dealing with ${i + 1} / ${plan.count} Chang...`; renderAll();
        await upload(await Imaging.renderSingle(imgUrl('orig', plan.order[i]), params, i + 1), i + 1);
      }
    }
    app.exportProgress = null;
    app.ver = Date.now();
    await runStep('export');
  } catch (e) {
    app.exportProgress = null; toast('Export failed:' + e.message, 'err'); renderAll();
  }
}

window.addEventListener('resize', () => { if (app.view === 'grade' && $('compare')) { $('cvAfter').style.width = $('compare').clientWidth + 'px'; setSplit($('split').value); } });
post({ type: 'ready' });
