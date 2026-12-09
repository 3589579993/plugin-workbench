/**
 * 桌面桌宠的界面：点一下打开工作台、拖着走、右键菜单、把文件拖到身上就吃掉。
 */
(function () {
  'use strict';
  const cat = document.querySelector('.cat'), bubble = document.querySelector('.say');
  let me = null, sayTimer = null, busy = false, depth = 0, awake = 0;

  function say(t, ms = 3200) {
    clearTimeout(sayTimer);
    bubble.textContent = t; bubble.classList.add('on');
    sayTimer = setTimeout(() => bubble.classList.remove('on'), ms);
  }
  function act(...cls) {
    awake = Date.now() + 60e3;
    cat.classList.remove('sleep', 'joy', 'sad', 'eat', 'open');
    void cat.offsetWidth;
    cat.classList.add(...cls);
  }
  const asleep = () => { const h = new Date().getHours(); return (h >= 23 || h < 6) && Date.now() > awake; };
  function nap() { if (!busy && !cat.classList.contains('open')) cat.classList.toggle('sleep', asleep()); }
  async function load() {
    me = await window.desk.state();
    if (!me) return;
    cat.innerHTML = window.PetArt.catSvg(me.outfit);
    cat.setAttribute('aria-label', me.name + ': click to open the workbench, drop files on me to put them in the inbox, right-click for more');
    cat.title = me.name + ' · drop files on me';
    nap();
  }

  /* 点、拖、右键 */
  cat.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    try { cat.setPointerCapture(e.pointerId); } catch { /* 合成事件没有指针 */ }
    window.desk.dragStart();
  });
  cat.addEventListener('pointerup', async e => {
    if (e.button !== 0) return;
    const moved = await window.desk.dragEnd();
    if (!moved) { act('joy'); window.desk.open(); }
  });
  cat.addEventListener('lostpointercapture', () => window.desk.dragEnd());
  cat.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.desk.open(); } });
  window.addEventListener('contextmenu', e => { e.preventDefault(); window.desk.menu(); });

  /* 喂文件 */
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (++depth === 1 && !busy) { act('open'); say('Aaah—', 8000); }
  });
  window.addEventListener('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  window.addEventListener('dragleave', e => {
    if (!hasFiles(e) || --depth > 0) return;
    depth = 0;
    if (!busy) { cat.classList.remove('open'); bubble.classList.remove('on'); nap(); }
  });
  window.addEventListener('drop', async e => {
    e.preventDefault();
    depth = 0;
    const paths = [...(e.dataTransfer?.files || [])].map(f => window.desk.pathOf(f)).filter(Boolean);
    if (!paths.length) { cat.classList.remove('open'); act('sad'); say('I cannot eat that'); return; }
    busy = true;
    for (let i = 0; i < Math.min(3, paths.length); i++) setTimeout(() => {
      const c = document.createElement('i'); c.className = 'crumb'; document.body.append(c); setTimeout(() => c.remove(), 600);
    }, i * 120);
    let r = { added: [], skipped: [] };
    try { r = await window.desk.feed(paths); } catch { /* 下面按没吃进去处理 */ }
    setTimeout(() => {
      busy = false;
      if (r.added.length) {
        act('eat');
        const what = r.added.length === 1 ? '“' + short(r.added[0]) + '”' : r.added.length + ' files';
        say('Ate ' + what + ', it is in the inbox' + (r.skipped.length ? ' (' + r.skipped[0].why + ')' : ''), 3800);
      } else { act('sad'); say(r.skipped[0] ? r.skipped[0].why : 'Nothing went in'); }
    }, 260);
  });
  const short = s => s.length > 12 ? s.slice(0, 11) + '…' : s;

  window.desk.onEvent(m => {
    if (m.type === 'state') load();
    else if (m.type === 'task' && !busy) { act(m.ok ? 'joy' : 'sad'); say(m.ok ? 'Done! Fish snack +1' : 'A task failed'); }
  });
  setInterval(nap, 60e3);
  load();
})();
