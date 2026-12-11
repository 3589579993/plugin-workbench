'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18460;
const URL = `http://127.0.0.1:${PORT}`;
const DIST = path.join(__dirname, '..', 'app', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json'
};

/** 网址 → 构建产物里的文件；越界或没有对应文件时返回 null，网址不合法时抛错 */
function locate(url) {
  const rel = decodeURIComponent(url.split(/[?#]/)[0]).replace(/^\/+/, '');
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
    console.log('[OK] VERT is already running: ' + URL);
    return;
  }
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('VERT build not found: ' + DIST);

  const server = http.createServer((req, res) => {
    let full = null;
    try { full = locate(req.url || '/'); } catch (_) { /* 网址不合法按找不到处理，别让服务崩掉 */ }
    const file = full || path.join(DIST, 'index.html');
    res.writeHead(full ? 200 : 404, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      // 只许连本机：不联系 VERT 官方服务器，视频也就不可能被上传
      'Content-Security-Policy': "connect-src 'self' blob: data:",
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp'
    });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });

  await new Promise((resolve, reject) => { server.on('error', reject); server.listen(PORT, '127.0.0.1', resolve); });
  console.log('[OK] VERT converter is ready: ' + URL);
  console.log('Tip: click "🌐 Open VERT converter (embedded)" and drop files in to convert them on this computer; click "■ Stop" to stop.');

  const quit = () => { server.close(); process.exit(0); };
  process.on('SIGTERM', quit); process.on('SIGINT', quit); process.on('disconnect', quit);
  const hostPid = Number(process.env.WB_HOST_PID);
  if (hostPid) setInterval(() => { try { process.kill(hostPid, 0); } catch (_) { quit(); } }, 5000).unref();
  await new Promise(() => {});
});
