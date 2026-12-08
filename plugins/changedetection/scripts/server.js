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
    throw new Error('内置 changedetection.io 依赖需要 Apple Silicon macOS');
  }
  const candidates = ['python3.13', '/opt/homebrew/bin/python3.13', '/usr/local/bin/python3.13', 'python3'];
  for (const command of candidates) {
    const check = spawnSync(command, ['-c', 'import platform,sys; sys.exit(sys.version_info[:2] != (3, 13) or platform.machine() != "arm64")'], { stdio: 'ignore' });
    if (check.status === 0) return command;
  }
  throw new Error('请安装 Apple Silicon 版 Python 3.13，并确保工作台可以找到 python3.13');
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
    console.log('首次运行正在解压 changedetection.io 依赖…');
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
    console.log('已在浏览器打开：' + URL);
    return;
  }
  if (cmd === 'open-data') {
    const d = dataDir();
    await sdk.request('openPath', { path: d });
    console.log('已打开监控数据目录：' + d);
    return;
  }
  if (await ping()) {
    console.log('[OK] changedetection.io 已在运行：' + URL);
    return;
  }
  const python = findPython();
  const packages = await ensureRuntime();

  const d = dataDir();
  console.log('正在启动 changedetection.io 网页变动监控服务…');
  console.log('数据存储目录：' + d);
  const child = spawn(python, ['-S', '-c', 'from changedetectionio import main; main()', '-d', d, '-h', '127.0.0.1', '-p', String(PORT)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    env: { ...process.env, PYTHONPATH: packages, PYTHONNOUSERSITE: '1' }
  });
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

  for (let i = 0; i < 400; i++) {
    if (await ping()) {
      console.log('[OK] changedetection.io 已就绪：' + URL);
      console.log('提示：点击「🌐 内嵌打开监控管理台」即可添加监控网址；点「■ 停止」关闭服务。');
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('服务进程提前退出'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('changedetection.io 启动超时，请检查端口 ' + PORT);
});
