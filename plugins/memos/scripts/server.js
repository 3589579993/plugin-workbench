'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18360;
const URL = `http://127.0.0.1:${PORT}`;
const ARCHIVE = path.join(__dirname, '..', 'bin', 'memos-c81212b4aabb4217.gz');

function dataDir() {
  const dir = path.join(process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data'), 'memos-data');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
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
  if (cmd === 'open-data') {
    const d = dataDir();
    await sdk.request('openPath', { path: d });
    console.log('Opened Memos data directory:' + d);
    return;
  }
  if (await ping()) {
    console.log('[OK] Memos service is already running:' + URL);
    return;
  }
  const executable = await sdk.unpackMacArm64Executable(ARCHIVE);

  const d = dataDir();
  console.log('Starting Memos Debris Note Services (inline Go engine + SQLite)...');
  console.log('Data storage directory:' + d);
  const child = spawn(executable, ['--addr', '127.0.0.1', '--port', String(PORT), '--data', d], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  child.stdout.on('data', chunk => process.stdout.write(chunk));
  child.stderr.on('data', chunk => process.stderr.write(chunk));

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

  for (let i = 0; i < 40; i++) {
    if (await ping()) {
      console.log('[OK] Memos notes ready:' + URL);
      console.log('Hint: Click on the \"Photo Embedded Opens Memos Notes \" to use; dot \"    Stop \" off service.');
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('Early exit of service process'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('Memos start timeout, check port ' + PORT);
});
