'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18450;
const URL = `http://127.0.0.1:${PORT}`;
const DIST = path.join(__dirname, '..', 'app', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm',
  '.data': 'application/octet-stream', '.webmanifest': 'application/manifest+json'
};

const LANGS = new Set(fs.existsSync(path.join(DIST, 'locales')) ? fs.readdirSync(path.join(DIST, 'locales')) : []);

/** 网址 → 构建产物里的文件；越界或没有对应文件时返回 null，网址不合法时抛错 */
function locate(url) {
  let rel = decodeURIComponent(url.split(/[?#]/)[0]).replace(/^\/+/, '');
  // 界面语言写在网址前缀里（/zh/merge-pdf.html），各语言共用同一份页面
  const [first, ...rest] = rel.split('/');
  if (LANGS.has(first)) rel = rest.join('/');
  const base = path.resolve(DIST, rel);
  if (base !== DIST && !base.startsWith(DIST + path.sep)) return null;
  return [base, path.join(base, 'index.html'), base + '.html']
    .find(f => f.startsWith(DIST + path.sep) && fs.statSync(f, { throwIfNoEntry: false })?.isFile()) || null;
}

function ping() {
  return new Promise((resolve) => {
    const req = http.get(URL, { timeout: 1500 }, (res) => { res.resume(); resolve(res.statusCode >= 200 && res.statusCode < 500); });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'start';
  if (cmd === 'open-browser') {
    await sdk.request('openUrl', { url: URL });
    console.log('Opened in browser: ' + URL);
    return;
  }
  if (await ping()) {
    console.log('[OK] BentoPDF is already running: ' + URL);
    return;
  }
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('BentoPDF build not found: ' + DIST);

  const server = http.createServer((req, res) => {
    let full = null;
    try { full = locate(req.url || '/'); } catch (_) { /* 网址不合法按找不到处理，别让服务崩掉 */ }
    const file = full || path.join(DIST, '404.html');
    res.writeHead(full ? 200 : 404, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp'
    });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });

  await new Promise((resolve, reject) => { server.on('error', reject); server.listen(PORT, '127.0.0.1', resolve); });
  console.log('[OK] BentoPDF toolbox is ready: ' + URL);
  console.log('Tip: click "🌐 Open BentoPDF toolbox (embedded)" to work on files; some tools download components on first use; click "■ Stop" to stop.');

  const quit = () => { server.close(); process.exit(0); };
  process.on('SIGTERM', quit); process.on('SIGINT', quit); process.on('disconnect', quit);
  const hostPid = Number(process.env.WB_HOST_PID);
  if (hostPid) setInterval(() => { try { process.kill(hostPid, 0); } catch (_) { quit(); } }, 5000).unref();
  await new Promise(() => {});
});
