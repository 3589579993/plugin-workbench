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

  function stop(error = 'Request cancelled.') {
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
        stop('The local model returned an unreadable response. Send the request again.');
      }
    });
    const failed = error => {
      if (worker !== child) return;
      console.error('[Splugin]', error || stderr);
      stop('The local model failed. Check that the Qwen3 model files are complete and CUDA is available, then try again.');
    };
    child.stdin.on('error', failed);
    child.on('error', failed);
    child.on('close', () => failed());
    return true;
  }

  async function ask(input) {
    const text = typeof input?.text === 'string' ? input.text.trim() : '';
    if (!text || text.length > 1000) return { ok: false, error: 'Enter 1 to 1000 characters.' };
    if (pending) return { ok: false, error: 'The previous request is still running.' };
    const context = Array.isArray(input.context)
      ? input.context.slice(-4).filter(entry => typeof entry === 'string').map(entry => entry.slice(0, 1000))
      : [];
    if (!worker && !start()) {
      return { ok: false, error: 'The local Splugin runtime or model files could not be found.' };
    }

    return new Promise(resolve => {
      const timer = setTimeout(() => stop('The local model timed out. Try again.'), 180000);
      pending = { resolve, timer };
      worker.stdin.write(JSON.stringify({ text, context }) + '\n');
    });
  }

  return { ask, stop };
}

module.exports = { createSplugin };
