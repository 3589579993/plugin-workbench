const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');

function createSplugin(runtime) {
  let worker = null;
  let pending = null;

  function finish(result) {
    if (!pending) return;
    const { resolve, timer } = pending;
    pending = null;
    clearTimeout(timer);
    resolve(result);
  }

  function stop(error = '已停止本次请求。') {
    const child = worker;
    worker = null;
    if (child) child.kill();
    finish({ ok: false, error });
  }

  function start() {
    const python = process.platform === 'win32'
      ? path.join(runtime, '.venv', 'Scripts', 'python.exe')
      : path.join(runtime, '.venv', 'bin', 'python');
    const script = path.join(runtime, 'workbench_ai.py');
    const adapter = path.join(runtime, 'runs', 'qwen3-4b-lora');
    const assets = [
      python, script,
      path.join(runtime, 'models', 'qwen3-4b', 'config.json'),
      path.join(adapter, 'adapter_model.safetensors')
    ];
    if (!assets.every(file => fs.existsSync(file))) return false;

    const child = spawn(python, ['-u', script, 'serve', '--adapter', adapter], {
      cwd: runtime,
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      stdio: ['pipe', 'pipe', 'pipe']
    });
    worker = child;
    let stderr = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-4000); });
    const lines = createInterface({ input: child.stdout });
    lines.on('line', line => {
      if (worker !== child) return;
      try {
        const packet = JSON.parse(line);
        if (packet.type === 'reply') finish(packet.result);
      } catch (err) {
        stop('本地模型返回了无法读取的响应，请重新发送。');
      }
    });
    const failed = error => {
      if (worker !== child) return;
      console.error('[Splugin]', error || stderr);
      stop('本地模型启动或运行失败。请确认 Qwen3 权重完整、CUDA 可用后重试。');
    };
    child.stdin.on('error', failed);
    child.on('error', failed);
    child.on('close', () => failed());
    return true;
  }

  async function ask(input) {
    const text = typeof input?.text === 'string' ? input.text.trim() : '';
    if (!text || text.length > 1000) return { ok: false, error: '请输入 1 到 1000 个字符。' };
    if (pending) return { ok: false, error: '上一条消息仍在处理。' };
    const context = Array.isArray(input.context)
      ? input.context.slice(-4).filter(entry => typeof entry === 'string').map(entry => entry.slice(0, 1000))
      : [];
    if (!worker && !start()) {
      return { ok: false, error: '尚未找到 Splugin 本地运行环境或模型文件。' };
    }

    return new Promise(resolve => {
      const timer = setTimeout(() => stop('本地模型响应超时，请重试。'), 180000);
      pending = { resolve, timer };
      worker.stdin.write(JSON.stringify({ text, context }) + '\n');
    });
  }

  return { ask, stop };
}

module.exports = { createSplugin };
