'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18310;
const URL = `http://127.0.0.1:${PORT}`;
const APP_DIR = path.join(__dirname, '..', 'app');
const BIN = path.join(APP_DIR, process.platform === 'win32' ? 'ezbookkeeping.exe' : 'ezbookkeeping');

function ping() {
  return new Promise((resolve) => {
    const req = http.get(URL, { timeout: 1500 }, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

function prepareConfig() {
  const dataDir = process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data');
  const dbDir = path.join(dataDir, 'data');
  const storageDir = path.join(dataDir, 'storage');
  const logDir = path.join(dataDir, 'log');
  fs.mkdirSync(dbDir, { recursive: true });
  fs.mkdirSync(storageDir, { recursive: true });
  fs.mkdirSync(logDir, { recursive: true });

  const baseIni = fs.readFileSync(path.join(APP_DIR, 'conf', 'ezbookkeeping.ini'), 'utf8');
  const confPath = path.join(dataDir, 'ezbookkeeping.ini');
  const patched = baseIni
    .replace(/^http_addr\s*=.*$/m, 'http_addr = 127.0.0.1')
    .replace(/^http_port\s*=.*$/m, 'http_port = ' + PORT)
    .replace(/^domain\s*=.*$/m, 'domain = 127.0.0.1')
    .replace(/^db_path\s*=.*$/m, 'db_path = ' + path.join(dbDir, 'ezbookkeeping.db'))
    .replace(/^local_filesystem_path\s*=.*$/m, 'local_filesystem_path = ' + storageDir)
    .replace(/^log_path\s*=.*$/m, 'log_path = ' + path.join(logDir, 'ezbookkeeping.log'));
  fs.writeFileSync(confPath, patched, 'utf8');
  return { dataDir, confPath };
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'start';

  if (cmd === 'open-browser') {
    await sdk.request('openUrl', { url: URL });
    console.log('Opened in browser:' + URL);
    return;
  }

  if (cmd === 'open-data') {
    const { dataDir } = prepareConfig();
    await sdk.request('openPath', { path: dataDir });
    console.log('Open account data directory:' + dataDir);
    return;
  }

  if (await ping()) {
    console.log('[OK] ezBookkeeeping service is already running:' + URL);
    console.log('Please click directly on the   e embedded open account panel to use.');
    return;
  }

  if (!fs.existsSync(BIN)) {
    throw new Error('No built-in ezbook keeping engine found:' + BIN);
  }
  try { fs.chmodSync(BIN, 0o755); } catch (_) {}

  const { dataDir, confPath } = prepareConfig();
  console.log('Starting ezBookkeeeping billing service (internal Go engine + SQLite)...');
  console.log('Accounts data directory:' + dataDir);

  const child = spawn(BIN, ['server', 'run', '--conf-path', confPath], {
    cwd: APP_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });

  child.stdout.on('data', d => process.stdout.write(d));
  child.stderr.on('data', d => process.stderr.write(d));

  let exited = false;
  child.on('exit', () => { exited = true; });
  child.on('error', () => { exited = true; });

  const quit = () => {
    try { child.kill('SIGTERM'); } catch (_) {}
    process.exit(process.exitCode || 0);   // 启动失败也会走到这里，别把失败报成成功
  };
  process.on('SIGTERM', quit);
  process.on('SIGINT', quit);
  process.on('disconnect', quit);
  const hostPid = Number(process.env.WB_HOST_PID);
  if (hostPid) setInterval(() => { try { process.kill(hostPid, 0); } catch (_) { quit(); } }, 5000).unref();

  let ready = false;
  for (let i = 0; i < 40; i++) {
    if (await ping()) { ready = true; break; }
    if (exited) throw new Error('The service is out of service as soon as it starts. Please check the reasons for the error.');
    await new Promise(r => setTimeout(r, 300));
  }
  if (!ready) throw new Error('Check the port for the timeout for the ezBookkeeeping startup. ' + PORT + ' Whether or not occupied');

  console.log('[OK] ezBookkeeeping ready:' + URL);
  console.log('Nintendo: Clicking on the \"   e inline open account panel \" to be used on the workbench; point card \"    Stop \" closes the service.');

  await new Promise((resolve) => child.on('exit', resolve));
});
