'use strict';
/**
 * 工作台装饰（背景 / 浮层 / 挂件 / 桌宠 / 皮肤）：清单校验与文件解析
 * ---------------------------------------------------------------
 * manifest.json 里声明：
 *   "decor": {
 *     "kind": "wallpaper" | "overlay" | "widget" | "pet" | "skin",
 *     "root": "app",               // 网页根目录（包内相对路径）
 *     "entry": "index.html",       // 相对 root 的入口页
 *     "css": "decor/decor.css",    // 可选：只在当背景时注入的样式 / 脚本（相对包目录）
 *     "js":  "decor/decor.js",
 *     "service": "start",          // 可选：要先启动的动作 id，配合 url 使用
 *     "url": "http://127.0.0.1:18405/…",
 *     "camera": true,              // 可选：会用摄像头 → 不自动开启、重启后不自动恢复
 *     "tone": "dark",              // 可选：深色画面，启用时界面自动换成深色
 *     "platforms": true,         // 可选（桌宠）：把界面里卡片、面板的位置告诉它，好站上去
 *     "hint": "…"                  // 可选：启用时给用户的一句提示
 *   }
 * 页面走 wbg://<插件id>/ 协议：每个插件独占一个源，localStorage、ES 模块、绝对路径都能用，
 * 又和宿主页面不同源，碰不到工作台的数据与接口。
 */
const path = require('node:path');

const KINDS = ['wallpaper', 'overlay', 'widget', 'pet', 'skin'];
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ASSET_PREFIX = '/__decor/';

function safeRel(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  const s = value.trim().replace(/\\/g, '/');
  if (s.startsWith('/') || /^[a-zA-Z]:/.test(s) || s.split('/').includes('..')) return '';
  return s;
}

