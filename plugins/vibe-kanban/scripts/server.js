'use strict';
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18370;
const URL = `http://127.0.0.1:${PORT}`;
const ARCHIVE = path.join(__dirname, '..', 'bin', 'vibe-kanban-030f5df30448de73.gz');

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
    console.log('[OK] Vibe Kanban service is already running:' + URL);
    return;
  }

  console.log('Launching Vibe Kanban More Agent Scheduler...');
  const executable = await sdk.unpackMacArm64Executable(ARCHIVE);
  const child = spawn(executable, [], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', BACKEND_PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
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

  for (let i = 0; i < 45; i++) {
    if (await ping()) {
      console.log('[OK] Vibe Kanban ready:' + URL);
      console.log('Nintendo: Click on \"Photo Embedded Opens More Agent Viewers \" to use; dot \"    Stop\" closes the service.');
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('Early exit of service process'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('Vibe Kanban start timeout, check port ' + PORT);
});
