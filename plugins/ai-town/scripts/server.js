'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execSync } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18430;
const URL = `http://127.0.0.1:${PORT}`;
const APP_DIR = path.join(__dirname, '..', 'app');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.ico': 'image/x-icon'
};

function probeLocalAgents() {
  let ps = '';
  try { ps = execSync('ps -axo comm=', { encoding: 'utf8', timeout: 1500 }); } catch (_) {}
  const low = ps.toLowerCase();
  return [
    { id: 'claude', name: 'Claude', role: 'Architect', spriteRow: 0, online: /claude/.test(low), thought: 'Reading code and context' },
    { id: 'ollama', name: 'Ollama', role: 'Local Model', spriteRow: 1, online: /ollama/.test(low), thought: 'Stand by to get off the line of reasoning.' },
    { id: 'codex', name: 'Codex', role: 'Engineer', spriteRow: 2, online: /codex|node/.test(low), thought: 'Build plugins and running tests' },
    { id: 'gemini', name: 'Gemini', role: 'Fellows', spriteRow: 3, online: /gemini|electron/.test(low), thought: 'Ecology and programme of the analytical desk' },
    { id: 'whisper', name: 'Whisper', role: 'Stenographer.', spriteRow: 4, online: /whisper/.test(low), thought: 'Stand by for offline voice rewrite.' },
    { id: 'python', name: 'PyAgent', role: 'Automation', spriteRow: 5, online: /python/.test(low), thought: 'Inspection web monitoring and scripting tasks' }
  ];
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
    console.log('Opened in browser:' + URL);
    return;
  }
  if (await ping()) {
    console.log('[OK] AI Town Pixels Town is running:' + URL);
    return;
  }

  const server = http.createServer((req, res) => {
    const u = (req.url || '/').split('?')[0];
    if (u === '/api/agents') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ agents: probeLocalAgents(), ts: Date.now() }));
      return;
    }
    const rel = u === '/' ? 'index.html' : decodeURIComponent(u.replace(/^\/+/, ''));
    const full = path.resolve(APP_DIR, rel);
    if (!full.startsWith(APP_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      res.writeHead(404); res.end('Not Found'); return;
    }
    const ext = path.extname(full).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(full).pipe(res);
  });

  await new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(PORT, '127.0.0.1', resolve);
  });

  console.log('[OK] AI Town Pixel Town is ready:' + URL);
  console.log('Nintendo: Click on \"Pixels town open in   \" to watch and interact; dot \"   stop\" off.');

  const quit = () => { server.close(); process.exit(process.exitCode || 0); };
  process.on('SIGTERM', quit); process.on('SIGINT', quit); process.on('disconnect', quit);
  const hostPid = Number(process.env.WB_HOST_PID);
  if (hostPid) setInterval(() => { try { process.kill(hostPid, 0); } catch (_) { quit(); } }, 5000).unref();
  await new Promise(() => {});
});