/** 校验并整理 decor 声明；不合法就返回 null（插件仍可正常使用，只是不能当背景） */
function normalizeDecor(raw, id) {
  if (!raw || typeof raw !== 'object' || !KINDS.includes(raw.kind) || !ID_RE.test(String(id || ''))) return null;
  const out = { kind: raw.kind, root: safeRel(raw.root), entry: safeRel(raw.entry), css: safeRel(raw.css), js: safeRel(raw.js) };
  if (raw.camera) out.camera = true;
  if (raw.kind === 'pet' && raw.platforms) out.platforms = true;
  if (raw.tone === 'dark') out.tone = 'dark';
  if (typeof raw.hint === 'string') out.hint = raw.hint.slice(0, 120);
  if (raw.kind === 'skin') return out.css ? out : null;
  if (raw.url !== undefined) {
    if (!/^http:\/\/127\.0\.0\.1:\d+\//.test(String(raw.url))) return null;   // 只允许本机服务
    out.url = raw.url;
    if (typeof raw.service === 'string') out.service = raw.service;
    return out;
  }
  return out.entry ? out : null;
}

/** 把 wbg:// 的路径解析成包内文件；越界或没声明时返回 null */
function resolveDecorFile(pkgDir, decor, pathname) {
  let p;
  try { p = decodeURIComponent(pathname); } catch { return null; }
  const base = path.resolve(pkgDir, p.startsWith(ASSET_PREFIX) ? '.' : decor.root || '.');
  const rel = p.startsWith(ASSET_PREFIX) ? p.slice(ASSET_PREFIX.length) : p.replace(/^\/+/, '');
  if (p.startsWith(ASSET_PREFIX)) {
    const dirs = [decor.css, decor.js].filter(Boolean).map(f => path.posix.dirname(f));
    if (!dirs.some(d => d !== '.' && rel.startsWith(d + '/'))) return null;
  }
  const target = path.resolve(base, rel);
  return target.startsWith(base + path.sep) ? target : null;
}

/** 在插件页面里先于它自己的脚本运行：标记“正在当背景”，并接收宿主消息 */
function bootstrap() {
  const root = document.documentElement;
  root.dataset.wbDecor = '1';
  let last = '';
  addEventListener('message', ev => {
    if (ev.source !== parent || !ev.data || ev.data.type !== 'wb-decor') return;
    if (ev.data.peek) root.dataset.wbPeek = '1'; else delete root.dataset.wbPeek;
    if (ev.data.theme) root.dataset.wbTheme = ev.data.theme;
    dispatchEvent(new CustomEvent('wb-decor', { detail: ev.data }));
  });
  addEventListener('keydown', ev => { if (ev.key === 'Escape') parent.postMessage({ type: 'wb-decor-exit' }, '*'); }, true);
  // 记住页面自己写进网址的状态（例如选了哪座城市），下次打开还原
  setInterval(() => {
    const s = location.search + location.hash;
    if (s !== last) { last = s; parent.postMessage({ type: 'wb-decor-state', state: s }, '*'); }
  }, 2000);
  parent.postMessage({ type: 'wb-decor-ready' }, '*');
}

/**
 * 桌宠页面铺满窗口但不接鼠标，否则会挡住工作台。宿主只在宠物身上放可点的小块，
 * 再把鼠标位置发过来，由这里还原成普通的鼠标事件，桌宠自己的代码不用改。
 * 页面用 window.wbPetHits（选择器）说明哪些元素可点。
 */
function petBridge() {
  let over = null, capture = null, pressed = null, sent = '';
  Element.prototype.setPointerCapture = function () { capture = this; };
  Element.prototype.releasePointerCapture = function () { if (capture === this) capture = null; };
  Element.prototype.hasPointerCapture = function () { return capture === this; };
  function fire(target, type, m) {
    const pointer = type.startsWith('pointer');
    const init = {
      bubbles: !/enter|leave/.test(type), cancelable: true, view: window, clientX: m.x, clientY: m.y,
      button: pointer && !/down|up/.test(type) ? -1 : 0, buttons: m.buttons, detail: 1
    };
    target.dispatchEvent(pointer
      ? new PointerEvent(type, { ...init, pointerId: 1, pointerType: 'mouse', isPrimary: true })
      : new MouseEvent(type, init));
  }
  function moveTo(target, m) {
    if (target === over) return;
    if (over && over.isConnected) for (const t of ['pointerout', 'pointerleave', 'mouseout', 'mouseleave']) fire(over, t, m);
    over = target;
    for (const t of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter']) fire(over, t, m);
  }
  addEventListener('wb-decor', ev => {
    const m = ev.detail;
    if (m.event !== 'pointer' || !document.body) return;
    const target = capture && capture.isConnected ? capture : document.elementFromPoint(m.x, m.y) || document.body;
    moveTo(target, m);
    fire(target, 'pointer' + m.phase, m);
    fire(target, 'mouse' + m.phase, m);
    if (m.phase === 'down') pressed = target;
    // 拖得太快、松手时鼠标已不在宠物身上：也要告诉它松手了
    if (m.phase === 'up' && pressed && pressed !== target && pressed.isConnected) { fire(pressed, 'pointerup', m); fire(pressed, 'mouseup', m); }
    if (m.phase === 'up') { capture = pressed = null; if (m.click) fire(target, 'click', m); }
  });
  setInterval(() => {
    const els = window.wbPetHits ? [...document.querySelectorAll(window.wbPetHits)] : [];
    const rects = els.map(e => e.getBoundingClientRect()).filter(r => r.width && r.height).slice(0, 12)
      .map(r => [r.left, r.top, r.width, r.height].map(Math.round));
    const key = JSON.stringify(rects);
    if (key !== sent) { sent = key; parent.postMessage({ type: 'wb-decor-hits', rects }, '*'); }
  }, 80);
}

function injectHtml(html, decor) {
  const tags = `<script>(${bootstrap})()${decor.kind === 'pet' ? `;(${petBridge})()` : ''}</script>` +
    (decor.css ? `<link rel="stylesheet" href="${ASSET_PREFIX}${decor.css}">` : '') +
    (decor.js ? `<script src="${ASSET_PREFIX}${decor.js}"></script>` : '');
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + tags);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, m => m + tags);
  return tags + html;
}

module.exports = { KINDS, normalizeDecor, resolveDecorFile, injectHtml };
