'use strict';
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18405;
const URL = `http://127.0.0.1:${PORT}/stage.html`;
const APP_DIR = path.join(__dirname, '..', 'app');

function ping() {
  return new Promise((resolve) => {
    const req = http.get(URL, { timeout: 1200 }, (res) => {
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
    console.log('Opened on system browser:' + URL);
    return;
  }
  if (await ping()) {
    console.log('[OK] Barehands service is already running:' + URL);
    return;
  }
  const py = process.platform === 'win32' ? 'python' : 'python3';
  console.log('Starting the holographic service of the Iron Man (localhost):' + PORT + '）…');
  const child = spawn(py, ['server.py'], {
    cwd: APP_DIR,
    env: { ...process.env, BAREHANDS_PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  child.stdout.on('data', d => process.stdout.write(d));
  child.stderr.on('data', d => process.stderr.write(d));
  const quit = () => { try { child.kill('SIGTERM'); } catch (_) {} process.exit(0); };
  process.on('SIGTERM', quit);
  process.on('SIGINT', quit);
  await new Promise((resolve, reject) => {
    child.on('error', err => reject(new Error('Failed to start Python, please confirm that this machine is installed Python 3:30:' + err.message)));
    child.on('exit', code => {
      if (code && code !== 0) reject(new Error('Barehands Service Unusual Exit (code=' + code + '）'));
      else resolve();
    });
  });
});
