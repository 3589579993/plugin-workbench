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
    { id: 'claude', name: 'Claude', role: '架构师', spriteRow: 0, online: /claude/.test(low), thought: '正在审阅代码与上下文' },
    { id: 'ollama', name: 'Ollama', role: '本地模型', spriteRow: 1, online: /ollama/.test(low), thought: '随时待命离线推理' },
    { id: 'codex', name: 'Codex', role: '工程师', spriteRow: 2, online: /codex|node/.test(low), thought: '正在构建插件与跑测试' },
    { id: 'gemini', name: 'Gemini', role: '研究员', spriteRow: 3, online: /gemini|electron/.test(low), thought: '分析工作台生态与方案' },
    { id: 'whisper', name: 'Whisper', role: '速记员', spriteRow: 4, online: /whisper/.test(low), thought: '随时准备离线语音转写' },
    { id: 'python', name: 'PyAgent', role: '自动化', spriteRow: 5, online: /python/.test(low), thought: '巡检网页监控与脚本任务' }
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
    console.log('已在浏览器打开：' + URL);
    return;
  }
  if (await ping()) {
    console.log('[OK] AI Town 像素小镇已在运行：' + URL);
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

  console.log('[OK] AI Town 像素小镇已就绪：' + URL);
  console.log('提示：点击「🌐 内嵌打开像素小镇」即可观看并互动；点「■ 停止」关闭服务。');

  const quit = () => { server.close(); process.exit(process.exitCode || 0); };
  process.on('SIGTERM', quit); process.on('SIGINT', quit); process.on('disconnect', quit);
  const hostPid = Number(process.env.WB_HOST_PID);
  if (hostPid) setInterval(() => { try { process.kill(hostPid, 0); } catch (_) { quit(); } }, 5000).unref();
  await new Promise(() => {});
});
