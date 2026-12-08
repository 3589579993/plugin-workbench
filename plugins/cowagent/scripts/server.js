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
  catch (e) { throw new Error('config.json 格式有误，请检查：' + e.message); }
}

/** 只判断有没有填，绝不打印 Key 本身 */
function hasKey(conf) {
  const filled = k => !!(conf[k] || process.env[k.toUpperCase()]);
  return Array.isArray(conf.custom_providers) && conf.custom_providers.some(p => p && p.api_key)
    || ['deepseek', 'qianfan', 'minimax', 'zhipu_ai', 'ark', 'moonshot', 'dashscope', 'claude', 'open_ai', 'gemini', 'cowagent', 'linkai', 'custom', 'modelscope', 'mimo'].some(n => filled(n + '_api_key'));
}

const KEY_TIP = '还没有填写模型 API Key，暂时不能对话：启动后点「🌐 内嵌打开 CowAgent 控制台」，在模型设置里填写即可。';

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
    console.log('已在浏览器打开：' + URL);
    return;
  }

  if (cmd === 'open-config') {
    await sdk.request('openPath', { path: dataDir });
    console.log('已打开 CowAgent 配置目录：' + cfg);
    return;
  }

  const conf = readConfig(cfg);

  if (cmd === 'check-env') {
    const modes = { 'read-only': '只读', 'workspace-write': '仅可写自己的工作区', 'full-access': '完全访问（能改动整台电脑，接入聊天渠道前建议收紧）' };
    console.log('💬 CowAgent 微信联动助手 · 状态检查');
    console.log('Apple Silicon Python 3.13：' + (sdk.findBundledPython() ? '✓ 已就绪' : '✗ 未找到'));
    console.log('服务：' + (await ping() ? '✓ 运行中 ' + URL : '未启动'));
    console.log('模型：' + (conf.model || '未设置'));
    console.log('API Key：' + (hasKey(conf) ? '✓ 已填写' : '✗ 未填写'));
    console.log('渠道：' + (conf.channel_type || 'web'));
    console.log('权限：' + (modes[conf.agent_permission_mode] || modes['full-access']));
    console.log('配置文件：' + cfg);
    if (!hasKey(conf)) console.log('提示：' + KEY_TIP);
    return;
  }

  if (await ping()) {
    console.log('[OK] CowAgent 已在运行：' + URL);
    return;
  }

  const python = sdk.findBundledPython();
  if (!python) throw new Error('需要 Apple Silicon macOS 和 arm64 版 Python 3.13');
  const packages = await sdk.unpackBundledPython(
    path.join(__dirname, '..', 'runtime', RUNTIME), sdk.dataFile(RUNTIME)
  );
  console.log('正在启动 CowAgent（配置文件：' + cfg + '）…');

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
      console.log('[OK] CowAgent 已就绪：' + URL);
      console.log(hasKey(conf) ? '提示：点击「🌐 内嵌打开 CowAgent 控制台」即可对话；点「■ 停止」关闭服务。' : '提示：' + KEY_TIP);
      await exited;
      return;
    }
    await Promise.race([exited.then(() => { throw new Error('服务进程提前退出'); }), new Promise(r => setTimeout(r, 300))]);
  }
  throw new Error('CowAgent 启动超时，请检查端口 ' + PORT);
});
