'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn, spawnSync } = require('node:child_process');
const sdk = require(process.env.WB_SDK_PATH);
const reminder = require('./reminder');

const PORT = 18320;
const URL = `http://127.0.0.1:${PORT}`;
const APP_DIR = path.join(__dirname, '..', 'app');
const PHP_BIN = path.join(__dirname, '..', 'bin', process.platform === 'win32' ? 'php.exe' : 'php');

// 内置 PHP 缺 intl 扩展、openssl 配置，默认时区也是 UTC，这里补齐
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const PHP_OPTS = ['-d', `auto_prepend_file="${path.join(__dirname, 'intl-polyfill.php')}"`, '-d', `date.timezone="${TZ}"`];
const PHP_ENV = { ...process.env, TZ, OPENSSL_CONF: path.join(__dirname, 'openssl.cnf') };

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

/** 把程序目录里的某个子目录换成指向数据目录的链接，重装插件也不丢数据 */
function linkToData(appSub, dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const link = path.join(APP_DIR, appSub);
  const st = fs.lstatSync(link, { throwIfNoEntry: false });
  if (st && st.isSymbolicLink()) {
    if (path.resolve(path.dirname(link), fs.readlinkSync(link)) === path.resolve(dataDir)) return;
    fs.rmSync(link);
  } else if (st) {
    for (const f of fs.readdirSync(link)) {
      const dest = path.join(dataDir, f);
      if (!fs.existsSync(dest)) fs.cpSync(path.join(link, f), dest, { recursive: true });
    }
    fs.rmSync(link, { recursive: true, force: true });
  }
  fs.mkdirSync(path.dirname(link), { recursive: true });
  fs.symlinkSync(dataDir, link, process.platform === 'win32' ? 'junction' : 'dir');
}

function prepareDataDir() {
  const dataRoot = process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data');
  linkToData('db', path.join(dataRoot, 'db'));
  linkToData(path.join('images', 'uploads', 'logos'), path.join(dataRoot, 'logos'));
  fs.mkdirSync(path.join(dataRoot, 'logos', 'avatars'), { recursive: true });
  return dataRoot;
}

/** 首次建库 + 版本升级；两个脚本都可重复执行，已有数据不受影响 */
function prepareDatabase() {
  for (const script of ['endpoints/cronjobs/createdatabase.php', 'endpoints/db/migrate.php']) {
    const r = spawnSync(PHP_BIN, [path.join(APP_DIR, script)], { cwd: path.dirname(path.join(APP_DIR, script)), encoding: 'utf8', windowsHide: true });
    if (r.error || r.status !== 0 || /Fatal error/i.test((r.stdout || '') + (r.stderr || ''))) {
      throw new Error('Failed to prepare bill database:' + ((r.error && r.error.message) || r.stderr || r.stdout || 'Unknown error').trim().slice(0, 300));
    }
  }
}

function php(script, args = []) {
  const r = spawnSync(PHP_BIN, [...PHP_OPTS, script, ...args], {
    cwd: path.dirname(script), env: PHP_ENV, encoding: 'utf8', timeout: 120e3, windowsHide: true
  });
  if (r.error || r.status !== 0) throw new Error((r.error && r.error.message) || r.stderr || r.stdout || 'PHP running failed');
  return r.stdout;
}

/** 到期提醒：工作台每小时在后台叫一次，订阅管家没启动也照样提醒 */
async function remind() {
  const dataRoot = process.env.WB_DATA_DIR;
  const db = dataRoot && path.join(dataRoot, 'db', 'wallos.db');
  if (!db || !fs.existsSync(db) || !fs.existsSync(PHP_BIN)) return;      // 还没用过
  const now = new Date();
  if (now.getHours() < 8) return;                                         // 半夜不打扰
  prepareDataDir();
  const cron = name => path.join(APP_DIR, 'endpoints', 'cronjobs', name);
  try { php(cron('updatenextpayment.php')); } catch (e) { console.error(e.message); }   // 自动续订的先滚到下一期

  const stateFile = path.join(dataRoot, 'reminded.json');
  let state = {};
  try { state = JSON.parse(fs.readFileSync(stateFile, 'utf8')) || {}; } catch (_) {}
  const save = () => fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
  const today = reminder.dayKey(now);

  const items = JSON.parse(php(path.join(__dirname, 'reminders.php'), [db]));
  const todo = reminder.pick(items, state.sent || {}, today);
  if (todo.length) {
    await sdk.request('notify', reminder.message(todo));
    state.sent = reminder.remember(state.sent || {}, todo, today);       // 弹出来了才记，失败下次再试
    save();
  }

  // 用户在 Wallos 设置里自己配了邮件等渠道的，每天 9 点后发一次
  if (now.getHours() >= 9 && state.channels !== today) {
    state.channels = today; save();
    for (const f of ['sendnotifications.php', 'sendcancellationnotifications.php']) {
      try { php(cron(f)); } catch (e) { console.error(e.message); }
    }
  }
}

sdk.main(async () => {
  const cmd = process.argv[2] || 'start';

  if (cmd === 'open-browser') {
    await sdk.request('openUrl', { url: URL });
    console.log('Opened in browser:' + URL);
    return;
  }

  if (cmd === 'remind') return remind();

  if (cmd === 'open-data') {
    const dir = prepareDataDir();
    await sdk.request('openPath', { path: dir });
    console.log('Opened data directory:' + dir);
    return;
  }

  if (await ping()) {
    console.log('[OK] Wallos service is already running:' + URL);
    console.log('Please click directly on \"The Wallos Interface Opens Inline\" for use.');
    return;
  }

  if (!fs.existsSync(PHP_BIN)) {
    throw new Error('Could not close temporary folder: %s:' + PHP_BIN);
  }
  try { fs.chmodSync(PHP_BIN, 0o755); } catch (_) {}

  const dataDir = prepareDataDir();
  prepareDatabase();
  console.log('Starting Wallos subscription bill manager (inline PHP 8.3 + SQLite)...');
  console.log('Data storage directory:' + dataDir);

  const phpArgs = [
    ...PHP_OPTS,
    '-S', `127.0.0.1:${PORT}`, '-t', APP_DIR
  ];
  const child = spawn(PHP_BIN, phpArgs, {
    cwd: APP_DIR,
    env: PHP_ENV,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });

  child.stdout.on('data', d => process.stdout.write(d));
  child.stderr.on('data', d => {
    const s = String(d);
    if (!/Accepted|Closing|\[200\]|\[302\]|\[304\]/.test(s)) process.stderr.write(s);
  });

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
  for (let i = 0; i < 30; i++) {
    if (await ping()) { ready = true; break; }
    if (exited) throw new Error('The service is out of service as soon as it starts. Please check the reasons for the error.');
    await new Promise(r => setTimeout(r, 300));
  }
  if (!ready) throw new Error('Wallos local service startup timed out. Check port ' + PORT + ' Whether or not occupied');

  console.log('[OK] Wallos service ready:' + URL);
  console.log('A subscription is sent and automatically alerts are made before due (the workbench is open).');
  console.log('Note: Click on the \"Top-in-Embedded Open Wallos Interface\" to be used on the workbench; point-card \'   Stop \'disables the service.');

  await new Promise((resolve) => child.on('exit', resolve));
});
