/**
 * 首页布局：有哪些模块、每个模块能多大、5 套现成模板、插件自带的模块。
 * 布局就是一个有先后的列表 [{ m: 模块, s: 尺寸 }]，网格按顺序自动排满。主进程和界面共用。
 */
(function (global) {
  'use strict';
  /** 尺寸：[名字, 占几列, 占几行]，首页一共 4 列 */
  const SIZES = { S: ['Small', 1, 1], M: ['Medium', 2, 1], T: ['Portrait', 1, 2], L: ['Large', 2, 2], H: ['Tall', 2, 3], W: ['Wide', 4, 1], XL: ['Huge', 4, 2] };
  /** 自带模块：名字、一句话、可选尺寸、默认尺寸 */
  const MODULES = {
    tasks: ['Recent tasks and outputs', 'To-dos, progress and finished files', ['S', 'L', 'XL'], 'L'],
    pet: ['Pet', 'A little buddy while you work', ['S', 'T', 'L', 'XL'], 'T'],
    hot: ['Trending today', 'Weibo, Zhihu, Bilibili and more', ['S', 'T', 'L', 'H'], 'T'],
    quick: ['Quick actions', 'Your most used plugins, one click to run', ['S', 'M', 'W'], 'M'],
    music: ['Music', 'Play music from this computer', ['S', 'M'], 'M'],
    heat: ['Footprints', 'Tasks finished each day', ['S', 'M'], 'M'],
    auto: ['Automations', 'Plugins that run on a schedule', ['S', 'M', 'L'], 'M'],
    inbox: ['Inbox', 'Files fed to the pet, ready to hand to plugins', ['S', 'M', 'T', 'L'], 'S'],
    pipes: ['Pipelines', 'Chained plugins, one click to run', ['S', 'M', 'W', 'L'], 'W']
  };
  const t = (id, name, desc, list, calm = false) => ({ id, name, desc, calm, items: list.split(' ').map(x => { const [m, s] = x.split('/'); return { m, s }; }) });
  const TEMPLATES = [
    t('balance', 'Balanced', 'Every module on one screen', 'tasks/L pet/T hot/T pipes/W quick/M music/M heat/M inbox/S auto/S'),
    t('calm', 'Minimal', 'Just the greeting and your favorites', 'quick/W tasks/S music/M pet/S', true),
    t('buddy', 'Companion', 'The pet takes center stage', 'pet/XL tasks/L music/M quick/M heat/M auto/S hot/S'),
    t('news', 'Morning', 'See what is happening today first', 'hot/H tasks/L music/S quick/S heat/M auto/S pet/S'),
    t('board', 'Tasks', 'A three-column task board fills the top', 'tasks/XL quick/M auto/S hot/S heat/M music/S pet/S')
  ];
  const PLUGIN = /^plugin:[^:]{1,80}:[\w@-]{1,40}$/;
  const MAX = 24;

  /** 整理一份布局；没设置过或格式不对就用“均衡” */
  function normalize(raw) {
    if (!raw || !Array.isArray(raw.items)) return { calm: TEMPLATES[0].calm, items: TEMPLATES[0].items.map(x => ({ ...x })) };
    const seen = new Set(), items = [];
    for (const x of raw.items) {
      if (!x || typeof x.m !== 'string' || seen.has(x.m) || items.length >= MAX) continue;
      const own = Object.hasOwn(MODULES, x.m) ? MODULES[x.m] : null;
      if (!own && !PLUGIN.test(x.m)) continue;
      seen.add(x.m);
      items.push({ m: x.m, s: own ? (own[2].includes(x.s) ? x.s : own[3]) : Object.hasOwn(SIZES, x.s) ? x.s : 'S' });
    }
    return { calm: !!raw.calm, items };
  }

  /** 校验插件清单里的 home 字段：[{ id, title, entry, sizes }] */
  function pluginHome(raw) {
    const seen = new Set();
    return (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(x => x && typeof x === 'object').map(x => ({
      id: String(x.id || 'main'), title: String(x.title || '').trim().slice(0, 20), entry: String(x.entry || '').trim().replace(/\\/g, '/'),
      sizes: (Array.isArray(x.sizes) ? x.sizes : []).filter(s => Object.hasOwn(SIZES, s))
    })).filter(x => {
      const ok = /^[\w-]{1,40}$/.test(x.id) && !seen.has(x.id) && /^[^/:][^:]*\.html?$/i.test(x.entry) && !x.entry.split('/').includes('..');
      if (ok) { seen.add(x.id); if (!x.sizes.length) x.sizes = ['S', 'M', 'L']; }
      return ok;
    }).slice(0, 6);
  }

  /** 现在能用的所有模块：自带的 + 已装插件带来的 */
  function catalog(workspaces) {
    const out = new Map();
    for (const [m, [title, desc, sizes, s]] of Object.entries(MODULES)) out.set(m, { m, title, desc, sizes, s });
    for (const w of workspaces) {
      for (const h of w.home || []) {
        const m = 'plugin:' + w.id + ':' + h.id;
        out.set(m, { m, title: h.title || w.name, desc: 'From “' + w.name + '”', icon: w.icon, sizes: h.sizes, s: h.sizes[0], ws: w.id, src: 'wsp://local/' + encodeURIComponent(w.id) + '/' + h.entry });
      }
      // 天气、时钟这类桌面挂件，也能直接放上首页
      if (w.decor && w.decor.kind === 'widget' && w.decor.entry) {
        const m = 'plugin:' + w.id + ':@widget';
        out.set(m, { m, title: w.name, desc: 'Desktop widget; double-click to switch content', icon: w.icon, sizes: ['S', 'M'], s: 'S', ws: w.id, widget: true, src: 'wbg://' + w.id + '/' + w.decor.entry });
      }
    }
    return out;
  }

  const api = { SIZES, MODULES, TEMPLATES, normalize, pluginHome, catalog };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.HomeLayout = api;
})(typeof window !== 'undefined' ? window : globalThis);
