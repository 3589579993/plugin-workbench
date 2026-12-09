/**
 * 首页的网格与自定义：按布局摆放模块，编辑时拖动排序、改大小、增删、套模板；插件自带模块的小窗口也在这里。
 * 由 home.js 调用 HomeEdit.mount()。换位置只改 CSS order、不挪节点，插件小窗口不会因此重新加载。
 */
(function (global) {
  'use strict';
  const { SIZES, TEMPLATES, normalize, catalog } = global.HomeLayout;

  function mount({ host, grid, tools, el, btn, modal, esc, save, redraw, calmFx, launch, isBusy }) {
    const cards = new Map(), frames = new Map();
    let layout = normalize(), edit = null, all = catalog([]), drag = null;
    const now = () => edit || layout;
    const visible = () => now().items.filter(x => all.has(x.m));      // 插件卸载了先藏起来，装回来还在原位
    const theme = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

    /* ── 网格 ── */
    function makeCard(m) {
      const a = el('article', 'w'), d = all.get(m);
      a.dataset.m = m;
      a.append(el('div', d.src ? 'in ext' : 'in ' + m));
      if (d.src) makeFrame(a.firstChild, d);
      cards.set(m, a);
      grid.append(a);
      return a;
    }
    function paint() {
      const list = visible(), keep = new Set(list.map(x => x.m));
      host.classList.toggle('calm', now().calm);
      host.classList.toggle('editing', !!edit);
      for (const [m, a] of cards) if (!keep.has(m)) { a.remove(); cards.delete(m); frames.delete(m); }
      list.forEach((x, i) => {
        const a = cards.get(x.m) || makeCard(x.m), [, c, r] = SIZES[x.s];
        a.style.order = i;
        a.style.gridArea = `span ${r}/span ${c}`;
        a.dataset.s = x.s;
        a.querySelector(':scope>.in').inert = !!edit;
        controls(a, x);
      });
      grid.querySelector('.blank')?.remove();
      if (!list.length) grid.append(el('div', 'blank none', { innerHTML: '<span>Home is empty</span><button type="button" class="chip" data-a="edAdd">Add module</button>' }));
      const rows = list.length ? getComputedStyle(grid).gridTemplateRows.split(' ').length : 2;
      grid.style.maxHeight = rows * (now().calm ? 180 : 230) + 'px';                       // 模块少时别被拉得太高
      frames.forEach(fit);
    }
    function update(l, workspaces) { all = catalog(workspaces); layout = normalize(l); paint(); }

    /* ── 编辑 ── */
    function controls(a, x) {
      const old = a.querySelector(':scope>.ed');
      if (!edit) { old?.remove(); return; }
      if (old && old.dataset.s === x.s) return;
      const d = all.get(x.m), sizes = d.sizes.includes(x.s) ? d.sizes : [x.s, ...d.sizes];
      const focus = old && old.contains(document.activeElement);
      const e = old || a.appendChild(el('div', 'ed', { tabIndex: 0 }));
      e.dataset.s = x.s;
      e.setAttribute('role', 'group');
      e.setAttribute('aria-label', d.title + ': drag or use arrow keys to move');
      e.innerHTML = `<button type="button" class="rm" data-a="edRemove" data-v="${esc(x.m)}" title="Remove from home" aria-label="Remove ${esc(d.title)}">✕</button><b class="ell">${esc(d.title)}</b>` +
        (sizes.length > 1 ? `<div class="seg">${sizes.map(s => `<button type="button" data-a="edSize" data-v="${esc(x.m)}" data-s="${s}" aria-pressed="${s === x.s}">${SIZES[s][0]}</button>`).join('')}</div>` : '');
      if (focus) e.focus();
    }
    function drawTools() {
      tools.replaceChildren(...(edit ? [btn('Templates', '', templates), btn('Add module', '', add), btn('Cancel', 'ghost', cancel), btn('Done', 'primary', done)] : []));
    }
    /** 改动并让其余模块平滑移到新位置 */
    function change(fn) {
      const before = new Map([...cards].map(([m, a]) => [m, [a.offsetLeft, a.offsetTop]]));
      fn();
      paint();
      redraw();
      for (const [m, a] of cards) {
        const p = before.get(m);
        if (drag && drag.a === a) continue;
        if (!p) { a.animate([{ opacity: 0, scale: .9 }, { opacity: 1, scale: 1 }], 220); continue; }
        const dx = p[0] - a.offsetLeft, dy = p[1] - a.offsetTop;
        if (dx || dy) a.animate([{ translate: dx + 'px ' + dy + 'px' }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)' });
      }
    }
    function start() {
      if (edit) return;
      edit = normalize(layout);
      calmFx();
      drawTools(); paint(); redraw();
      tools.lastChild.focus();
    }
    function finish() { drop(); edit = null; drawTools(); paint(); redraw(); }
    function cancel() { finish(); }
    async function done() { if (!edit) return; const next = edit; if (await save(next) === false) return; layout = next; finish(); }
    function move(m, target) {
      const list = edit.items, from = list.findIndex(x => x.m === m), to = list.findIndex(x => x.m === target);
      if (from < 0 || to < 0 || from === to) return;
      change(() => list.splice(to, 0, list.splice(from, 1)[0]));
    }
    const remove = m => { if (edit) change(() => { edit.items = edit.items.filter(x => x.m !== m); }); };
    const size = (m, s) => { if (edit) change(() => { edit.items.find(x => x.m === m).s = s; }); };
    function put(m) { change(() => { edit.items = [...edit.items.filter(x => x.m !== m), { m, s: all.get(m).s }]; }); }

    /* ── 拖动 ── */
    function at(e) { const r = grid.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function follow(e) { const [x, y] = at(e); drag.a.style.transform = `translate(${x - drag.gx - drag.a.offsetLeft}px,${y - drag.gy - drag.a.offsetTop}px) scale(1.02)`; }
    function drop() {
      if (!drag) return;
      const a = drag.a, from = a.style.transform;
      drag = null;
      a.classList.remove('drag');
      a.style.transform = '';
      if (from) a.animate([{ transform: from }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
    }
    grid.addEventListener('pointerdown', e => {
      const a = e.target.closest('.w');
      if (!edit || !a || e.button || e.target.closest('button')) return;
      const [x, y] = at(e);
      drag = { a, m: a.dataset.m, gx: x - a.offsetLeft, gy: y - a.offsetTop, sx: e.clientX, sy: e.clientY, on: false, last: '', t: 0 };
      a.setPointerCapture(e.pointerId);
    });
    grid.addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.on) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return; drag.on = true; drag.a.classList.add('drag'); }
      const box = host.getBoundingClientRect();
      if (e.clientY > box.bottom - 50) host.scrollTop += 14; else if (e.clientY < box.top + 50) host.scrollTop -= 14;
      const [x, y] = at(e);
      const hit = [...cards.values()].find(a => a !== drag.a && x > a.offsetLeft && y > a.offsetTop && x < a.offsetLeft + a.offsetWidth && y < a.offsetTop + a.offsetHeight);
      // 换过一次后要先离开那个模块才会再换，大小不同的模块不会来回跳
      if (!hit) drag.last = '';
      else if (hit.dataset.m !== drag.last && e.timeStamp - drag.t > 160) { drag.last = hit.dataset.m; drag.t = e.timeStamp; move(drag.m, hit.dataset.m); }
      if (drag) follow(e);
    });
    grid.addEventListener('pointerup', drop);
    grid.addEventListener('pointercancel', drop);
    grid.addEventListener('keydown', e => {
      if (!edit || !e.target.classList.contains('ed')) return;
      const m = e.target.parentElement.dataset.m, list = visible(), i = list.findIndex(x => x.m === m);
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (step) { e.preventDefault(); if (list[i + step]) move(m, list[i + step].m); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(m); }
    });
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && edit && document.documentElement.dataset.view === 'home' && !document.querySelector('.store-modal-backdrop:not(.hidden)')) cancel(); });

    /* ── 模块库与模板 ── */
    function add() {
      if (!edit) start();
      const body = el('div', 'hm-list');
      const m = modal('Add module', [body], [el('span', 'auto-intro', { textContent: 'Plugins can bring their own modules; they appear here once installed' }), btn('OK', 'primary', () => m.close())]);
      function draw() {
        const has = new Set(edit.items.map(x => x.m)), list = [...all.values()];
        const row = d => {
          const on = has.has(d.m), b = el('button', 'hm-pick', { type: 'button' }), t = el('span', 'grow');
          t.append((d.icon ? d.icon + ' ' : '') + d.title, el('div', 'auto-intro', { textContent: d.desc }));
          b.append(t, el('small', '', { textContent: on ? '✓ On home' : '＋ Add' }));
          b.setAttribute('aria-pressed', on);
          b.onclick = () => { if (!edit) return; if (on) remove(d.m); else put(d.m); draw(); };
          return b;
        };
        const ext = list.filter(d => d.src);
        body.replaceChildren(el('div', 'hm-sec', { textContent: 'Built-in' }), ...list.filter(d => !d.src).map(row),
          ...(ext.length ? [el('div', 'hm-sec', { textContent: 'From plugins' }), ...ext.map(row)] : []));
      }
      draw();
    }
    function templates() {
      const body = el('div', 'hm-tpls');
      const m = modal('Pick a template', [body], [el('span', 'auto-intro', { textContent: 'You can still adjust after applying; click “Done” to save' }), btn('Cancel', 'ghost', () => m.close())]);
      for (const t of TEMPLATES) {
        const b = el('button', 'hm-tpl', { type: 'button' }), p = el('div', 'pv');
        for (const x of t.items) { const [, c, r] = SIZES[x.s]; const i = el('i', '', { textContent: all.get(x.m).title.replace('Recent tasks and outputs', 'Tasks').replace('Today', '') }); i.style.gridArea = `span ${r}/span ${c}`; p.append(i); }
        b.append(p, el('b', '', { textContent: t.name }), el('small', '', { textContent: t.desc }));
        b.onclick = () => { m.close(); if (edit) change(() => { edit = normalize(t); }); };
        body.append(b);
      }
    }

    /* ── 插件自带模块的小窗口 ── */
    function makeFrame(box, d) {
      const f = el('iframe', '', { title: d.title });
      // 普通模块拿不到任何宿主数据；挂件走自己独立的 wbg:// 源，同样碰不到工作台
      f.setAttribute('sandbox', d.widget ? 'allow-scripts allow-same-origin' : 'allow-scripts');
      const rec = { f, d, box };
      frames.set(d.m, rec);
      if (d.widget) { f.tabIndex = -1; f.style.pointerEvents = 'none'; box.ondblclick = () => hello(rec, { event: 'cycle' }); }
      f.onload = () => { if (d.widget) hello(rec); };
      f.src = d.src + (d.widget ? decor.stateOf(d.ws) : '');
      box.append(f);
      new ResizeObserver(() => fit(rec)).observe(box);
    }
    /** 挂件是按 232×84 设计的，等比放大到铺满 */
    function fit({ f, d, box }) {
      if (!d.widget || !box.clientWidth) return;
      const k = Math.max(.5, Math.min(box.clientWidth / 232, box.clientHeight / 84));
      Object.assign(f.style, { width: box.clientWidth / k + 'px', height: box.clientHeight / k + 'px', transform: `scale(${k})`, transformOrigin: '0 0' });
    }
    const find = id => workspaces.find(w => w.id === id);
    function post(rec, msg) { rec.f.contentWindow?.postMessage(msg, '*'); }
    function hello(rec, extra) {
      const w = find(rec.d.ws);
      if (!w) return;
      if (rec.d.widget) return post(rec, { type: 'wb-decor', theme: theme(), ...extra });
      post(rec, { type: 'host-init', home: { size: now().items.find(x => x.m === rec.d.m)?.s }, theme: theme(), workspace: { id: w.id, name: w.name, icon: w.icon, description: w.description }, actions: pluginActionList(w), permissions: w.permissions || [] });
    }
    window.addEventListener('message', ev => {
      const rec = [...frames.values()].find(r => r.f.contentWindow === ev.source), msg = ev.data;
      if (!rec || !msg || edit && msg.type === 'run') return;       // 只认自己创建的小窗口
      const w = find(rec.d.ws);
      if (!w) return;
      if (msg.type === 'ready' || msg.type === 'wb-decor-ready') hello(rec);
      else if (rec.d.widget) return;
      else if (msg.type === 'run') { const a = w.actions.find((x, i) => actionId(w, x, i) === msg.actionId); if (a && !isBusy(msg.actionId)) launch(msg.actionId); }
      else if (msg.type === 'open') selectWorkspace(w.id);
    });
    const NAMES = { started: 'action-started', output: 'output', exit: 'action-exit', 'workspace-message': 'workspace-message' };
    const runWs = new Map();                                        // 普通命令的输出只带 runId，靠它找回是谁的
    window.wb.onEvent(msg => {
      if (!NAMES[msg.type]) return;
      const id = msg.workspaceId || runWs.get(msg.runId) || String(msg.actionId).split(':')[0];
      if (msg.type === 'started') runWs.set(msg.runId, id); else if (msg.type === 'exit') runWs.delete(msg.runId);
      for (const r of frames.values()) if (r.d.ws === id && !r.d.widget) post(r, { ...msg, type: NAMES[msg.type] });
    });
    new MutationObserver(() => frames.forEach(r => { if (r.d.widget) hello(r); else post(r, { type: 'theme', theme: theme() }); })).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    return { update, start, remove, size, add, editing: () => !!edit, sizeOf: m => (now().items.find(x => x.m === m) || {}).s, has: m => cards.has(m) };
  }
  global.HomeEdit = { mount };
})(window);
