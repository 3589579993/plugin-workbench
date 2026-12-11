'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const APP_DIR = path.join(__dirname, '..', 'app');
const PORT = 9899;
const URL = `http://127.0.0.1:${PORT}`;

/** 配置放在插件数据目录，CowAgent 通过 COW_DATA_DIR 直接读写，重装插件不会丢 */
function ensureConfig() {
  const dataDir = process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const cfg = path.join(dataDir, 'config.json');
  if (!fs.existsSync(cfg)) {
    const base = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'config-template.json'), 'utf8'));
    // 上游默认 full-access：聊天消息就能让它改动整台电脑。首次安装收紧为只能写自己的工作区
    base.agent_permission_mode = 'workspace-write';
    // 单靠权限模式拦不住命令启动的子程序，再打开系统沙箱兜底
    base.agent_security = { mark_external_content: true, sandbox: true, sandbox_network: true, sandbox_hidden_paths: ['~/.ssh', '~/.aws'] };
    fs.writeFileSync(cfg, JSON.stringify(base, null, 2), { encoding: 'utf8', mode: 0o600 });
  }
  return { dataDir, cfg };
}

function readConfig(cfg) {
  try { return JSON.parse(fs.readFileSync(cfg, 'utf8')); }
  catch (e) { throw new Error('config.json is malformed, please check it: ' + e.message); }
}

/** 只判断有没有填，绝不打印 Key 本身 */
function hasKey(conf) {
  const filled = k => !!(conf[k] || process.env[k.toUpperCase()]);
  return Array.isArray(conf.custom_providers) && conf.custom_providers.some(p => p && p.api_key)
    || ['deepseek', 'qianfan', 'minimax', 'zhipu_ai', 'ark', 'moonshot', 'dashscope', 'claude', 'open_ai', 'gemini', 'cowagent', 'linkai', 'custom', 'modelscope', 'mimo'].some(n => filled(n + '_api_key'));
}

const KEY_TIP = 'No model API key yet, so chat is unavailable: after starting, click "🌐 Open CowAgent console (embedded)" and enter it in the model settings.';

function ping() {
  return new Promise((resolve) => {
    const req = http.get(URL, { timeout: 1500 }, (res) => { res.resume(); resolve(res.statusCode >= 200 && res.statusCode < 500); });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'start';
  const { dataDir, cfg } = ensureConfig();

  if (cmd === 'open-browser') {
    await sdk.request('openUrl', { url: URL });
    console.log('Opened in browser: ' + URL);
    return;
  }

  if (cmd === 'open-config') {
    await sdk.request('openPath', { path: dataDir });
    console.log('Opened CowAgent config folder: ' + cfg);
    return;
  }

  const conf = readConfig(cfg);

  if (cmd === 'check-env') {
    const modes = { 'read-only': 'Read-only', 'workspace-write': 'Can write only its own workspace', 'full-access': 'Full access (can change the whole computer; tighten it before connecting a chat channel)' };
    console.log('💬 CowAgent WeChat Assistant · Status check');
    console.log('Python 3.13 is provisioned from the plugin lockfile on first start.');
    console.log('Service: ' + (await ping() ? '✓ Running ' + URL : 'Not started'));
    console.log('Model: ' + (conf.model || 'Not set'));
    console.log('API Key：' + (hasKey(conf) ? '✓ Set' : '✗ Not set'));
    console.log('Channel: ' + (conf.channel_type || 'web'));
    console.log('Permissions: ' + (modes[conf.agent_permission_mode] || modes['full-access']));
    console.log('Config file: ' + cfg);
    if (!hasKey(conf)) console.log('Tip: ' + KEY_TIP);
    return;
  }

  if (await ping()) {
    console.log('[OK] CowAgent is already running: ' + URL);
    return;
  }

  const python = await sdk.runtime.python(path.join(__dirname, 'python.lock'), ['web']);
  console.log('Starting CowAgent (config file: ' + cfg + ')…');

  const child = spawn(python, [path.join(APP_DIR, 'app.py')], {
    cwd: APP_DIR,
    env: { ...process.env, COW_DATA_DIR: dataDir, WEB_PORT: String(PORT), PYTHONUNBUFFERED: '1' },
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

  for (let i = 0; i < 400; i++) {
    if (await ping()) {
      console.log('[OK] CowAgent is ready: ' + URL);
      console.log(hasKey(conf) ? 'Tip: click "🌐 Open CowAgent console (embedded)" to chat; click "■ Stop" to stop the service.' : 'Tip: ' + KEY_TIP);
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('Service process exited early'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('CowAgent timed out while starting; check port ' + PORT);
});
