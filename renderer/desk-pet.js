/**
 * 桌面桌宠的界面：点一下打开工作台、拖着走、右键菜单、把文件拖到身上就吃掉。
 * 神态规则和走路节奏在 pet-art.js；走路时窗口由主进程挪。
 */
(function () {
  'use strict';
  const cat = document.querySelector('.cat'), bubble = document.querySelector('.say');
  let me = null, sayTimer = null, busy = false, depth = 0, shown = '', asking = null;
  const pm = window.PetArt.mind(cat, {
    idleSleep: true,
    food: () => me ? me.food : 100,
    walk: dir => me && me.walk && !asking ? window.desk.walk(dir) : null
  });

  function say(t, ms = 3200) {
    if (asking) unask();
    clearTimeout(sayTimer);
    bubble.textContent = t; bubble.classList.add('on');
    sayTimer = setTimeout(() => bubble.classList.remove('on'), ms);
  }
  /**
   * 带按钮的泡泡：窗口先往上长高，再冒泡；点了按钮、点了“不用”或过一会儿没理就收起。
   * buttons：[[文字, 点了做什么, 完整说明]]
   */
  async function ask(text, buttons, ms = 15000, sub = '') {
    if (asking) unask();
    clearTimeout(sayTimer);
    const token = asking = {};
    await window.desk.tall(true);
    if (asking !== token) return;
    bubble.textContent = '';
    bubble.appendChild(document.createElement('div')).textContent = text;
    if (sub) { const d = bubble.appendChild(document.createElement('div')); d.className = 'file'; d.textContent = sub; }
    for (const [label, fn, tip] of buttons) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; if (tip) b.title = tip;
      b.addEventListener('pointerdown', e => e.stopPropagation());
      b.addEventListener('click', () => { unask(); if (fn) fn(); });
      bubble.appendChild(b);
    }
    document.body.classList.add('tall');
    bubble.classList.add('on', 'ask');
    token.timer = setTimeout(() => { if (asking === token) unask(); }, ms);
  }
  function unask() {
    if (!asking) return;
    clearTimeout(asking.timer); asking = null;
    bubble.classList.remove('on', 'ask');
    document.body.classList.remove('tall');
    window.desk.tall(false);
  }
  /** 吃下一个文件后，问要不要用流水线处理 */
  function offer(file, list) {
    ask('要接着处理它吗？', [...list.map(p => [(p.icon || '⛓') + ' ' + p.name, () => runPipe(p, file), '用流水线“' + p.name + '”处理']), ['不用了', null]]);
  }
  async function runPipe(p, file) {
    const r = await window.desk.pipe(p.id, file).catch(e => ({ ok: false, error: e.message }));
    if (r.ok) { pm.show('happy'); say('开始做“' + short(r.name) + '”，好了叫你', 4200); }
    else { pm.show('sad'); say(r.error || '没开始成功', 4200); }
  }
  async function load() {
    me = await window.desk.state();
    if (!me) return;
    if (shown !== me.kind) { shown = me.kind; cat.innerHTML = window.PetArt.html(me.kind); }
    cat.setAttribute('aria-label', me.name + '：点一下打开工作台，把文件拖到身上就放进存储箱，右键有更多');
    cat.title = me.name + ' · 把文件拖给我';
    pm.poke();
  }

  /* 点、拖、右键 */
  cat.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    try { cat.setPointerCapture(e.pointerId); } catch { /* 合成事件没有指针 */ }
    pm.poke();
    window.desk.dragStart();
  });
  cat.addEventListener('pointerup', async e => {
    if (e.button !== 0) return;
    const moved = await window.desk.dragEnd();
    if (!moved) { pm.show('happy'); window.desk.open(); }
  });
  cat.addEventListener('lostpointercapture', () => window.desk.dragEnd());
  cat.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pm.show('happy'); window.desk.open(); } });
  window.addEventListener('contextmenu', e => { e.preventDefault(); pm.poke(); window.desk.menu(); });

  /* 喂文件：悬在头上就张着嘴，松手嚼两下 */
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (++depth === 1 && !busy) { pm.hold('eat'); say('啊——', 8000); }
  });
  window.addEventListener('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  window.addEventListener('dragleave', e => {
    if (!hasFiles(e) || --depth > 0) return;
    depth = 0;
    if (!busy) { pm.hold(''); bubble.classList.remove('on'); }
  });
  window.addEventListener('drop', async e => {
    e.preventDefault();
    depth = 0;
    const paths = [...(e.dataTransfer?.files || [])].map(f => window.desk.pathOf(f)).filter(Boolean);
    if (!paths.length) { pm.hold(''); pm.show('sad'); say('这个吃不了'); return; }
    busy = true;
    for (let i = 0; i < Math.min(3, paths.length); i++) setTimeout(() => {
      const c = document.createElement('i'); c.className = 'crumb'; document.body.append(c); setTimeout(() => c.remove(), 600);
    }, i * 120);
    let r = { added: [], skipped: [] };
    try { r = await window.desk.feed(paths); } catch { /* 下面按没吃进去处理 */ }
    setTimeout(() => {
      busy = false; pm.hold('');
      if (r.added.length) {
        pm.show('eat', 1400); setTimeout(() => pm.show('happy'), 1400);
        const what = r.added.length === 1 ? '“' + short(r.added[0]) + '”' : r.added.length + ' 个文件';
        say('吃掉了' + what + '，放在存储箱里' + (r.skipped.length ? '（' + r.skipped[0].why + '）' : ''), 3800);
        if (r.offer && r.offer.length && r.file) setTimeout(() => { if (!busy && !depth) offer(r.file, r.offer); }, 1900);
      } else { pm.show('sad'); say(r.skipped[0] ? r.skipped[0].why : '没吃进去'); }
    }, 300);
  });
  const short = s => s.length > 12 ? s.slice(0, 11) + '…' : s;

  window.desk.onEvent(m => {
    if (m.type === 'state') load();
    else if (m.type === 'task' && !busy && !asking) { pm.show(m.ok ? 'happy' : 'sad'); say(m.ok ? '完成啦，小鱼干 +1' : '有个任务没成功'); }
    else if (m.type === 'pipe') {
      if (m.ok) {
        pm.show('happy', 2400);
        const file = m.product ? m.product.split(/[\\/]/).pop() : '';
        ask('做好啦！', [...(m.product ? [['打开看看', () => window.desk.openResult(m.product), m.product]] : []), ['好的', null]], 30000, file);
      } else if (!m.stopped) {
        pm.show('sad', 2400);
        ask('“' + short(m.name) + '”' + (m.step ? '第 ' + m.step + ' 步' : '') + '没成功', [['去看看', () => window.desk.openPipes()], ['好的', null]], 30000);
      }
    }
  });
  setInterval(load, 5 * 60e3);           // 饱食度会慢慢掉，隔一阵重读一次
  load();
})();
