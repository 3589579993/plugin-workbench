'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn, spawnSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const sdk = require(process.env.WB_SDK_PATH);

const PORT = 18410;
const URL = `http://127.0.0.1:${PORT}`;
const image = 'ghcr.io/dgtlmoon/changedetection.io:0.71.1@sha256:abac7e59b7dd891e25b4f9aba264335fc382c4bfd0fea57c33b0aca336784351';

async function backend(dir) {
  if (process.env.WB_CHANGEDETECTION_CONTAINER !== '1') {
    try {
      const python = await sdk.runtime.python(path.join(__dirname, 'python.lock'), ['changedetectionio']);
      return { command: python, args: ['-c', 'from changedetectionio import main; main()', '-d', dir, '-h', '127.0.0.1', '-p', String(PORT)] };
    } catch (error) {
      if (spawnSync('docker', ['info', '--format', '{{.ServerVersion}}'], { windowsHide: true, timeout: 5000 }).status !== 0) throw error;
      console.log('Native dependencies could not be prepared. Starting the pinned Docker backend.');
    }
  }
  const name = 'workbench-changedetection-' + randomUUID();
  return {
    command: 'docker',
    args: ['run', '--rm', '--name', name, '-p', `127.0.0.1:${PORT}:5000`,
      '--mount', `type=bind,source=${dir},target=/datastore`, image],
    stop() {
      spawnSync('docker', ['stop', '--time', '3', name], { timeout: 8000, windowsHide: true, stdio: 'ignore' });
    }
  };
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
  const d = dataDir();
  const engine = await backend(d);
  console.log('正在启动 changedetection.io 网页变动监控服务…');
  console.log('数据存储目录：' + d);
  const child = spawn(engine.command, engine.args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  child.stdout.on('data', d => process.stdout.write(d));
  child.stderr.on('data', d => process.stderr.write(d));

  // 引擎自己退出（崩溃、参数错误等）要算失败，不能显示成“成功”
  const exited = new Promise((resolve, reject) => {
    child.on('error', err => reject(new Error('服务启动失败：' + err.message)));
    child.on('exit', (code, signal) => code === 0 ? resolve() : reject(new Error('服务进程异常退出（' + (signal || code) + '）')));
  });
  exited.catch(() => {});
  const quit = () => { try { engine.stop?.(); child.kill('SIGTERM'); } catch (_) {} process.exit(process.exitCode || 0); };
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
  engine.stop?.();
  child.kill();
  throw new Error('changedetection.io 启动超时，请检查端口 ' + PORT);
});
