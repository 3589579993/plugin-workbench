'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18350;
const URL = `http://127.0.0.1:${PORT}`;

const DEFAULT_CONFIG = `server:
  host: 127.0.0.1
  port: ${PORT}

theme:
  background-color: 240 21 15
  primary-color: 217 92 76
  positive-color: 115 54 76
  negative-color: 347 70 65

pages:
  - name: Daily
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
              - title: Dev tools
                links:
                  - title: GitHub
                    url: https://github.com
                  - title: MDN Web Docs
                    url: https://developer.mozilla.org
                  - title: V2EX
                    url: https://www.v2ex.com
      - size: full
        widgets:
          - type: hacker-news
            limit: 15
            collapse-after: 8
          - type: rss
            title: Tech news
            limit: 10
            collapse-after: 5
            feeds:
              - url: https://www.ruanyifeng.com/blog/atom.xml
                title: Ruan Yifeng's Weblog
              - url: https://sspai.com/feed
                title: SSPAI
      - size: small
        widgets:
          - type: releases
            title: Open-source releases
            repositories:
              - glanceapp/glance
              - usememos/memos
              - yt-dlp/yt-dlp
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
    console.log('Opened in browser: ' + URL);
    return;
  }
  if (cmd === 'open-config') {
    const { dir, cfg } = ensureConfig();
    await sdk.request('openPath', { path: dir });
    console.log('Opened config folder (edit glance.yml to customize widgets): ' + cfg);
    return;
  }
  if (await ping()) {
    console.log('[OK] Glance is already running: ' + URL);
    return;
  }

  const { cfg } = ensureConfig();
  console.log('Starting the Glance dashboard…');
  console.log('Config file: ' + cfg);
  const bin = await sdk.runtime.tool('glance');
  const child = spawn(bin, ['--config', cfg], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  child.stdout.on('data', d => process.stdout.write(d));
  child.stderr.on('data', d => process.stderr.write(d));

  // 引擎自己退出（崩溃、参数错误等）要算失败，不能显示成“成功”
  const exited = new Promise((resolve, reject) => {
    child.on('error', err => reject(new Error('Service failed to start: ' + err.message)));
    child.on('exit', (code, signal) => code === 0 ? resolve() : reject(new Error('Service process exited unexpectedly (' + (signal || code) + ')')));
  });
  exited.catch(() => {});
  const quit = () => { try { child.kill('SIGTERM'); } catch (_) {} process.exit(process.exitCode || 0); };
  process.on('SIGTERM', quit); process.on('SIGINT', quit); process.on('disconnect', quit);
  const hostPid = Number(process.env.WB_HOST_PID);
  if (hostPid) setInterval(() => { try { process.kill(hostPid, 0); } catch (_) { quit(); } }, 5000).unref();

  for (let i = 0; i < 35; i++) {
    if (await ping()) {
      console.log('[OK] Glance dashboard is ready: ' + URL);
      console.log('Tip: click "🌐 Open dashboard (embedded)" to use it; click "■ Stop" to stop the service.');
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('Service process exited early'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('Glance timed out while starting; check port ' + PORT);
});
