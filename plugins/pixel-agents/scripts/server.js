'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { spawn } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);
const bridge = require('./bridge');

const PORT = 18340;
const URL = `http://127.0.0.1:${PORT}`;
const APP_DIR = path.join(__dirname, '..', 'app');
const CLI_JS = path.join(APP_DIR, 'dist', 'cli.js');
const VENDOR_DIR = path.join(APP_DIR, 'vendor_modules');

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

sdk.main(async () => {
  const cmd = process.argv[2] || 'start';

  if (cmd === 'open-browser') {
    await sdk.request('openUrl', { url: URL });
    console.log('已在浏览器打开：' + URL);
    return;
  }

  if (await ping()) {
    console.log('[OK] Pixel Agents 服务已在运行：' + URL);
    console.log('请直接点击「🌐 内嵌打开像素办公室」查看。');
    return;
  }

  if (!fs.existsSync(CLI_JS)) {
    throw new Error('未找到内置 Pixel Agents 服务文件：' + CLI_JS);
  }

  console.log('正在启动 Pixel Agents 像素办公室服务（复用工作台内置 Node）…');

  // 办公室软件自带 Claude Code 连接（会扫 ~/.claude）。给它一个插件专用的主目录，
  // 让它看不到、也改不到 Claude Code；小人全部由 bridge.js 按其他工具的活动来放。
  const home = path.join(process.env.WB_DATA_DIR || path.join(os.tmpdir(), 'wb-pixel-agents'), 'home');
  const conf = path.join(home, '.pixel-agents');
  fs.mkdirSync(conf, { recursive: true });
  let settings = {};
  try { settings = JSON.parse(fs.readFileSync(path.join(conf, 'config.json'), 'utf8')) || {}; } catch (_) {}
  fs.writeFileSync(path.join(conf, 'config.json'), JSON.stringify({
    ...settings,
    standalone: { alwaysShowLabels: true, soundEnabled: false, ...settings.standalone, watchAllSessions: true, hooksInfoShown: true },
    hooksConsent: { ...settings.hooksConsent, claude: 'declined' },
    hooksEnabled: { ...settings.hooksEnabled, claude: true }
  }, null, 2));

  const env = {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    ELECTRON_RUN_AS_NODE: '1',
    NODE_PATH: VENDOR_DIR
  };
  delete env.CLAUDE_CONFIG_DIR;
  const child = spawn(process.execPath, [CLI_JS, '--port', String(PORT), '--host', '127.0.0.1', '--no-terminal'], {
    cwd: APP_DIR,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });

  // 每来一个事件它都会打一行网络日志，还会打印带口令的网址和“装 Claude 钩子”的提示，都不给用户看
  require('node:readline').createInterface({ input: child.stdout }).on('line', l => {
    if (/^\{"level":[123]0|\[AssetLoader\]|\?token=|Hooks not installed|Scanning project dir|Hook: |WS client message|read-only client|\.claude/.test(l)) return;
    console.log(l);
  });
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
    if (exited) throw new Error('服务刚启动就退出了，请点“查看原因”看具体报错');
    await new Promise(r => setTimeout(r, 300));
  }
  if (!ready) throw new Error('Pixel Agents 启动超时，请检查端口 ' + PORT + ' 是否被占用');

  console.log('[OK] Pixel Agents 像素办公室已就绪：' + URL);
  console.log('提示：点击「🌐 内嵌打开像素办公室」即可在工作台内观看；点本卡片「■ 停止」关闭服务。');

  const stopBridge = bridge.start({
    home: os.homedir(), url: URL, tokenFile: path.join(conf, 'server.json'), log: m => console.log(m)
  });
  await new Promise((resolve) => child.on('exit', resolve));
  stopBridge();
});
