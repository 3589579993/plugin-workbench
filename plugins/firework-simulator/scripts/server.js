'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18403;
const ENTRY = '/';
const APP_DIR = path.join(__dirname, '..', 'app');
const URL = `http://127.0.0.1:${PORT}${ENTRY}`;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.mp4': 'video/mp4', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8'
};

function ping() {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${PORT}/`, { timeout: 1200 }, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 400);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'start';
  if (cmd === 'open-browser') {
    await sdk.request('openUrl', { url: URL });
    console.log('已在系统浏览器打开：' + URL);
    return;
  }
  if (await ping()) {
    console.log('[OK] 本地服务已在运行：' + URL);
    console.log('请直接点击「🌐 内嵌打开界面」体验。');
    return;
  }
  const baseDir = path.resolve(APP_DIR);
  const server = http.createServer((req, res) => {
    let urlPath;
    try {
      urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    } catch (error) {
      res.writeHead(400); res.end('Bad Request'); return;
    }
    let rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    let filePath = path.resolve(baseDir, rel);
    const relativePath = path.relative(baseDir, filePath);
    if (relativePath === '..' || relativePath.startsWith('..' + path.sep) || path.isAbsolute(relativePath)) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404); res.end('Not Found'); return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
  server.listen(PORT, '127.0.0.1', () => {
    console.log('[OK] Firework Simulator 新年烟花模拟器 本地静态服务已就绪：' + URL);
    console.log('请点击「🌐 内嵌打开界面」或「🧭 在系统浏览器打开」。');
  });
  const quit = () => { try { server.close(); } catch (_) {} process.exit(0); };
  process.on('SIGTERM', quit);
  process.on('SIGINT', quit);
  await new Promise(() => {});
});
