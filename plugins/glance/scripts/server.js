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
      - size: full
        widgets:
          - type: hacker-news
            limit: 15
            collapse-after: 8
          - type: rss
            title: 科技资讯
            limit: 10
            collapse-after: 5
            feeds:
              - url: https://www.ruanyifeng.com/blog/atom.xml
                title: 阮一峰的网络日志
              - url: https://sspai.com/feed
                title: 少数派
      - size: small
        widgets:
          - type: releases
            title: 开源项目更新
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
    console.log('已在浏览器打开：' + URL);
    return;
  }
  if (cmd === 'open-config') {
    const { dir, cfg } = ensureConfig();
    await sdk.request('openPath', { path: dir });
    console.log('已打开配置目录（修改 glance.yml 可自定义模块）：' + cfg);
    return;
  }
  if (await ping()) {
    console.log('[OK] Glance 服务已在运行：' + URL);
    return;
  }
  if (process.platform !== 'darwin' || process.arch !== 'arm64') {
    throw new Error('内置 Glance 引擎需要 Apple Silicon macOS');
  }
  if (!fs.existsSync(BIN)) throw new Error('未找到内置 glance 引擎：' + BIN);
  try { fs.chmodSync(BIN, 0o755); } catch (_) {}

  const { cfg } = ensureConfig();
  console.log('正在启动 Glance 个人聚合看板…');
  console.log('配置文件：' + cfg);
  const child = spawn(BIN, ['--config', cfg], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  child.stdout.on('data', d => process.stdout.write(d));
  child.stderr.on('data', d => process.stderr.write(d));

  // 引擎自己退出（崩溃、参数错误等）要算失败，不能显示成“成功”
  const exited = new Promise((resolve, reject) => {
    child.on('error', err => reject(new Error('服务启动失败：' + err.message)));
    child.on('exit', (code, signal) => code === 0 ? resolve() : reject(new Error('服务进程异常退出（' + (signal || code) + '）')));
  });
  exited.catch(() => {});
  const quit = () => { try { child.kill('SIGTERM'); } catch (_) {} process.exit(process.exitCode || 0); };
  process.on('SIGTERM', quit); process.on('SIGINT', quit); process.on('disconnect', quit);
  const hostPid = Number(process.env.WB_HOST_PID);
  if (hostPid) setInterval(() => { try { process.kill(hostPid, 0); } catch (_) { quit(); } }, 5000).unref();

  for (let i = 0; i < 35; i++) {
    if (await ping()) {
      console.log('[OK] Glance 聚合看板已就绪：' + URL);
      console.log('提示：点击「🌐 内嵌打开聚合看板」即可使用；点「■ 停止」关闭服务。');
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('服务进程提前退出'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('Glance 启动超时，请检查端口 ' + PORT);
});
