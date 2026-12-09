/* 工作台装饰层：把背景类插件真正放进工作台（壁纸 / 浮层 / 挂件 / 桌宠 / 皮肤） */
(function () {
  const KEY = 'ui.decor';
  const SINGLE = ['wallpaper', 'skin'];            // 同类只能开一个
  const LABEL = { wallpaper: 'Wallpaper (behind the interface)', overlay: 'Overlay (floats on top, never blocks clicks)', widget: 'Widgets', pet: 'Pets (roam the interface)', skin: 'Interface skins' };
  const VERB = { wallpaper: 'Use as workbench background', overlay: 'Turn on the effect', widget: 'Put on the workbench', pet: 'Let the pet out', skin: 'Apply this skin' };

  function mount(host) {
    const root = document.documentElement;
    const $ = id => document.getElementById(id);
    let st = { on: {}, opacity: 55, pos: {}, state: {} };
    try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* 用默认值 */ }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* 忽略 */ } };

    const add = (parent, tag, props) => { const e = Object.assign(document.createElement(tag), props); parent.append(e); return e; };
    const bg = document.createElement('div'); bg.id = 'decorBg'; document.body.prepend(bg);
    const top = add(document.body, 'div', { id: 'decorTop' });
    const back = add(document.body, 'button', { className: 'btn primary decor-back', textContent: 'Back to workbench (Esc)', onclick: () => peek(false) });
    const btn = document.createElement('button');
    Object.assign(btn, { className: 'btn', id: 'btnDecor', textContent: '🎨 Decor', title: 'Set workbench backgrounds, snow, widgets and other decorations' });
    $('btnNavMode').before(btn);
    const head = document.createElement('button');
    head.className = 'btn small decor-head hidden';
    $('wsMeta').before(head);

    const live = new Map();                        // 插件 id -> { el, frame, kind }
    let pop = null;
    let cameraOk = new Set();                      // 本次打开期间，用户亲手开启过的摄像头插件

    const items = () => host.workspaces().filter(w => w.decor);
    const wanted = w => !!st.on[w.id] && (!w.decor.camera || cameraOk.has(w.id));
    const theme = () => root.dataset.theme === 'dark' ? 'dark' : 'light';
    const post = (rec, extra) => rec.frame && rec.frame.contentWindow &&
      rec.frame.contentWindow.postMessage({ type: 'wb-decor', theme: theme(), peek: 'decorPeek' in root.dataset, ...extra }, '*');
    const broadcast = extra => live.forEach(rec => post(rec, extra));

    function makeFrame(w) {
      const f = document.createElement('iframe');
      f.setAttribute('sandbox', 'allow-scripts allow-same-origin');   // 与宿主不同源，碰不到工作台
      if (w.decor.camera) f.allow = 'camera';
      f.title = 'Workbench decor: ' + w.name;
      f.inert = w.decor.kind !== 'pet';            // 平时不抢键盘焦点（桌宠要靠它算鼠标落点，不能 inert）
      f.tabIndex = -1;
      return f;
    }

    async function loadFrame(w, rec) {
      const d = w.decor;
      if (!d.url) { rec.frame.src = 'wbg://' + w.id + '/' + d.entry + (st.state[w.id] || ''); return; }
      if (d.service) host.startService(w, d.service);
      for (let i = 0; i < 60 && live.get(w.id) === rec; i++) {
        try { await fetch(d.url, { mode: 'no-cors', cache: 'no-store' }); rec.frame.src = d.url; return; }
        catch { await new Promise(r => setTimeout(r, 500)); }
      }
      if (live.get(w.id) === rec) host.log('The local service of "' + w.name + '" did not start, so the background was not loaded', 'l-err');
    }

    function show(w) {
      const kind = w.decor.kind;
      const rec = { kind, name: w.name, platforms: w.decor.platforms, hits: [], sent: '' };
      if (kind === 'skin') {
        rec.el = add(document.head, 'link', { rel: 'stylesheet', href: 'wbg://' + w.id + '/__decor/' + w.decor.css });
        root.dataset.decorSkin = w.id;
      } else if (kind === 'widget') {
        rec.frame = makeFrame(w);
        rec.el = add(top, 'div', { className: 'decor-widget', title: 'Drag to move, double-click to switch mode' });
        rec.el.append(rec.frame);
        add(rec.el, 'button', { textContent: '✕', title: 'Close', onclick: () => set(w, false) });
        dragWidget(w.id, rec);
      } else {
        rec.frame = rec.el = makeFrame(w);
        (kind === 'wallpaper' ? bg : top).append(rec.el);
      }
      live.set(w.id, rec);
      if (rec.frame) {
        rec.frame.addEventListener('load', () => post(rec));   // 页面脚本都就绪后再同步一次主题
        loadFrame(w, rec);
      }
    }
    function hide(id) {
      const rec = live.get(id);
      if (!rec) return;
      rec.el.remove();
      rec.hits.forEach(h => h.remove());
      live.delete(id);
      if (rec.kind === 'skin' && root.dataset.decorSkin === id) delete root.dataset.decorSkin;
      if (rec.kind === 'wallpaper') peek(false);
    }

    /** 让画面与设置一致；每次界面重绘都会调用，没变化时什么也不做 */
    function sync() {
      const list = items();
      const want = new Set(list.filter(wanted).map(w => w.id));
      for (const id of [...live.keys()]) if (!want.has(id)) hide(id);
      for (const w of list) if (want.has(w.id) && !live.has(w.id)) show(w);
      const hasBg = [...live.values()].some(r => r.kind === 'wallpaper');
      root.toggleAttribute('data-decor-bg', hasBg);
      root.style.setProperty('--decor-a', st.opacity + '%');
      btn.classList.toggle('primary', live.size > 0);

      const w = host.current();
      head.classList.toggle('hidden', !(w && w.decor));
      if (w && w.decor) {
        head.textContent = wanted(w) ? '✓ On, click to turn off' : '🎨 ' + VERB[w.decor.kind];
        head.classList.toggle('primary', !wanted(w));
        head.onclick = () => set(w, !wanted(w));
      }
    }

    function set(w, on) {
      if (SINGLE.includes(w.decor.kind)) {
        for (const x of items()) if (x.decor.kind === w.decor.kind) delete st.on[x.id];
      }
      if (on) st.on[w.id] = true; else delete st.on[w.id];
      if (w.decor.camera) { if (on) cameraOk.add(w.id); else { cameraOk.delete(w.id); if (w.decor.service) host.stopService(w, w.decor.service); } }
      // 深色画面配浅色界面会发灰看不清：自动换深色，关掉时换回来
      const dark = items().some(x => wanted(x) && x.decor.tone === 'dark');
      if (dark && theme() === 'light') { st.autoDark = true; host.toggleTheme(); }
      else if (!dark && st.autoDark) { delete st.autoDark; if (theme() === 'dark') host.toggleTheme(); }
      if (on && w.decor.hint) host.log(w.decor.hint, 'l-ok');
      save(); sync(); renderPop();
    }

    function peek(on) {
      if (on) { root.dataset.decorPeek = ''; closePop(); } else delete root.dataset.decorPeek;
      live.forEach(r => {
        if (r.kind !== 'wallpaper') return;
        r.frame.inert = !on;
        if (on) r.frame.focus(); else r.frame.blur();
      });
      broadcast();
    }

    /* ── 菜单 ── */
    function closePop() { if (pop) { pop.remove(); pop = null; } }
    function renderPop() {
      if (!pop) return;
      pop.innerHTML = '';
      const list = items();
      for (const kind of Object.keys(LABEL)) {
        const group = list.filter(w => w.decor.kind === kind);
        if (!group.length) continue;
        add(pop, 'h3', { textContent: LABEL[kind] });
        for (const w of group) {
          const row = add(pop, 'button', { className: 'decor-row', type: 'button' });
          row.dataset.id = w.id;
          row.setAttribute('aria-pressed', String(wanted(w)));
          add(row, 'span', { textContent: w.icon || '🎨' });
          add(row, 'span', { className: 'nm', textContent: w.name });
          add(row, 'span', { className: 'st', textContent: wanted(w) ? '✓ In use' : w.decor.camera ? 'Needs camera' : 'Turn on' });
          row.onclick = () => set(w, !wanted(w));
        }
      }
      if (!list.length) add(pop, 'div', { className: 'decor-empty', textContent: 'No decor plugins yet. Install some from the "Themes and backgrounds" category in the Plugin Store to turn them on here.' });
      const foot = add(pop, 'div', { className: 'decor-foot' });
      if (root.hasAttribute('data-decor-bg')) {
        const lab = add(foot, 'label', { textContent: 'Interface opacity' });
        const val = document.createElement('span'); val.textContent = st.opacity + '%';
        const r = add(lab, 'input', { type: 'range', min: 20, max: 96, value: st.opacity });
        lab.append(val);
        r.oninput = () => { st.opacity = Number(r.value); val.textContent = st.opacity + '%'; root.style.setProperty('--decor-a', st.opacity + '%'); save(); };
      }
      const btns = add(foot, 'div', { className: 'btns' });
      if (root.hasAttribute('data-decor-bg')) add(btns, 'button', { className: 'btn small', textContent: '🖱 Interact with background', onclick: () => peek(true) });
      if (live.size) add(btns, 'button', { className: 'btn small', textContent: 'Turn all off', onclick: () => { items().filter(wanted).forEach(w => set(w, false)); } });
      add(btns, 'button', { className: 'btn small', textContent: 'Get more in the store', onclick: () => { closePop(); $('btnStore').click(); } });
    }
    btn.onclick = () => {
      if (pop) return closePop();
      pop = add(document.body, 'div', { className: 'decor-pop' });
      const r = btn.getBoundingClientRect();
      pop.style.top = r.bottom + 8 + 'px';
      pop.style.right = Math.max(12, innerWidth - r.right - 60) + 'px';
      renderPop();
    };
    document.addEventListener('mousedown', e => { if (pop && !pop.contains(e.target) && !btn.contains(e.target)) closePop(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePop(); peek(false); } });

    /* ── 挂件拖动 ── */
    function dragWidget(id, rec) {
      const el = rec.el;
      const place = () => {
        const p = st.pos[id];
        const x = p ? p.x : innerWidth - 232 - 40, y = p ? p.y : innerHeight - 84 - 36;
        el.style.left = Math.max(0, Math.min(innerWidth - 232, x)) + 'px';
        el.style.top = Math.max(0, Math.min(innerHeight - 84, y)) + 'px';
      };
      place();
      addEventListener('resize', place);
      let from = null;
      el.onpointerdown = e => {
        if (e.target.tagName === 'BUTTON') return;
        from = { dx: e.clientX - el.offsetLeft, dy: e.clientY - el.offsetTop };
        el.setPointerCapture(e.pointerId);
      };
      el.onpointermove = e => { if (from) { st.pos[id] = { x: e.clientX - from.dx, y: e.clientY - from.dy }; place(); } };
      el.onpointerup = () => { if (from) { from = null; save(); } };
      el.ondblclick = () => post(rec, { event: 'cycle' });
    }

    /* ── 桌宠：只有宠物身上能点，其余地方的鼠标照常归工作台 ── */
    const pets = () => [...live.values()].filter(r => r.kind === 'pet');
    let held = null, moveEv = null;                // held：正被按住的桌宠
    function petPointer(rec, phase, e, extra) {
      post(rec, { event: 'pointer', phase, x: e.clientX, y: e.clientY, buttons: phase === 'up' ? 0 : held === rec ? 1 : 0, ...extra });
    }
    document.addEventListener('pointermove', e => {
      if (!moveEv) requestAnimationFrame(() => {
        const last = moveEv; moveEv = null;
        for (const r of pets()) petPointer(r, 'move', last);
      });
      moveEv = e;
    }, true);
    function setHits(id, rec, rects) {
      const ok = rects.filter(r => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite)).slice(0, 12);
      while (rec.hits.length > ok.length && !(held === rec)) rec.hits.pop().remove();
      ok.forEach(([x, y, w, h], i) => {
        if (!rec.hits[i]) {
          let from = null;
          const el = rec.hits[i] = add(top, 'div', { className: 'decor-hit' });
          el.onpointerdown = e => {
            if (e.button) return;
            e.preventDefault();                    // 别抢走输入框的光标
            el.setPointerCapture(e.pointerId);
            from = e; held = rec;
            petPointer(rec, 'down', e);
          };
          el.onpointerup = el.onpointercancel = e => {
            if (!from) return;
            const click = e.type === 'pointerup' && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) < 5;
            from = held = null;
            petPointer(rec, 'up', e, { click });
          };
          el.ondblclick = () => post(rec, { event: 'cycle' });
        }
        // 大小封顶：插件不能借机盖住整个界面
        const cw = Math.min(w, 260), ch = Math.min(h, 260);
        rec.hits[i].style.cssText = `left:${x + (w - cw) / 2}px;top:${y + (h - ch) / 2}px;width:${cw}px;height:${ch}px`;
      });
    }
    /** 卡片、面板的位置（只有坐标，没有内容），让桌宠能站上去 */
    function sendLayout(rec) {
      const rects = [...document.querySelectorAll('.card,.store-card,.panel,.console,.sidebar')]
        .map(e => e.getBoundingClientRect())
        .filter(r => r.width > 60 && r.height > 20 && r.top > 40 && r.top < innerHeight - 20)
        .slice(0, 40).map(r => [r.left, r.top, r.width, r.height].map(Math.round));
      const key = JSON.stringify(rects);
      if (key !== rec.sent) { rec.sent = key; post(rec, { event: 'layout', rects }); }
    }
    setInterval(() => { for (const r of pets()) if (r.platforms) sendLayout(r); }, 700);

    window.addEventListener('message', ev => {
      const hit = [...live].find(([, r]) => r.frame && r.frame.contentWindow === ev.source);
      if (!hit || !ev.data) return;                // 只认自己创建的装饰页面
      const [id, rec] = hit;
      if (ev.data.type === 'wb-decor-ready') { rec.sent = ''; post(rec); }
      else if (ev.data.type === 'wb-decor-exit') peek(false);
      else if (ev.data.type === 'wb-decor-hits' && rec.kind === 'pet' && Array.isArray(ev.data.rects)) setHits(id, rec, ev.data.rects);
      else if (ev.data.type === 'wb-decor-state' && typeof ev.data.state === 'string' && ev.data.state.length < 2000) { st.state[id] = ev.data.state; save(); }
    });

    return {
      sync,
      themeChanged: () => broadcast(),
      taskDone: () => broadcast({ event: 'task-success' }),
      taskStarted: () => broadcast({ event: 'task-start' }),
      taskFailed: () => broadcast({ event: 'task-fail' }),
      taskStopped: () => broadcast({ event: 'task-stop' }),
      stateOf: id => st.state[id] || '',
      /** 插件自己的设置页改了选项：记下来并重新载入它的装饰 */
      configure(w, state) {
        if (!w.decor || typeof state !== 'string' || state.length > 2000 || !/^\?[\w=&%.,-]*$/.test(state)) return;
        st.state[w.id] = state; save();
        const rec = live.get(w.id);
        if (rec && rec.frame) { hide(w.id); sync(); }
      },
      /** 刚安装 / 重装：直接用上（会用摄像头的除外，必须用户自己开） */
      installed(id) {
        hide(id);
        const w = items().find(x => x.id === id);
        if (w && !w.decor.camera) { set(w, true); host.log('🎨 Turned on "' + w.name + '". Adjust or turn it off from "Decor" in the top bar', 'l-ok'); }
      }
    };
  }
  window.Decor = { mount };
})();
