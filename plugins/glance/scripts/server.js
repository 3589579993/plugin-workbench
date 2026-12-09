'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18350;
const URL = `http://127.0.0.1:${PORT}`;
const BIN = path.join(__dirname, '..', 'bin', process.platform === 'win32' ? 'glance.exe' : 'glance');

const DEFAULT_CONFIG = `server:
  host: 127.0.0.1
  port: ${PORT}

theme:
  background-color: 240 21 15
  primary-color: 217 92 76
  positive-color: 115 54 76
  negative-color: 347 70 65

pages:
  - name: 每日看板
    columns:
      - size: small
        widgets:
          - type: clock
            hour-format: 24h
          - type: calendar
            first-day-of-week: monday
          - type: weather
            location: Beijing, China
            units: metric
          - type: bookmarks
            groups:
              - title: 常用开发
                links:
                  - title: GitHub
                    url: https://github.com
                  - title: MDN Web Docs
                    url: https://developer.mozilla.org
                  - title: V2EX
                    url: https://www.v2ex.com
      - size: full widgets: - type: handler-news limit: 15 collapse-affer: 8 - type: rs Title: science and technology information: 10 collapse-affer: 5 feeds: - url: https://www.ruanyifeng.com/blog/atom.xml
                Tile:   Nun I's web log - url: https://sspai.com/feed
                tile: minorities: - type: releases title: updates: -glanceapp/glance - useemmos/memos -yt-dlp/yt-dlp
`;

function ping() {
  return new Promise((resolve) => {
    const req = http.get(URL, { timeout: 1500 }, (res) => { res.resume(); resolve(res.statusCode >= 200 && res.statusCode < 500); });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

function ensureConfig() {
  const dir = process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data');
  fs.mkdirSync(dir, { recursive: true });
  const cfg = path.join(dir, 'glance.yml');
  if (!fs.existsSync(cfg)) fs.writeFileSync(cfg, DEFAULT_CONFIG, 'utf8');
  return { dir, cfg };
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'start';
  if (cmd === 'open-browser') {
    await sdk.request('openUrl', { url: URL });
    console.log('Opened in browser:' + URL);
    return;
  }
  if (cmd === 'open-config') {
    const { dir, cfg } = ensureConfig();
    await sdk.request('openPath', { path: dir });
    console.log('Open profile directory (modify glance.yml custom-defined module):' + cfg);
    return;
  }
  if (await ping()) {
    console.log('[OK] Glance service is already running:' + URL);
    return;
  }
  if (process.platform !== 'darwin' || process.arch !== 'arm64') {
    throw new Error('Apple Silicon macos for built-in Glance engine');
  }
  if (!fs.existsSync(BIN)) throw new Error('No built-in glass engine found:' + BIN);
  try { fs.chmodSync(BIN, 0o755); } catch (_) {}

  const { cfg } = ensureConfig();
  console.log('Launching Glance Personal Aggregation Watchboard...');
  console.log('Profile:' + cfg);
  const child = spawn(BIN, ['--config', cfg], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  child.stdout.on('data', d => process.stdout.write(d));
  child.stderr.on('data', d => process.stderr.write(d));

  // 引擎自己退出（崩溃、参数错误等）要算失败，不能显示成“成功”
  const exited = new Promise((resolve, reject) => {
    child.on('error', err => reject(new Error('Service startup failed:' + err.message)));
    child.on('exit', (code, signal) => code === 0 ? resolve() : reject(new Error('Service process exits abnormally (' + (signal || code) + '）')));
  });
  exited.catch(() => {});
  const quit = () => { try { child.kill('SIGTERM'); } catch (_) {} process.exit(process.exitCode || 0); };
  process.on('SIGTERM', quit); process.on('SIGINT', quit); process.on('disconnect', quit);
  const hostPid = Number(process.env.WB_HOST_PID);
  if (hostPid) setInterval(() => { try { process.kill(hostPid, 0); } catch (_) { quit(); } }, 5000).unref();

  for (let i = 0; i < 35; i++) {
    if (await ping()) {
      console.log('[OK] Glance Aggregation Watchboard ready:' + URL);
      console.log('Nintendo: Click \"Photo-Embedded Opens the Aggregator \" to use; point \"    Stop\" closes the service.');
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('Early exit of service process'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('Glance start timeout, check port ' + PORT);
});
