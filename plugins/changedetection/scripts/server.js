'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { pipeline } = require('node:stream/promises');
const { spawn, spawnSync } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18410;
const URL = `http://127.0.0.1:${PORT}`;
const RUNTIME_DIR = path.join(__dirname, '..', 'runtime');
const RUNTIME_PARTS = ['aa', 'ab', 'ac', 'ad'];

function findPython() {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') {
    throw new Error('Imposition changetesection.io Dependency Needs Apple Silicon macos');
  }
  const candidates = ['python3.13', '/opt/homebrew/bin/python3.13', '/usr/local/bin/python3.13', 'python3'];
  for (const command of candidates) {
    const check = spawnSync(command, ['-c', 'import platform,sys; sys.exit(sys.version_info[:2] != (3, 13) or platform.machine() != "arm64")'], { stdio: 'ignore' });
    if (check.status === 0) return command;
  }
  throw new Error('Please install Apple Silicon version Python 3.13 and make sure that python 3.13 is found on the workbench.');
}

async function* runtimeArchive() {
  for (const part of RUNTIME_PARTS) {
    yield* fs.createReadStream(path.join(RUNTIME_DIR, 'python313-arm64.tar.gz.' + part));
  }
}

async function ensureRuntime() {
  const runtime = sdk.dataFile('runtime-0.71.1-python313-arm64');
  const packages = path.join(runtime, 'site-packages');
  if (fs.existsSync(packages)) return packages;

  const staging = await fs.promises.mkdtemp(path.join(path.dirname(runtime), '.runtime-'));
  try {
    console.log('The first run is decompressing the movement.io depends on...');
    const archive = path.join(staging, 'runtime.tar.gz');
    const extracted = path.join(staging, 'extracted');
    await fs.promises.mkdir(extracted);
    await pipeline(runtimeArchive(), fs.createWriteStream(archive));
    await sdk.run('/usr/bin/tar', ['-xzf', archive, '-C', extracted]);
    if (!fs.existsSync(packages)) await fs.promises.rename(extracted, runtime);
    return packages;
  } finally {
    await fs.promises.rm(staging, { recursive: true, force: true });
  }
}

function dataDir() {
  const dir = path.join(process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data'), 'datastore');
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
    console.log('Monitored data directory opened:' + d);
    return;
  }
  if (await ping()) {
    console.log('[OK] Changesection.io is running:' + URL);
    return;
  }
  const python = findPython();
  const packages = await ensureRuntime();

  const d = dataDir();
  console.log('Launching changesection.io web change monitoring service...');
  console.log('Data storage directory:' + d);
  const child = spawn(python, ['-S', '-c', 'from changedetectionio import main; main()', '-d', d, '-h', '127.0.0.1', '-p', String(PORT)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    env: { ...process.env, PYTHONPATH: packages, PYTHONNOUSERSITE: '1' }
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

  for (let i = 0; i < 400; i++) {
    if (await ping()) {
      console.log('[OK] Changesection.io ready:' + URL);
      console.log('Nintendo: Clicking on the   e-Base Opens Control Manager to add the monitor website; dot    Stops the service.');
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('Early exit of service process'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('Check port for start timeout. ' + PORT);
});
