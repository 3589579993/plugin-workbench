'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18420;
const URL = `http://127.0.0.1:${PORT}/`;
const BACKEND = path.join(__dirname, '..', 'backend');


/** 笔记、数据库、密钥、模型都放插件数据目录：后端以它为工作目录；写死在源码旁的 data、models 用链接接过来 */
function ensureData() {
  const dir = process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data');
  for (const name of ['data', 'models']) {
    const target = path.join(dir, name);
    const link = path.join(BACKEND, name);
    fs.mkdirSync(target, { recursive: true });
    const stat = fs.lstatSync(link, { throwIfNoEntry: false });
    if (stat && stat.isSymbolicLink() && fs.readlinkSync(link) === target) continue;
    if (stat && !stat.isSymbolicLink()) {       // 旧版本留在安装目录里的内容，先搬过去再换成链接
      fs.cpSync(link, target, { recursive: true, force: false, errorOnExist: false });
      fs.rmSync(link, { recursive: true });
    } else if (stat) fs.unlinkSync(link);
    fs.symlinkSync(target, link, 'junction');
  }
  // 旧版本写在安装目录里的数据库与配置
  for (const name of ['bili_note.db', 'config', 'note_results', 'static', 'uploads', 'vector_db']) {
    const old = path.join(BACKEND, name);
    if (fs.existsSync(old) && !fs.existsSync(path.join(dir, name))) fs.cpSync(old, path.join(dir, name), { recursive: true });
  }
  fs.chmodSync(dir, 0o700);                     // 里面有 API Key，只允许自己读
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
  const dir = ensureData();

  if (cmd === 'open-browser') {
    await sdk.request('openUrl', { url: URL });
    console.log('Opened in browser: ' + URL);
    return;
  }
  if (cmd === 'open-config') {
    await sdk.request('openPath', { path: dir });
    console.log('Opened BiliNote config and data folder: ' + dir);
    return;
  }
  if (await ping()) {
    console.log('[OK] BiliNote is already running: ' + URL);
    return;
  }
  const python = await sdk.runtime.python(path.join(__dirname, 'python.lock'), ['uvicorn', 'av', 'chromadb', 'faster_whisper']);

  const binDir = await sdk.runtime.toolDirectory('ffmpeg');
  console.log('Starting the BiliNote backend… (the first start loads many dependencies and can take 1–3 minutes)');
  const child = spawn(python, ['-m', 'uvicorn', 'wb_main:app', '--app-dir', BACKEND, '--host', '127.0.0.1', '--port', String(PORT)], {
    cwd: dir,
    env: {
      ...process.env,
      BACKEND_PORT: String(PORT), BACKEND_HOST: '127.0.0.1', API_BASE_URL: 'http://127.0.0.1',
      TRANSCRIBER_TYPE: 'fast-whisper', WHISPER_MODEL_SIZE: 'base',
      PYTHONPATH: __dirname, PYTHONUNBUFFERED: '1',
      FFMPEG_BIN_PATH: binDir, PATH: binDir + path.delimiter + (process.env.PATH || '')
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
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

  for (let i = 0; i < 1000; i++) {
    if (await ping()) {
      console.log('[OK] BiliNote backend is ready: ' + URL);
      console.log('Tip: click "🌐 Open BiliNote (embedded)", enter a model API key in its settings, then paste a video link to make notes; click "■ Stop" to stop.');
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('Service process exited early'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('BiliNote timed out while starting; check port ' + PORT);
});
