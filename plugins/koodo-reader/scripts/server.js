'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18440;
const URL = `http://127.0.0.1:${PORT}`;
const DIST = path.join(__dirname, '..', 'app', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.eot': 'application/vnd.ms-fontobject'
};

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
    console.log('Opened in browser:' + URL);
    return;
  }
  if (await ping()) {
    console.log('[OK] Kudo Reader local service is already running:' + URL);
    return;
  }
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('No local construction product found for Kudo Reader:' + DIST);

  const server = http.createServer((req, res) => {
    const u = (req.url || '/').split('?')[0];
    const rel = u === '/' ? 'index.html' : decodeURIComponent(u.replace(/^\/+/, ''));
    let full = path.resolve(DIST, rel);
    if (!full.startsWith(DIST) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      full = path.join(DIST, 'index.html');
    }
    const ext = path.extname(full).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(full).pipe(res);
  });

  await new Promise((resolve, reject) => { server.on('error', reject); server.listen(PORT, '127.0.0.1', resolve); });
  console.log('[OK] Kudo Reader local e-book reader ready:' + URL);
  console.log('Nintendo: Click \"Pop-in-the-local bookcase reader \" to drag into the local EPUB/PDF to read; point \"    Stop \" closes.');

  const quit = () => { server.close(); process.exit(process.exitCode || 0); };
  process.on('SIGTERM', quit); process.on('SIGINT', quit); process.on('disconnect', quit);
  const hostPid = Number(process.env.WB_HOST_PID);
  if (hostPid) setInterval(() => { try { process.kill(hostPid, 0); } catch (_) { quit(); } }, 5000).unref();
  await new Promise(() => {});
});
