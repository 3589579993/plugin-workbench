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
    console.log('已在浏览器打开：' + URL);
    return;
  }
  if (cmd === 'open-data') {
    const d = dataDir();
    await sdk.request('openPath', { path: d });
    console.log('已打开 Memos 数据目录：' + d);
    return;
  }
  if (await ping()) {
    console.log('[OK] Memos 服务已在运行：' + URL);
    return;
  }
  const executable = await sdk.unpackMacArm64Executable(ARCHIVE);

  const d = dataDir();
  console.log('正在启动 Memos 碎片笔记服务（内置 Go 引擎 + SQLite）…');
  console.log('数据存储目录：' + d);
  const child = spawn(executable, ['--addr', '127.0.0.1', '--port', String(PORT), '--data', d], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  child.stdout.on('data', chunk => process.stdout.write(chunk));
  child.stderr.on('data', chunk => process.stderr.write(chunk));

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

  for (let i = 0; i < 40; i++) {
    if (await ping()) {
      console.log('[OK] Memos 笔记已就绪：' + URL);
      console.log('提示：点击「🌐 内嵌打开 Memos 笔记」即可使用；点「■ 停止」关闭服务。');
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('服务进程提前退出'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('Memos 启动超时，请检查端口 ' + PORT);
});
