/** 命令面板：上半部分是搜索逻辑（可在 Node 里单测），下半部分画界面。 */
(function (global) {
  'use strict';

  // 按拼音排序时每个声母的第一个字；落在哪一段，首字母就是哪个（多音字可能不准）
  const FIRST = '阿八嚓哒妸发旮哈讥咔垃妈拏噢妑七呥扨它穵夕丫帀';
  const LETTERS = 'abcdefghjklmnopqrstwxyz';
  const collator = new Intl.Collator('zh-CN-u-co-pinyin');
  function initials(text) {
    let out = '';
    for (const ch of String(text).toLowerCase()) {
      if (/[a-z0-9]/.test(ch)) out += ch;
      else if (/[一-鿿]/.test(ch)) {
        let i = FIRST.length - 1;
        while (i > 0 && collator.compare(ch, FIRST[i]) < 0) i--;
        out += LETTERS[i];
      }
    }
    return out;
  }

  function scoreWord(word, item) {
    const title = item.title.toLowerCase(), sub = (item.sub || '').toLowerCase();
    if (title.startsWith(word)) return 100;
    if (title.includes(word)) return 80;
    if (sub.includes(word)) return 50;
    if (/^[a-z0-9]+$/.test(word)) {
      const ini = item.ini || (item.ini = [initials(item.title), initials(item.sub || '')]);
      if (ini[0].startsWith(word)) return 70;
      if (word.length > 1 && ini[0].includes(word)) return 60;
      if (word.length > 1 && ini[1].includes(word)) return 40;
    }
    return (item.words || '').toLowerCase().includes(word) ? 20 : 0;
  }

  /** 每个词都要命中；同分时最近用过的靠前，再按原顺序 */
  function search(items, query, recent = []) {
    const words = String(query).toLowerCase().split(/\s+/).filter(Boolean);
    const rank = key => { const i = recent.indexOf(key); return i < 0 ? Infinity : i; };
    const scored = items.map((item, i) => {
      const s = words.map(w => scoreWord(w, item));
      return { item, i, score: s.includes(0) ? -1 : s.reduce((a, b) => a + b, 0), r: rank(item.key) };
    }).filter(x => x.score >= 0);
    return scored.sort((a, b) => b.score - a.score || (a.r === b.r ? 0 : a.r - b.r) || a.i - b.i).map(x => x.item);
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { initials, search }; return; }

  /* ── 界面 ── */
  try { if (localStorage.getItem('ui.theme') === 'dark') document.documentElement.dataset.theme = 'dark'; } catch { /* 用浅色 */ }
  const q = document.getElementById('q'), list = document.getElementById('list');
  let items = [], recent = [], shown = [], at = 0, planned = null, planFor = '', planTimer = null;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };

  function mark() {
    [...list.querySelectorAll('[role=option]')].forEach((li, i) => {
      li.setAttribute('aria-selected', String(i === at));
      if (i === at) { li.scrollIntoView({ block: 'nearest' }); q.setAttribute('aria-activedescendant', li.id); }
    });
  }
  function render() {
    const query = q.value.trim();
    shown = search(items, query, recent);
    if (planned && planFor === query) shown.unshift(planned);
    at = 0;
    list.textContent = '';
    if (!shown.length) list.appendChild(el('li', 'none', items.length ? 'No matches, try another word' : ''));
    const used = query ? 0 : shown.filter(x => recent.includes(x.key)).length;
    shown.forEach((x, i) => {
      if (x === planned) list.appendChild(el('li', 'head', 'Build a pipeline'));
      else if (x === shown[1] && shown[0] === planned) list.appendChild(el('li', 'head', 'Actions'));
      if (used && i === 0) list.appendChild(el('li', 'head', 'Recent'));
      if (used && i === used) list.appendChild(el('li', 'head', 'All'));
      const li = el('li', '', '');
      li.id = 'o' + i;
      li.setAttribute('role', 'option');
      if (x.plan) li.className = 'plan';
      li.append(el('span', 'ic', x.icon), el('span', 't', x.title), el('span', x.running ? 's run' : 's', x.running ? 'Running · view' : x.sub));
      li.onmousemove = () => { if (at !== i) { at = i; mark(); } };
      li.onclick = () => global.palette.choose(x.key);
      list.appendChild(li);
    });
    list.scrollTop = 0;
    mark();
  }
  /** 像一句话（够长、带空格或中文）就去问主进程能不能拼成流水线，能就放在第一行 */
  function askPlan() {
    const query = q.value.trim();
    clearTimeout(planTimer);
    if (planned && planFor !== query) { planned = null; }
    if (query.length < 4 || !(/\s/.test(query) || /[\u4e00-\u9fff]/.test(query))) return;
    planTimer = setTimeout(async () => {
      const r = await global.palette.plan(query).catch(() => null);
      if (q.value.trim() !== query) return;
      const key = 'pipe:' + query.replace(/\n/g, ' ');
      planned = r && r.ok ? { key, icon: '⛓', title: r.steps.map(s => s.label).join(' → '), sub: r.name, plan: true }
        : r && r.aiOn && query.length >= 6 ? { key, icon: '✦', title: 'Ask AI to build a pipeline for this', sub: 'AI', plan: true } : null;
      planFor = query;
      render();
    }, 160);
  }
  q.oninput = () => { render(); askPlan(); };
  global.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;      // 正在用输入法选字
    if (e.key === 'Escape') global.palette.close();
    else if (e.key === 'Enter') { if (shown[at]) global.palette.choose(shown[at].key); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (shown.length) { at = (at + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length; mark(); }
    } else if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) global.palette.close();
    else return;
    e.preventDefault();
  });
  global.palette.load().then(r => { items = r.items; recent = r.recent; render(); });
  q.focus();
})(typeof window !== 'undefined' ? window : globalThis);
