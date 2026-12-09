'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18380;
const URL = `http://127.0.0.1:${PORT}`;
const APP_DIR = path.join(__dirname, '..', 'app');
const ENTRY = path.join(APP_DIR, 'server', 'index.js');
const VENDOR = path.join(APP_DIR, 'vendor_modules');

/** 依赖随包放在 vendor_modules（node_modules 会被 .gitignore 忽略）；ESM 不认 NODE_PATH，所以启动前补一个 node_modules 链接 */
function linkModules() {
  const link = path.join(APP_DIR, 'node_modules');
  if (fs.existsSync(link)) return;
  fs.rmSync(link, { force: true });
  fs.symlinkSync(process.platform === 'win32' ? VENDOR : 'vendor_modules', link, 'junction');
}

function lanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const n of list || []) {
      if (n.family === 'IPv4' && !n.internal) ips.push(n.address);
    }
  }
  return ips;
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
    console.log('[OK] PairDrop service is already running:' + URL);
    return;
  }
  if (!fs.existsSync(ENTRY)) throw new Error('Could not close temporary folder: %s:' + ENTRY);

  console.log('Launching PairDrop LAN file transfer service (reuse workbench inside Node)...');
  linkModules();
  const child = spawn(process.execPath, [ENTRY], {
    cwd: APP_DIR,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', NODE_PATH: VENDOR, PORT: String(PORT), DEBUG_MODE: 'false' },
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

  for (let i = 0; i < 35; i++) {
    if (await ping()) {
      console.log('[OK] PairDrop ready:' + URL);
      const ips = lanIps();
      if (ips.length) {
        console.log('The same Wi-Fi browser accesses mobile phones/other devices:' + ips.map(ip => `http://${ip}:${PORT}`).join(' or '));
      }
      console.log('Nintendo: Click the \"   \" embedded to open the air-disposal interface to start cross-transmitting files; dot \"   Stop\" off service.');
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('Early exit of service process'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('PairDrop start timeout, check port ' + PORT);
});
