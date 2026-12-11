/* One-click UI language (English ↔ Chinese).
 * The interface is written in English (some pet texts in Chinese). Instead of
 * rewriting every screen, visible strings that exactly match the table in
 * i18n-dict.js are swapped in place, and swapped back when the language changes.
 * User content (file names, logs, typed text) never matches a whole entry, so it stays as is. */
(function (g) {
  'use strict';
  const CJK = /[一-鿿]/;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const ZDAY = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];
  const HI = [['morning', '早上好'], ['afternoon', '下午好'], ['evening', '晚上好'], ['night', '夜深了']];
  const ST = [['succeeded', '成功'], ['failed', '失败'], ['stopped', '停下'], ['missed', '错过']];
  // Lower case: English group → Chinese text. Upper case: Chinese group → English text.
  const CONV = {
    m: v => String(MON.indexOf(v) + 1), M: v => MON[+v - 1] || v,
    l: v => String(MONTH.indexOf(v) + 1), L: v => MONTH[+v - 1] || v,
    w: v => ZDAY[DAY.indexOf(v)] || v, W: v => DAY[ZDAY.indexOf(v)] || v,
    g: v => (HI.find(x => x[0] === v) || [, v])[1], G: v => (HI.find(x => x[1] === v) || [v])[0],
    s: v => (ST.find(x => x[0] === v) || [, v])[1], S: v => (ST.find(x => x[1] === v) || [v])[0],
    r: v => v
  };

  function create(dict) {
    const toZh = new Map(), toEn = new Map();
    for (const [en, zh] of dict.pairs) { toZh.set(en, zh); toEn.set(zh, en); }
    const pats = dict.patterns.map(p => ({ en: new RegExp(p[0]), zh: new RegExp(p[1]), enOut: p[2], zhOut: p[3] }));
    const cache = { zh: new Map(), en: new Map() };

    function core(s, lang, depth) {
      const zh = lang === 'zh';
      if (zh ? CJK.test(s) && !/[A-Za-z]{3}/.test(s) : !CJK.test(s)) return s;
      const hit = (zh ? toZh : toEn).get(s);
      if (hit !== undefined) return hit;
      if (depth > 4) return s;
      for (const p of pats) {
        const m = (zh ? p.en : p.zh).exec(s);
        if (!m) continue;
        return (zh ? p.zhOut : p.enOut).replace(/\$([a-zA-Z]?)(\d)/g, (_, f, i) => {
          const v = m[+i] == null ? '' : m[+i];
          return f ? CONV[f](v) : core(v.trim(), lang, depth + 1);
        });
      }
      return s;
    }
    // Translate one string; leading and trailing spaces are kept.
    function tr(text, lang) {
      if (!text || typeof text !== 'string') return text;
      if (text.includes('\n')) return text.split('\n').map(l => tr(l, lang)).join('\n');
      const s = text.trim();
      if (!s || s.length > 400) return text;
      const c = cache[lang === 'zh' ? 'zh' : 'en'];
      let out = c.get(s);
      if (out === undefined) {
        out = core(s, lang === 'zh' ? 'zh' : 'en', 0);
        if (c.size > 5000) c.clear();
        c.set(s, out);
      }
      if (out === s) return text;
      const a = text.indexOf(s);
      return text.slice(0, a) + out + text.slice(a + s.length);
    }
    return { tr };
  }

  const api = { create };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  if (typeof document === 'undefined' || !g.I18N_DICT) return;

  /* ---------- In a page: translate the DOM and follow the language setting ---------- */
  const { tr } = create(g.I18N_DICT);
  const KEY = 'ui.lang';
  const ATTRS = ['title', 'placeholder', 'aria-label'];
  const SKIP = 'script,style,textarea,pre,code,#log,.sp-result,[contenteditable="true"],.notranslate';
  const bridge = g.wb || g.palette || g.desk || null;
  let lang = 'en';
  try { lang = localStorage.getItem(KEY) === 'zh' ? 'zh' : 'en'; } catch {}
  const textMem = new WeakMap(), attrMem = new WeakMap();

  const skipped = el => !el || !!el.closest(SKIP);
  function doText(n) {
    if (skipped(n.parentElement)) return;
    const cur = n.data, rec = textMem.get(n);
    const src = rec && cur === rec.out ? rec.orig : cur;
    const out = tr(src, lang);
    if (out !== cur) n.data = out;
    if (out !== src) textMem.set(n, { orig: src, out }); else textMem.delete(n);
  }
  function doAttrs(el) {
    if (!el.hasAttribute) return;
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      let mem = attrMem.get(el);
      const cur = el.getAttribute(a), rec = mem && mem[a];
      const src = rec && cur === rec.out ? rec.orig : cur;
      const out = tr(src, lang);
      if (out !== cur) el.setAttribute(a, out);
      if (out !== src) { if (!mem) attrMem.set(el, mem = {}); mem[a] = { orig: src, out }; }
      else if (rec) delete mem[a];
    }
  }
  function walk(node) {
    if (node.nodeType === 3) return doText(node);
    if (node.nodeType !== 1 && node.nodeType !== 9 && node.nodeType !== 11) return;
    if (node.nodeType === 1) { if (skipped(node)) return; doAttrs(node); }
    const it = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    for (let n = it.nextNode(); n; n = it.nextNode()) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }
  let titleSrc = null, titleOut = null;
  function doTitle() {
    const cur = document.title;
    if (cur !== titleOut) titleSrc = cur;
    titleOut = tr(titleSrc, lang);
    if (titleOut !== cur) document.title = titleOut;
  }
  function all() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.documentElement.dataset.lang = lang;
    if (document.body) walk(document.body);
    doTitle();
  }

  const mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttrs(m.target);
      else for (const n of m.addedNodes) walk(n);
    }
  });
  function start() {
    all();
    mo.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();

  // Native dialogs use the same table.
  for (const name of ['alert', 'confirm', 'prompt']) {
    const orig = g[name];
    if (typeof orig === 'function') g[name] = (msg, ...rest) => orig.call(g, tr(String(msg ?? ''), lang), ...rest);
  }

  const listeners = [];
  function apply(next) {
    next = next === 'zh' ? 'zh' : 'en';
    if (next === lang) return;
    lang = next;
    try { localStorage.setItem(KEY, lang); } catch {}
    all();
    for (const fn of listeners) { try { fn(lang); } catch {} }
  }
  g.I18N = {
    tr: (s, l) => tr(s, l || lang),
    get lang() { return lang; },
    set: l => { apply(l); if (bridge && bridge.setLang) bridge.setLang(lang); },
    onChange: fn => listeners.push(fn)
  };
  if (bridge && bridge.lang) bridge.lang().then(apply, () => {});
  if (bridge && bridge.onLang) bridge.onLang(apply);
})(typeof window !== 'undefined' ? window : globalThis);
