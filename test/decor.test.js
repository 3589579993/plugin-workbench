'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { normalizeDecor, resolveDecorFile, injectHtml } = require('../lib/decor');

const PLUGINS = path.join(__dirname, '..', 'plugins');
const IDS = ['win98-css', 'arwes-scifi', 'firework-simulator', 'canvas-confetti', 'barehands-holo', 'shan-shui-inf',
  'city-roads', 'ez-tree', 'pqina-flip', 'koi-no-yume', 'koi-pond-garden', 'snowflakes-js',
  'meteocons', 'nes-css', 'system-css', 'doodle-css', 'vscode-pets', 'dsh-pet', 'oneko-js', 'aora-bot', 'web-esheep', 'pet-pet'];

test('22 款装饰插件都声明了可用的 decor，且文件齐全', () => {
  for (const id of IDS) {
    const dir = path.join(PLUGINS, id);
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    const d = normalizeDecor(m.decor, m.id);
    assert.ok(d, id);
    if (d.entry) assert.ok(fs.existsSync(resolveDecorFile(dir, d, '/' + d.entry)), id + ' entry');
    for (const f of [d.css, d.js].filter(Boolean)) assert.ok(fs.existsSync(resolveDecorFile(dir, d, '/__decor/' + f)), id + ' ' + f);
  }
});

test('非法声明被忽略：未知类型、越界路径、非本机网址', () => {
  assert.equal(normalizeDecor({ kind: 'evil', entry: 'a.html' }, 'x'), null);
  assert.equal(normalizeDecor({ kind: 'wallpaper', entry: '../a.html' }, 'x'), null);
  assert.equal(normalizeDecor({ kind: 'wallpaper', url: 'https://example.com/' }, 'x'), null);
  assert.equal(normalizeDecor({ kind: 'wallpaper', entry: 'a.html' }, '中文 id'), null);
});

test('文件解析不会越出网页根目录，也不暴露 decor 之外的包内文件', () => {
  const d = normalizeDecor({ kind: 'wallpaper', root: 'ui', entry: 'index.html', css: 'decor/a.css' }, 'x');
  assert.equal(resolveDecorFile('/pkg', d, '/index.html'), path.resolve('/pkg/ui/index.html'));
  assert.equal(resolveDecorFile('/pkg', d, '/..%2fmanifest.json'), null);
  assert.equal(resolveDecorFile('/pkg', d, '/__decor/decor/a.css'), path.resolve('/pkg/decor/a.css'));
  assert.equal(resolveDecorFile('/pkg', d, '/__decor/manifest.json'), null);
  assert.equal(resolveDecorFile('/pkg', d, '/__decor/decor/..%2f..%2f..%2fetc/passwd'), null);
});

test('注入脚本排在页面自己的脚本之前', () => {
  const html = injectHtml('<html><head><script src="app.js"></script></head></html>', { css: 'decor/a.css', js: 'decor/a.js' });
  assert.ok(html.indexOf('wbDecor') < html.indexOf('app.js'));
  assert.ok(html.includes('/__decor/decor/a.css') && html.includes('/__decor/decor/a.js'));
});

test('只有桌宠会注入鼠标转发脚本，platforms 也只对桌宠有效', () => {
  const page = '<html><head></head></html>';
  assert.ok(injectHtml(page, { kind: 'pet' }).includes('wb-decor-hits'));
  assert.ok(!injectHtml(page, { kind: 'overlay' }).includes('wb-decor-hits'));
  assert.equal(normalizeDecor({ kind: 'pet', entry: 'a.html', platforms: true }, 'x').platforms, true);
  assert.equal(normalizeDecor({ kind: 'overlay', entry: 'a.html', platforms: true }, 'x').platforms, undefined);
});
