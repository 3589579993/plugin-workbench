/**
 * 桌面桌宠的界面：点一下打开工作台、拖着走、右键菜单、把文件拖到身上就吃掉。
 * 神态规则和走路节奏在 pet-art.js；走路时窗口由主进程挪。
 */
(function () {
  'use strict';
  const cat = document.querySelector('.cat'), bubble = document.querySelector('.say');
  let me = null, sayTimer = null, busy = false, depth = 0, shown = '';
  const pm = window.PetArt.mind(cat, {
    idleSleep: true,
    food: () => me ? me.food : 100,
    canWalk: () => !!me?.walk,
    walk: dir => window.desk.walk(dir)
  });

  function say(t, ms = 3200) {
    clearTimeout(sayTimer);
    bubble.textContent = t; bubble.classList.add('on');
    sayTimer = setTimeout(() => bubble.classList.remove('on'), ms);
  }
  async function load() {
    me = await window.desk.state();
    if (!me) return;
    if (shown !== me.kind) { shown = me.kind; cat.innerHTML = window.PetArt.html(me.kind); }
    cat.setAttribute('aria-label', me.name + '：点一下打开工作台，把文件拖到身上就放进存储箱，右键有更多');
    cat.title = me.name + ' · 把文件拖给我';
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
    if (!paths.length) { pm.hold(''); pm.show('sad'); say('I cannot eat that'); return; }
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
      } else { pm.show('sad'); say(r.skipped[0] ? r.skipped[0].why : '没吃进去'); }
    }, 300);
  });
  const short = s => s.length > 12 ? s.slice(0, 11) + '…' : s;

  window.desk.onEvent(m => {
    if (m.type === 'state') load();
    else if (m.type === 'task' && !busy) { pm.show(m.ok ? 'happy' : 'sad'); say(m.ok ? '完成啦，小鱼干 +1' : '有个任务没成功'); }
  });
  setInterval(load, 5 * 60e3);           // 饱食度会慢慢掉，隔一阵重读一次
  load();
})();
