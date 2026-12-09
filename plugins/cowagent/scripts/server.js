'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);

const APP_DIR = path.join(__dirname, '..', 'app');
const RUNTIME = 'python313-arm64-bfdd683d28499122';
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
  catch (e) { throw new Error('The config.json format is wrong. Check:' + e.message); }
}

/** 只判断有没有填，绝不打印 Key 本身 */
function hasKey(conf) {
  const filled = k => !!(conf[k] || process.env[k.toUpperCase()]);
  return Array.isArray(conf.custom_providers) && conf.custom_providers.some(p => p && p.api_key)
    || ['deepseek', 'qianfan', 'minimax', 'zhipu_ai', 'ark', 'moonshot', 'dashscope', 'claude', 'open_ai', 'gemini', 'cowagent', 'linkai', 'custom', 'modelscope', 'mimo'].some(n => filled(n + '_api_key'));
}

const KEY_TIP = 'The model API Key is not yet completed, but cannot be discussed for the time being: the startup post-point, \"CowAgent Console \" , can be filled in in the model settings.';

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
    console.log('Opened in browser:' + URL);
    return;
  }

  if (cmd === 'open-config') {
    await sdk.request('openPath', { path: dataDir });
    console.log('CowAgent Configuration Directory opened:' + cfg);
    return;
  }

  const conf = readConfig(cfg);

  if (cmd === 'check-env') {
    const modes = { 'read-only': 'Read-only', 'workspace-write': 'Only write your workspace.', 'full-access': 'Full access (can modify the entire computer and suggest tightening before accessing the chat channel)' };
    console.log('CowAgent Micro-Consistence Assistant . Status check');
    console.log('Apple Silicon Python 3.13：' + (sdk.findBundledPython() ? '~ Ready.' : 'Xinjiang not found'));
    console.log('Services:' + (await ping() ? '* Running ' + URL : 'Not started'));
    console.log('Model:' + (conf.model || 'Not set'));
    console.log('API Key：' + (hasKey(conf) ? '* Completed' : 'Not completed'));
    console.log('Channels:' + (conf.channel_type || 'web'));
    console.log('Permissions:' + (modes[conf.agent_permission_mode] || modes['full-access']));
    console.log('Profile:' + cfg);
    if (!hasKey(conf)) console.log('Hint:' + KEY_TIP);
    return;
  }

  if (await ping()) {
    console.log('[OK] CowAgent is running:' + URL);
    return;
  }

  const python = sdk.findBundledPython();
  if (!python) throw new Error('Need Apple Silicon macos and anrm64 Python 3.13');
  const packages = await sdk.unpackBundledPython(
    path.join(__dirname, '..', 'runtime', RUNTIME), sdk.dataFile(RUNTIME)
  );
  console.log('Starting CowAgent (config file):' + cfg + '）…');

  const child = spawn(python, ['-S', path.join(APP_DIR, 'app.py')], {
    cwd: APP_DIR,
    env: { ...process.env, COW_DATA_DIR: dataDir, WEB_PORT: String(PORT), PYTHONPATH: packages, PYTHONUNBUFFERED: '1' },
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

  for (let i = 0; i < 400; i++) {
    if (await ping()) {
      console.log('[OK] CowAgent is ready:' + URL);
      console.log(hasKey(conf) ? 'Nintendo: Click \"CowAgent Console Opens Inline\" to talk; dot \"   Stop\" closes the service.' : 'Hint:' + KEY_TIP);
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('Early exit of service process'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('CowAgent starts timeout, check port ' + PORT);
});
