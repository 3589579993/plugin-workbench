/**
 * 可插件化工作台 · 主进程（软件后台）
 * ---------------------------------------------------------------
 * 职责：开窗口、读工作区包、**真正执行命令**、把输出流式回传给界面。
 * 安全：窗口（渲染进程）没有本机权限，只能通过下面这些 IPC 通道请求后台做事。
 */
const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net, Notification, powerMonitor, globalShortcut, screen, Menu, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
// Treat .asar files inside plugin application bundles as opaque files.
process.noAsar = true;
const { spawn, exec } = require('child_process');
const { randomUUID } = require('node:crypto');

app.commandLine.appendSwitch('lang', 'en-US');
const appData = app.getPath('appData');
const defaultProfile = path.join(appData, app.getName());
const previousProfile = path.join(appData, '\u53ef\u63d2\u4ef6\u5316\u5de5\u4f5c\u53f0');
if (app.getPath('userData') === defaultProfile && !fs.existsSync(defaultProfile) && fs.existsSync(previousProfile)) {
  app.setPath('userData', previousProfile);
}
const { validateAction, resolveAction, scriptPath, actionId, workspaceDataKey } = require('./lib/action-spec');
const { attachScriptBridge } = require('./lib/script-bridge');
const { copyWorkspace, installWorkspace, portablePluginIds, restoreWorkspaceBackups } = require('./lib/workspace-install');
const { createNotifier } = require('./lib/notify');
const { createBackground } = require('./lib/background');
const { refreshBundledEnglish } = require('./lib/bundled-english');
const { resolveRun } = require('./lib/resolve-run');
const { normalizeDecor, resolveDecorFile, injectHtml } = require('./lib/decor');
const { createAutomation } = require('./lib/automation');
const { createPipelines, catalog: pipeCatalog, tidy, aiNotes, productOf, typeOfFile } = require('./lib/pipeline');
const ai = require('./lib/ai');
const { canAuto } = require('./renderer/auto-actions');
const { createPalette, paletteItems } = require('./lib/palette');
const { pluginHome } = require('./renderer/home-layout');
const { createHome, audioResponse } = require('./lib/home');
const { createDeskPet } = require('./lib/desk-pet');
const { cleanLines } = require('./renderer/simple-panel');
const { createSplugin } = require('./lib/splugin');
const { createGitHub, isGitHubFollowup } = require('./lib/splugin-github');
const { isWordAdapter, updatedWordScript, supportRequest, repeatsQuestion } = require('./lib/splugin-support');
const splugin = createSplugin(app.isPackaged
  ? path.join(process.resourcesPath, 'splugin')
  : path.join(__dirname, 'ai', 'plugin-intent'));
let spluginSearch = null;
function loadPluginStore(forceReload = false) {
  if (forceReload) {
    for (const mod of ['./lib/store-catalog', './lib/plugin-store']) {
      try { delete require.cache[require.resolve(mod)]; } catch (_) {}
    }
  }
  return require('./lib/plugin-store');
}
let pluginStore = loadPluginStore(false);

// ── 自定义协议：只为「工作区目录」提供文件访问 ──────────────────
// 用途：L3（自定义界面）的沙箱 iframe 需要加载工作区自带的 HTML；
//       在沙箱里用 file:// 不可靠，因此由主进程按"白名单目录"读取文件。
// 地址形式：wsp://local/<url编码的工作区id>/<包内相对路径>
//          例：wsp://local/%E5%9F%BA%E7%A1%80%E5%B7%A5%E4%BD%9C/ui/index.html
protocol.registerSchemesAsPrivileged([
  { scheme: 'wsp', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
  // 首页音乐播放器：wbm://track/<曲目序号>，只能读用户选的音乐文件夹
  { scheme: 'wbm', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
  // 工作台装饰（背景/浮层/挂件/皮肤）：wbg://<插件id>/<网页根目录内的路径>
  { scheme: 'wbg', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
]);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.wasm': 'application/wasm', '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8'
};
function mimeOf(p) { return MIME[path.extname(p).toLowerCase()] || 'application/octet-stream'; }

// ── 状态 ────────────────────────────────────────────────────────
let win = null;
const runs = new Map();              // runId -> { child, pid, actionId, startedAt, stopped }
let installed = [];                  // 老的「导入记录」（绝对路径列表，保留用于兼容旧版本）

const STARTER_PACKAGES_DIR = path.join(__dirname, 'workspaces');
const LOCAL_PLUGINS_DIR = path.join(__dirname, 'plugins');
/** 首次启动默认固定展示在左侧工作栏的插件 ID 列表 */
const DEFAULT_SIDEBAR_PLUGIN_IDS = [
  'actual-budget',
  'changedetection',
  'czkawka',
  'dev-panel',
  'glance',
  'newsnow',
  'pixel-agents',
  'port-process',
  'snowflakes-js',
  'vibe-kanban',
  'wallos',
  'whisper-cpp',
  'yt-dlp'
];
/** 工作区文件夹：用户自己把工作区包复制进来的地方（像 Minecraft 的 mods 目录） */
const MANAGED_DIR = () => path.join(app.getPath('userData'), 'workspaces');
const storePath = () => path.join(app.getPath('userData'), 'installed.json');
const pdfPreferencePath = () => path.join(app.getPath('userData'), 'splugin-pdf-output.txt');

function pdfOutputPreference() {
  try { return fs.readFileSync(pdfPreferencePath(), 'utf8') === 'desktop' ? 'desktop' : 'source'; }
  catch (_) { return 'source'; }
}

/** 把工作区包整份复制进软件目录（跳过开发残留目录，避免复制一堆无用文件） */
function copyPackageInto(srcDir, wsId) {
  if (wsId !== path.basename(wsId) || wsId === '.' || wsId === '..' || wsId.startsWith('.workbench-') || /[\\/:]/.test(wsId)) {
    throw new Error('Invalid workspace ID');
  }
  const target = path.join(MANAGED_DIR(), wsId);
  return installWorkspace(target, staging => copyWorkspace(srcDir, staging, wsId), validateStagedPackage);
}

function validateStagedPackage(dir) {
  const result = readPackage(dir);
  if (!result.ok) throw new Error(result.error);
}

// ── 清单校验与读取 ──────────────────────────────────────────────
function validateManifest(m) {
  if (!m || typeof m !== 'object') throw new Error('manifest.json must contain an object.');
  if (!m.name || typeof m.name !== 'string') throw new Error('Missing name (workspace name)');
  const uiEntry = typeof m.ui === 'string' ? m.ui : m.ui?.entry;
  if (!Array.isArray(m.actions) || (!m.actions.length && !(typeof uiEntry === 'string' && uiEntry.trim()))) {
    throw new Error('The workspace requires at least one action or custom interface.');
  }
  m.actions.forEach((a, i) => {
    if (!a || typeof a !== 'object') throw new Error(`Action ${i + 1} must be an object.`);
    if (!a.title) throw new Error(`Action ${i + 1} is missing a title.`);
    validateAction(a, i);
  });
  if (!m.icon) m.icon = '📦';
  if (!m.permissions) m.permissions = ['exec'];
  if (!m.version) m.version = '1.0.0';
  // cwd 允许写成相对路径（相对工作区包目录），统一转成字符串
  m.actions.forEach(a => { if (a.cwd !== undefined) a.cwd = String(a.cwd); });
  // 自定义界面（L3）：允许写成字符串或对象，统一成 { entry }
  if (m.ui) {
    if (typeof m.ui === 'string') m.ui = { entry: m.ui };
    if (!m.ui || typeof m.ui.entry !== 'string' || !m.ui.entry.trim()) delete m.ui;
    else m.ui.entry = m.ui.entry.trim().replace(/^[/\\]+/, '');
  }
  return m;
}

/** 读取一个工作区包目录（要求里面有 manifest.json） */
function readPackage(dir) {
  const file = path.join(dir, 'manifest.json');
  if (!fs.existsSync(file)) return { ok: false, error: 'This folder does not contain manifest.json.' };
  try {
    const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');   // 容忍记事本存出的 BOM
    const m = validateManifest(JSON.parse(raw));
    if (!m.id) m.id = path.basename(dir);
    if (m.home) m.home = pluginHome(m.home);
    if (m.decor) { m.decor = normalizeDecor(m.decor, m.id); if (!m.decor) delete m.decor; }
    return { ok: true, manifest: m, dir: dir };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/** 扫描一个目录：里面每个子目录 = 一个工作区包（含 manifest.json） */
function scanDir(dir) {
  const out = [];
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { return out; }
  for (const name of names) {
    if (name.startsWith('.workbench-')) continue;
    const sub = path.join(dir, name);
    try { if (!fs.statSync(sub).isDirectory()) continue; } catch (e) { continue; }
    const r = readPackage(sub);
    if (r.ok) out.push({ ...r.manifest, dir: sub, builtin: false });
    else console.warn('[Could not read workspace package]', sub, r.error);
  }
  return out;
}

/** 读取用户导入记录 */
function loadStore() {
  try {
    if (fs.existsSync(storePath())) {
      const arr = JSON.parse(fs.readFileSync(storePath(), 'utf8'));
      if (Array.isArray(arr)) installed = arr.filter(p => typeof p === 'string');
    }
  } catch (e) { installed = []; }
}
function saveStore() {
  try {
    fs.mkdirSync(path.dirname(storePath()), { recursive: true });
    fs.writeFileSync(storePath(), JSON.stringify(installed, null, 2), 'utf8');
  } catch (e) { console.warn('Failed to save import record', e.message); }
}

/** 扫描工作区文件夹，并兼容旧版记录的外部工作区。 */
function allWorkspaces() {
  const out = [];
  const seen = new Set();

  for (const w of scanDir(MANAGED_DIR())) {
    if (seen.has(w.id)) continue;
    seen.add(w.id);
    out.push(w);
  }

  // 兼容旧版本的「导入记录」：目录还存在、且没被上面收进来的，也列出来
  for (const dir of installed) {
    const r = readPackage(dir);
    if (!r.ok) continue;
    if (seen.has(r.manifest.id)) continue;
    seen.add(r.manifest.id);
    out.push({ ...r.manifest, dir: dir, builtin: false });
  }
  return out;
}

/** 按点分数字比较版本号；返回 >0 表示 a 比 b 新。 */
function compareVersion(a, b) {
  const pa = String(a || '0').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0').split('.').map(n => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x - y;
  }
  return 0;
}

/** 复制到 staging 后整体替换目标目录，避免复制一半留下损坏副本。 */
function replacePackage(source, target, name, id) {
  installWorkspace(target, copy => {
    copyWorkspace(source, copy, id);
    if (path.basename(target) !== name) {
      const file = path.join(copy, 'manifest.json');
      const manifest = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
      if (!manifest.id) {
        manifest.id = id;
        fs.writeFileSync(file, JSON.stringify(manifest, null, 2), 'utf8');
      }
    }
  }, validateStagedPackage);
}

/** 把默认固定的左侧栏插件安装到用户目录；本地内置包版本升级时同步已安装副本。 */
function initializeWorkspaces() {
  const root = MANAGED_DIR();
  const marker = path.join(app.getPath('userData'), 'workspaces-initialized');
  const seededFile = path.join(app.getPath('userData'), 'workspaces-seeded.json');
  fs.mkdirSync(root, { recursive: true });

  let seeded;
  try {
    seeded = new Set(JSON.parse(fs.readFileSync(seededFile, 'utf8')));
  } catch {
    // 老版本没有这份记录：已经初始化过就把当前默认项视为已处理，
    // 避免把用户主动卸载过的工作区重新装回来。
    seeded = new Set(fs.existsSync(marker) ? DEFAULT_SIDEBAR_PLUGIN_IDS : []);
  }

  restoreWorkspaceBackups(root);
  refreshBundledEnglish(__dirname, root, scanDir(root));
  const installedById = new Map(allWorkspaces().map(w => [w.id, w]));
  for (const id of new Set([...DEFAULT_SIDEBAR_PLUGIN_IDS, ...portablePluginIds])) {
    const defaultPlugin = DEFAULT_SIDEBAR_PLUGIN_IDS.includes(id);
    const current = installedById.get(id);
    if (current) {
      if (defaultPlugin) seeded.add(id);
      else if (current.storeId !== id || path.dirname(path.resolve(current.dir)) !== path.resolve(root)) continue;
      // 本地 plugins/<id> 存在且版本号更高时才同步覆盖，平时对副本的改动不会被重置。
      const localDir = path.join(LOCAL_PLUGINS_DIR, id);
      const localPkg = readPackage(localDir);
      if (localPkg.ok && compareVersion(localPkg.manifest.version, current.version) > 0 && fs.existsSync(current.dir)) {
        try {
          replacePackage(localDir, current.dir, path.basename(current.dir), id);
        } catch (e) {
          console.warn('[Built-in workspace update failed]', id, e.message);
        }
      }
      continue;
    }
    if (!defaultPlugin || seeded.has(id)) continue;   // 用户卸载过，不再自动装回。

    const res = pluginStore.installStorePlugin({
      itemId: id,
      managedDir: root,
      localPluginsDir: LOCAL_PLUGINS_DIR,
      preserveExisting: true,
      validate: validateStagedPackage
    });
    if (res.ok) {
      installedById.set(id, res.workspace);
      seeded.add(id);
    } else {
      console.warn('[Default workspace installation failed]', id, res.error);
    }
  }
  try {
    fs.writeFileSync(seededFile, JSON.stringify([...seeded], null, 2), 'utf8');
  } catch (e) {
    console.warn('Failed to save workspace installation records', e.message);
  }
  fs.writeFileSync(marker, '');
}

// ── 执行引擎 ────────────────────────────────────────────────────
function send(msg) {
  const ended = home?.track(msg);
  if (ended) { setImmediate(send, { type: 'home-task', ...ended }); deskPet?.react(ended.ok); }
  if (win && !win.isDestroyed()) win.webContents.send('wb:event', msg);
}

/** Windows 上杀掉整棵进程树（只杀父进程常常留下子进程） */
function killTree(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return;
  if (process.platform === 'win32') {
    exec(`taskkill /pid ${pid} /T /F`, () => {});
  } else {
    try { process.kill(-pid, 'SIGKILL'); }
    catch (e) { try { process.kill(pid, 'SIGKILL'); } catch (_) {} }
  }
}

/** opts（自动任务用）：env、answers、onAsk、onOutput(text)、onExit({code,stopped}) */
function runAction(spec, opts = {}) {
  const runId = 'run-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);

  // 找这个工作区包在哪 → 它所在的目录就是命令的**默认工作目录**
  const ws = allWorkspaces().find(w => w.id === spec.workspaceId);
  const resolved = resolveRun({
    command: spec.command,
    cwd: spec.cwd,
    pkgDir: (ws && ws.dir) || '',
    exists: p => { try { return fs.existsSync(p); } catch (e) { return false; } }
  });
  if (!resolved.ok) return { ok: false, error: resolved.error };

  const cwd = resolved.cwd;

  // Windows 下强制 UTF-8，避免中文输出乱码
  const cmd = process.platform === 'win32' ? 'chcp 65001>nul & ' + spec.command : spec.command;

  const child = spawn(cmd, {
    cwd: cwd,
    shell: true,
    windowsHide: true,
    env: { ...process.env, ...opts.env }
  });

  const rec = { child, pid: child.pid, workspaceId: spec.workspaceId, actionId: spec.actionId, startedAt: Date.now(), stopped: false };
  runs.set(runId, rec);

  send({ type: 'started', runId, actionId: spec.actionId, pid: child.pid, auto: !!opts.auto,
         command: spec.command, cwd: cwd || null });

  child.stdout.on('data', d => send({ type: 'output', runId, stream: 'stdout', text: d.toString('utf8') }));
  child.stderr.on('data', d => send({ type: 'output', runId, stream: 'stderr', text: d.toString('utf8') }));

  child.on('error', err => {
    send({ type: 'output', runId, stream: 'stderr', text: 'Could not start the command: ' + err.message + '\n' });
  });

  if (opts.onOutput) for (const s of [child.stdout, child.stderr]) s.on('data', d => opts.onOutput(d.toString('utf8')));

  child.on('exit', (code, signal) => {
    const dur = ((Date.now() - rec.startedAt) / 1000).toFixed(1);
    send({
      type: 'exit', runId, actionId: spec.actionId,
      code: code, signal: signal, stopped: rec.stopped, duration: dur
    });
    runs.delete(runId);
    opts.onExit?.({ code, stopped: rec.stopped });
  });

  return { ok: true, runId, pid: child.pid };
}

const pluginDataDir = ws => path.join(app.getPath('userData'), 'plugin-data', workspaceDataKey(ws.id));
const scriptEnv = ws => ({
  ...process.env, ELECTRON_RUN_AS_NODE: '1', WB_HOST_PID: String(process.pid),
  WB_SDK_PATH: path.join(__dirname, 'lib', 'plugin-sdk.js'),
  WB_DATA_DIR: pluginDataDir(ws)
});

/* ── UI language (English / Chinese): saved here, every window follows it ── */
const I18N = require('./renderer/i18n.js').create(require('./renderer/i18n-dict.js'));
const langFile = () => path.join(app.getPath('userData'), 'ui-lang.json');
let uiLang = null;
function getLang() {
  if (uiLang) return uiLang;
  try { uiLang = JSON.parse(fs.readFileSync(langFile(), 'utf8')).lang === 'zh' ? 'zh' : 'en'; } catch { uiLang = 'en'; }
  return uiLang;
}
const tr = s => I18N.tr(s, getLang());
ipcMain.handle('wb:lang', () => getLang());
ipcMain.handle('wb:setLang', (_e, lang) => {
  uiLang = lang === 'zh' ? 'zh' : 'en';
  try { fs.writeFileSync(langFile(), JSON.stringify({ lang: uiLang })); } catch (err) { console.warn('[lang]', err.message); }
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('wb:lang', uiLang);
  return uiLang;
});

const notifyRaw = createNotifier({
  Notification, dialog,
  getWindow: () => (win && !win.isDestroyed() ? win : null),
  attract: () => { if (app.dock) app.dock.bounce('critical'); else if (win && !win.isDestroyed()) win.flashFrame(true); },
  focus: () => {
    if (!win || win.isDestroyed()) createWindow();
    if (win.isMinimized()) win.restore();
    win.show(); win.focus();
  }
});
const notify = ({ title, body } = {}) => notifyRaw({ title: tr(title || ''), body: tr(body || '') });

/** 插件后台任务（如订阅到期提醒）：工作台开着就按间隔运行，只准弹通知 */
const background = createBackground({
  list: () => allWorkspaces(),
  dataDir: pluginDataDir,
  kill: pid => killTree(pid),
  launch(ws, spec) {
    const child = spawn(process.execPath, [scriptPath(ws.dir, spec.script), ...spec.args], {
      cwd: ws.dir, detached: process.platform !== 'win32', windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env: scriptEnv(ws)
    });
    attachScriptBridge({ child, dialog, shell, getWindow: () => win, publish: () => {}, active: () => true, notify, only: ['notify'] });
    return child;
  }
});

function runScript(ws, action, uid, opts = {}) {
  if (!action.available) return { ok: false, error: action.unavailableReason };
  if ([...runs.values()].some(run => run.workspaceId === ws.id && run.actionId === uid)) {
    return { ok: false, error: 'This action is already running' };
  }
  const runId = 'run-' + randomUUID();
  const cwd = action.cwd ? path.resolve(ws.dir, action.cwd.replace(/[\\/]/g, path.sep)) : ws.dir;
  let child;
  try {
    if (!fs.statSync(cwd, { throwIfNoEntry: false })?.isDirectory()) return { ok: false, error: 'Working directory does not exist: ' + cwd };
    const entry = updatedWordScript(ws, action) || scriptPath(ws.dir, action.script);
    child = spawn(process.execPath, [entry, ...(action.args || [])], {
      cwd, detached: process.platform !== 'win32', windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      env: { ...scriptEnv(ws), ...opts.env }
    });
  } catch (error) { return { ok: false, error: error.message }; }
  const meta = { runId, workspaceId: ws.id, actionId: uid };
  const rec = { child, pid: child.pid, ...meta, startedAt: Date.now(), stopped: false };
  runs.set(runId, rec);
  attachScriptBridge({
    child, dialog, shell, notify, tr, answers: opts.answers, onAsk: opts.onAsk,
    getWindow: () => (win && !win.isDestroyed() ? win : null),
    active: () => runs.has(runId) && !rec.stopped,
    publish: (name, data) => send({ ...meta, type: 'workspace-message', name, data }),
    docxOutputDir: () => isWordAdapter(ws) && pdfOutputPreference() === 'desktop' ? app.getPath('desktop') : null
  });
  send({ ...meta, type: 'started', auto: !!opts.auto, command: action.command, pid: child.pid, cwd });
  for (const stream of ['stdout', 'stderr']) {
    child[stream].setEncoding('utf8');
    child[stream].on('data', text => { send({ ...meta, type: 'output', stream, text }); opts.onOutput?.(text); });
  }
  child.on('error', error => send({ ...meta, type: 'output', stream: 'stderr', text: 'Could not start the action: ' + error.message + '\n' }));
  child.on('close', (code, signal) => {
    runs.delete(runId);
    send({ ...meta, type: 'exit', code, signal, stopped: rec.stopped, duration: ((Date.now() - rec.startedAt) / 1000).toFixed(1) });
    opts.onExit?.({ code, stopped: rec.stopped });
  });
  return { ok: true, runId, pid: child.pid };
}

// ── 自动任务（定时与触发）────────────────────────────────────────
function findAction(workspaceId, uid) {
  const ws = allWorkspaces().find(w => w.id === workspaceId);
  const action = ws?.actions.find((a, i) => actionId(ws, a, i) === uid);
  return action ? { ws, action: resolveAction(action) } : null;
}
let automation = null;

// ── 个人首页 ────────────────────────────────────────────────────
let home = null;
const ypm = require('./lib/ypm').createYpm({ port: Number(process.env.WB_YPM_PORT) || undefined });
function setupHome() {
  let username = '';
  try { username = require('node:os').userInfo().username; } catch (_) {}
  home = createHome({
    file: path.join(app.getPath('userData'), 'home.json'), username,
    find: findAction, workspaces: () => allWorkspaces().map(w => ({ ...w, actions: w.actions.map(a => resolveAction(a)) })),
    fetch: (url, opts) => net.fetch(url, opts),
    changed: () => { send({ type: 'home-changed' }); deskPet?.refresh(); }
  });
  protocol.handle('wbm', req => audioResponse(home.musicFile(Number(new URL(req.url).pathname.slice(1))), req.headers.get('range')));
}
/** 界面能调用的首页操作 */
const homeOps = {
  state: () => home.state(),
  visit: () => home.visit(), actions: () => home.actions(), setName: v => home.setName(v), setQuick: v => home.setQuick(v), used: uid => home.used(uid), setLayout: v => home.setLayout(v),
  todoAdd: v => home.todoAdd(v), todoToggle: id => home.todoToggle(id), todoRemove: id => home.todoRemove(id),
  petFeed: () => home.petFeed(), petPat: () => home.petPat(), petName: v => home.petName(v), petDress: v => home.petDress(v),
  hotSet: v => home.hotSet(v), hotList: force => home.hotList(!!force), musicList: () => home.musicList(),
  ypmState: have => ypm.state(have), ypmControl: v => ypm.control(v), ypmQueue: () => ypm.queue(), ypmPlayAt: i => ypm.playAt(i),
  async musicPick() {
    const r = await dialog.showOpenDialog(win, { title: 'Choose a music folder', properties: ['openDirectory'] });
    return r.canceled || !r.filePaths[0] ? null : home.musicSet(r.filePaths[0]);
  },
  async open(id) { const why = await shell.openPath(home.product(id)); if (why) throw new Error(why); },
  reveal: id => shell.showItemInFolder(home.product(id)),
  next(v) { handOver(home.nextStep(v)); },
  inboxAdd: paths => home.inboxAdd(paths), inboxRemove: id => home.inboxRemove(id), inboxClean: () => home.inboxClean(),
  async inboxPick() {
    const r = await dialog.showOpenDialog(win, { title: 'Add to inbox', properties: ['openFile', 'multiSelections'] });
    return r.canceled ? null : home.inboxAdd(r.filePaths);
  },
  async inboxOpen(id) { const why = await shell.openPath(home.inboxFile(id)); if (why) throw new Error(why); },
  inboxReveal: id => shell.showItemInFolder(home.inboxFile(id)),
  inboxNext: v => handOver(home.inboxNext(v)),
  deskSet(v) { const d = home.deskSet({ on: v?.on, top: v?.top, walk: v?.walk }); deskPet.sync(); return d; }
};
/** 把一个文件交给插件动作，自动回答它“选择文件”的那一问 */
function handOver({ file, uid }) {
  const found = findAction(uid.split(':')[0], uid);
  if (!found) throw new Error('This plugin was uninstalled');
  const r = runScript(found.ws, found.action, uid, { auto: true, answers: { file } });
  if (!r.ok) throw new Error(r.error);
}
function setupAutomation() {
  const label = rule => {
    if (rule.workspaceId === PIPE_WS) { const p = pipes && pipes.list().items.find(x => x.id === rule.actionId); return p ? 'Pipeline · ' + p.name : ''; }
    const f = findAction(rule.workspaceId, rule.actionId); return f ? f.ws.name + ' · ' + f.action.title : '';
  };
  automation = createAutomation({
    file: path.join(app.getPath('userData'), 'automations.json'),
    notify, describe: label, changed: () => send({ type: 'automation-changed' }),
    launch(rule, { file }, done) {
      if (rule.workspaceId === PIPE_WS) return launchPipe(rule, file, done);
      const found = findAction(rule.workspaceId, rule.actionId);
      if (!found) return { ok: false, error: 'The plugin was uninstalled, or this action no longer exists' };
      const { ws, action } = found;
      if (action.web) return { ok: false, error: 'Actions that open a web page cannot run automatically' };
      if (!action.available) return { ok: false, error: action.unavailableReason };
      if ([...runs.values()].some(r => r.workspaceId === ws.id && r.actionId === rule.actionId)) return { ok: false, busy: true };
      let tail = '';
      const opts = {
        auto: true,
        env: file ? { WB_TRIGGER_FILE: file } : {},
        answers: { file, input: rule.input, folder: rule.trigger.type === 'folder' ? rule.trigger.dir : '' },
        onAsk: p => notify({ title: 'An automation is waiting for you: ' + label(rule), body: String(p.title || p.message || 'Go back to the workbench to respond') }),
        onOutput: text => { tail = (tail + text).slice(-2000); },
        onExit: r => done({ ...r, tail: cleanLines(tail).pop() || '' })
      };
      return action.script ? runScript(ws, action, rule.actionId, opts)
        : runAction({ workspaceId: ws.id, actionId: rule.actionId, command: action.command, cwd: action.cwd }, opts);
    }
  });
}
/** 自动任务跑一条流水线：文件夹来的新文件、或预填的链接，当作第一步的输入 */
const PIPE_WS = '@pipeline';
function launchPipe(rule, file, done) {
  if (!pipes) return { ok: false, error: 'Pipelines are not ready yet' };
  const p = pipes.list().items.find(x => x.id === rule.actionId);
  if (!p) return { ok: false, error: 'This pipeline was deleted' };
  if (p.running) return { ok: false, busy: true };
  let runId;
  try { runId = pipes.start({ id: p.id, input: file || rule.input, quiet: true }); } catch (e) { return { ok: false, error: e.message }; }
  whenPipeEnds(runId, r => {
    const bad = r.steps.find(s => s.status === 'fail'), last = r.steps.at(-1).product;
    done({ code: r.status === 'ok' ? 0 : 1, stopped: r.status === 'stopped',
      tail: r.status === 'ok' ? (last ? 'Made ' + path.basename(last) : 'All steps done') : bad ? bad.label + ': ' + bad.note : '' });
  });
  return { ok: true };
}
// ── 插件流水线 ──────────────────────────────────────────────────
let pipes = null;
const resolvedWorkspaces = () => allWorkspaces().map(w => ({ ...w, actions: w.actions.map(a => resolveAction(a)) }));
/** 跑流水线的一步：内置的“整理”直接做；插件动作照常启动，自动回答它“选文件 / 输入链接”那一问 */
let aiStore = null;
/** 用用户设置的 AI 问一次；没设置返回 null */
function askAi(opts, signal) {
  const cfg = aiStore && aiStore.config();
  return cfg ? ai.chat(cfg, { ...opts, signal, fetch: (u, o) => net.fetch(u, o) }) : null;
}
async function runPipeStep(step, value, ctx) {
  if (step.ref === 'host:tidy') return { ok: true, product: tidy(value) };
  if (step.ref === 'host:ai-notes') {
    // 没设置 AI 或调用失败都退回离线整理，流水线照样走完，并在这一步上注明原因
    if (!aiStore.config()) return { ok: true, product: tidy(value), note: 'AI is not set up; tidied offline instead' };
    const stop = new AbortController();
    ctx.onStop(() => stop.abort());
    try { return { ok: true, product: await aiNotes(value, o => askAi({ ...o, effort: 'medium' }, stop.signal)), note: 'Written by ' + aiStore.view().model }; }
    catch (e) {
      if (stop.signal.aborted) return { ok: false, stopped: true };
      return { ok: true, product: tidy(value), note: 'AI failed (' + e.message + '); tidied offline instead' };
    }
  }
  const found = findAction(step.ref.split(':')[0], step.ref);
  if (!found) return { ok: false, error: 'This plugin was uninstalled' };
  const { ws, action } = found;
  if (!action.available) return { ok: false, error: action.unavailableReason };
  return new Promise(resolve => {
    const since = Date.now();
    let out = '';
    const opts = {
      auto: true,
      answers: typeOfFile(value) ? { file: value } : value ? { input: value } : {},
      onAsk: p => notify({ title: 'A pipeline is waiting for you: ' + ctx.run.name, body: String(p.title || p.message || 'Go back to the workbench to respond') }),
      onOutput: text => { out = (out + text).slice(-400000); },
      onExit: ({ code, stopped }) => {
        const last = (cleanLines(out).pop() || '').replace(/^\s*\[(失败|错误|error|fail(ed)?)\]\s*/i, '');
        if (stopped) resolve({ ok: false, stopped: true });
        else if (code !== 0) resolve({ ok: false, error: last || 'Exited with code ' + code });
        else if (/^\s*[（(]?(已取消|cancel)/i.test(last)) resolve({ ok: false, error: 'Cancelled' });
        else resolve({ ok: true, product: step.out === 'project' ? '' : productOf(out, since, step.out) });
      }
    };
    const r = action.script ? runScript(ws, action, step.ref, opts)
      : runAction({ workspaceId: ws.id, actionId: step.ref, command: action.command, cwd: action.cwd }, opts);
    if (!r.ok) return resolve({ ok: false, error: r.error });
    ctx.onStop(() => stopRun(r.runId));
  });
}
function setupPipelines() {
  aiStore = ai.createAiStore({
    file: path.join(app.getPath('userData'), 'ai.json'),
    crypt: {
      available: () => safeStorage.isEncryptionAvailable(),
      encrypt: t => safeStorage.encryptString(t).toString('base64'),
      decrypt: b => safeStorage.decryptString(Buffer.from(b, 'base64'))
    }
  });
  pipes = createPipelines({
    file: path.join(app.getPath('userData'), 'pipelines.json'),
    steps: () => pipeCatalog(resolvedWorkspaces(), findAction),
    runStep: runPipeStep, notify,
    changed: () => send({ type: 'pipe-changed' }),
    ended: run => { const fn = pipeWaiters.get(run.id); if (fn) { pipeWaiters.delete(run.id); fn(run); } }
  });
}
/** 等某次流水线运行结束（桌宠、自动任务用） */
const pipeWaiters = new Map();
const whenPipeEnds = (runId, fn) => pipeWaiters.set(runId, fn);
const PICK = { audio: 'Audio', video: 'Video', text: 'Transcript', markdown: 'Markdown', docx: 'Word', srt: 'Subtitles', html: 'Web page', epub: 'E-book' };
const PICK_EXT = { audio: ['mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac'], video: ['mp4', 'mov', 'mkv', 'webm', 'm4v'], text: ['txt'], markdown: ['md', 'markdown'], docx: ['docx'], srt: ['srt'], html: ['html', 'htm'], epub: ['epub'] };
/** 界面能调用的流水线操作 */
const pipeOps = {
  list: () => pipes.list(), save: v => pipes.save(v), remove: id => pipes.remove(id), clearRuns: () => pipes.clearRuns(),
  start: v => pipes.start(v || {}), resume: id => pipes.resume(id), stop: id => pipes.stop(id),
  /** 先用规则拼；拼不出来（或用户点了“让 AI 来”）且设置了 AI，再问 AI */
  async plan(v) {
    const source = v?.file ? typeOfFile(v.file) : v?.source || '';
    const on = !!aiStore.config();
    const rule = pipes.plan(v?.text, source, { ai: on });
    if (!on || (rule.ok && !v?.useAi) || !String(v?.text || '').trim()) return { ...rule, aiOn: on };
    try { return { ...(await pipes.planWithAi(v.text, source, o => askAi(o))), aiOn: on }; }
    catch (e) { return rule.ok ? { ...rule, aiOn: on, note: (rule.note ? rule.note + ' ' : '') + '(AI could not help: ' + e.message + ')' } : { ok: false, why: rule.why + ' — AI could not help either: ' + e.message, aiOn: on }; }
  },
  aiView: () => aiStore.view(),
  /** 先试一次再存：能连上、模型能回话才保存 */
  async aiSave(v) {
    const cfg = aiStore.draft(v);
    const out = await ai.chat(cfg, { text: 'Reply with the single word: ready', maxTokens: 200, fetch: (u, o) => net.fetch(u, o) });
    aiStore.save(cfg);
    send({ type: 'pipe-changed' });
    return { view: aiStore.view(), answer: out.slice(0, 60) };
  },
  aiClear: () => { aiStore.clear(); send({ type: 'pipe-changed' }); return aiStore.view(); },
  async pick(types) {
    const list = (Array.isArray(types) ? types : []).filter(t => PICK_EXT[t]);
    const r = await dialog.showOpenDialog(win, { title: 'Choose a file to start with', properties: ['openFile'],
      filters: list.length ? [{ name: list.map(t => PICK[t]).join(' / '), extensions: list.flatMap(t => PICK_EXT[t]) }] : [] });
    return r.canceled ? null : r.filePaths[0] || null;
  },
  async open(p) { const why = await shell.openPath(pipes.product(p)); if (why) throw new Error(why); },
  reveal: p => shell.showItemInFolder(pipes.product(p)),
  forInbox: id => { const file = home.inboxFile(id); return { file, pipes: pipes.forFile(file) }; }
};
ipcMain.handle('wb:pipe', async (e, op, arg) => {
  try {
    if (!pipes || !Object.hasOwn(pipeOps, op)) throw new Error('Unsupported pipeline operation');
    return { ok: true, value: await pipeOps[op](arg) };
  } catch (err) { return { ok: false, error: err.message }; }
});
const attempt = fn => async (e, ...args) => {
  try { return { ok: true, value: await fn(...args) }; } catch (err) { return { ok: false, error: err.message }; }
};
ipcMain.handle('wb:home', attempt((op, arg) => {
  if (!home || !Object.hasOwn(homeOps, op)) throw new Error('Unsupported home operation');
  return homeOps[op](arg);
}));
ipcMain.handle('wb:autoList', attempt(() => automation.list()));
ipcMain.handle('wb:autoSave', attempt(rule => {
  const old = automation.list().find(r => r.id === rule?.id);
  if (rule?.workspaceId === PIPE_WS) {
    const p = pipes && pipes.list().items.find(x => x.id === rule.actionId);
    if (!p) throw new Error('Choose a pipeline');
    if (!p.ready) throw new Error(p.why || 'This pipeline cannot run yet');
    const t = rule.trigger || {};
    const files = p.input.filter(x => PICK_EXT[x]);
    if (t.type === 'folder') {
      if (!files.length) throw new Error('This pipeline does not start from a file, so it cannot watch a folder');
      // 没写文件类型就只收这条流水线能吃的，免得把别的文件也丢进去
      if (!String(t.exts || '').trim() && !(Array.isArray(t.exts) && t.exts.length)) rule = { ...rule, trigger: { ...t, exts: files.flatMap(x => PICK_EXT[x]) } };
    } else if (p.input.includes('url') && !/https?:\/\//i.test(rule.input || '')) throw new Error('This pipeline starts from a link; put the link in “Prefilled input”');
    else if (files.length) throw new Error('This pipeline starts from a file; use “New files in a folder”');
    return automation.save(rule);
  }
  // 以前设好的照样能改时间；新选的动作必须适合自动运行
  if (!old || old.actionId !== rule.actionId) {
    const hit = findAction(rule?.workspaceId, rule?.actionId);
    if (!hit || !canAuto(hit.ws, hit.action)) throw new Error('This action cannot run automatically; choose another one');
  }
  return automation.save(rule);
}));
ipcMain.handle('wb:autoToggle', attempt((id, on) => automation.setEnabled(id, on)));
ipcMain.handle('wb:autoRemove', attempt(id => automation.remove(id)));
ipcMain.handle('wb:autoRun', attempt(id => automation.runNow(id)));
ipcMain.handle('wb:autoPickFolder', attempt(async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose a folder to watch', properties: ['openDirectory'] });
  return r.canceled ? null : r.filePaths[0] || null;
}));

// ── 全局命令面板 ────────────────────────────────────────────────
let pendingCommand = null;            // 面板里选中的那一项，等主界面来取
function showMainWindow() {
  if (!win || win.isDestroyed()) createWindow();
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}
const palette = createPalette({
  BrowserWindow, ipcMain, globalShortcut, screen,
  recentFile: () => path.join(app.getPath('userData'), 'palette-recent.json'),
  items: () => [...paletteItems(allWorkspaces(), [...runs.values()].map(r => r.actionId)), ...pipeItems()],
  plan: text => pipes ? { ...pipes.plan(text, '', { ai: !!aiStore?.config() }), aiOn: !!aiStore?.config() } : null,
  choose(key) {
    pendingCommand = key;
    showMainWindow();
    send({ type: 'command' });
  }
});
/** 已存的流水线也能在命令面板里搜到，回车直接跑；内置模板加上中文关键词 */
const PIPE_WORDS = { 'tpl-lecture': '网课 课程 视频 笔记 word', 'tpl-meeting': '会议 纪要 录音 笔记', 'tpl-subs': '字幕 外语 视频', 'tpl-ship': '提交 测试 推送 代码 git' };
function pipeItems() {
  if (!pipes) return [];
  return pipes.list().items.filter(p => p.ready).map(p => ({ key: 'piperun:' + p.id, icon: p.icon || '⛓', title: p.name, sub: 'Pipeline',
    words: [p.desc, p.steps.map(s => s.label).join(' '), PIPE_WORDS[p.template] || '', 'pipeline run 流水线 运行'].join(' '), running: p.running }));
}
// ── 桌面桌宠 ──────────────────────────────────────────────────
let deskPet = null;
function openHome() {
  pendingCommand = 'host:home';
  showMainWindow();
  if (process.platform === 'darwin') app.focus({ steal: true });   // 桌宠是不抢焦点的小窗，要手动把工作台叫到前面
  send({ type: 'command' });
}
function setupDeskPet() {
  // 开机自动出现只在打包好的软件里有意义：开发时开机拉起的是光秃秃的 Electron
  const login = app.isPackaged && process.platform !== 'linux' ? {
    get: () => app.getLoginItemSettings().openAtLogin,
    set: on => app.setLoginItemSettings({ openAtLogin: on, args: ['--pet-only'] })
  } : null;
  deskPet = createDeskPet({
    BrowserWindow, ipcMain, screen, Menu, login, tr,
    get: () => home.desk(), set: v => home.deskSet(v), view: () => home.petLook(),
    open: openHome, palette: () => palette.open(), shortcut: () => palette.shortcut(),
    /** 只喂了一个文件时，顺便告诉桌宠有哪些流水线能处理它 */
    feed: paths => {
      const r = home.inboxAdd(paths);
      const file = r.added.length === 1 ? paths.find(p => path.basename(p) === r.added[0]) || '' : '';
      return { ...r, file, offer: file && pipes ? pipes.forFile(file).slice(0, 3) : [] };
    },
    pipe: {
      start(id, file) {
        const runId = pipes.start({ id, input: file });
        const run = pipes.run(runId);
        whenPipeEnds(runId, r => {
          const bad = r.steps.findIndex(s => s.status === 'fail');
          deskPet.pipeDone({ ok: r.status === 'ok', stopped: r.status === 'stopped', name: r.name, product: r.status === 'ok' ? r.steps.at(-1).product : '', step: bad + 1 });
        });
        return run.name;
      },
      async open(p) { const why = await shell.openPath(pipes.product(p)); return why || ''; },
      page() { pendingCommand = 'host:pipelines'; showMainWindow(); if (process.platform === 'darwin') app.focus({ steal: true }); send({ type: 'command' }); }
    },
    quit: () => app.quit()
  });
}
ipcMain.handle('wb:takeCommand', () => { const key = pendingCommand; pendingCommand = null; return key; });
ipcMain.handle('wb:openPalette', () => palette.open());
ipcMain.handle('wb:paletteShortcut', () => palette.shortcut());

function stopRun(runId) {
  const rec = runs.get(runId);
  if (!rec) return { ok: false, error: 'This execution is over.' };
  rec.stopped = true;
  send({ type: 'output', runId, workspaceId: rec.workspaceId, actionId: rec.actionId, stream: 'stderr', text: '(Stop requested. Closing the process…)\n' });
  killTree(rec.pid);
  return { ok: true };
}

/** 停掉某个工作区的全部进程，并等它们真正退出（否则端口、文件还被占着） */
function stopWorkspaceRuns(workspaceId, timeoutMs = 3000) {
  const waits = [];
  for (const [runId, rec] of runs) {
    if (rec.workspaceId !== workspaceId) continue;
    waits.push(new Promise(resolve => {
      const timer = setTimeout(resolve, timeoutMs);
      rec.child.once('close', () => { clearTimeout(timer); resolve(); });
    }));
    stopRun(runId);
  }
  return Promise.all(waits);
}

// ── 窗口 ────────────────────────────────────────────────────────
function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 800, minWidth: 900, minHeight: 600,
    backgroundColor: '#F9F8F6',
    frame: false,             // 无边框：标题栏与窗口按钮由界面自绘（像 VS Code）
    title: 'Plugin Workbench',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,   // 界面与后台隔离
      nodeIntegration: false,   // 界面拿不到 Node 能力
      sandbox: true,            // 界面关进沙箱（安全底线）
      webviewTag: true          // 允许内容区用 <webview> 内嵌学校/企业登录页
    }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.on('will-frame-navigate', event => {
    const source = event.frame?.url;
    const match = /^wsp:\/\/local\/(github-[a-f0-9]{16})\/source\//.exec(source || '');
    if (match && !event.url.startsWith(match[0])) event.preventDefault();
  });

  // 内嵌 webview 的安全闸门：只允许 http/https，禁止 guest 拿到 Node/预加载脚本
  win.webContents.on('will-attach-webview', (event, webPreferences, params) => {
    delete webPreferences.preload;
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    if (!/^https?:\/\//i.test(String(params.src || ''))) event.preventDefault();
  });

  // 最大化状态变化时通知界面，好把右上角的 □ / ❐ 图标换掉
  // 工作台里按 Ctrl/⌘ + K 打开命令面板（焦点在插件界面里也有效）
  win.webContents.on('before-input-event', (event, input) => {
    const mod = process.platform === 'darwin' ? input.meta && !input.control : input.control && !input.meta;
    if (input.type !== 'keyDown' || !mod || input.shift || input.alt || input.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    palette.open();
  });

  win.on('maximize', () => send({ type: 'maximized', value: true }));
  win.on('unmaximize', () => send({ type: 'maximized', value: false }));
}

// ── IPC（界面 → 后台）────────────────────────────────────────────
ipcMain.handle('wb:listWorkspaces', () => allWorkspaces().map(w => ({ ...w, actions: w.actions.map(a => resolveAction(a)) })));

/** 供界面显示/打开"工作区文件夹"（用户自行把工作区包复制进去） */
ipcMain.handle('wb:workspaceDir', () => {
  const dir = MANAGED_DIR();
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { /* 忽略 */ }
  return { ok: true, dir };
});

/** 界面创建应用门户：在"工作区文件夹"里生成一个新的页面（工作区包）
 *  只接受 http/https，文件夹名由后台生成，避免用户输入参与路径拼接。 */
ipcMain.handle('wb:createWorkspace', (e, spec) => {
  const s = spec || {};
  const name = String(s.name == null ? '' : s.name).trim();
  const rawUrl = String(s.url == null ? '' : s.url).trim();
  const icon = String(s.icon == null ? '' : s.icon).trim().slice(0, 8) || '🌐';

  if (!name) return { ok: false, error: 'Enter a page name.' };
  if (name.length > 40) return { ok: false, error: 'The page name must be 40 characters or fewer.' };
  if (/[\\/:*?"<>|\u0000-\u001f]/.test(name)) {
    return { ok: false, error: 'Page name cannot contain \\ / : * ? " < > |' };
  }

  let parsed;
  try { parsed = new URL(rawUrl); }
  catch (err) { return { ok: false, error: 'Enter a valid web address.' }; }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTP and HTTPS addresses are supported.' };
  }
  if (parsed.href.length > 2000) return { ok: false, error: 'The web address is too long.' };

  const id = 'custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  const dir = path.join(MANAGED_DIR(), id);
  const manifest = {
    id: id,
    name: name,
    icon: icon,
    description: 'App portal: ' + parsed.hostname,
    version: '1.0.0',
    permissions: ['exec'],
    actions: [
      {
        id: 'open',
        title: 'Open ' + name,
        icon: '🌐',
        command: 'start "" "' + parsed.href + '"'
      }
    ]
  };

  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
    return { ok: true, workspace: { id: id, name: name, icon: icon, dir: dir } };
  } catch (err) {
    return { ok: false, error: 'Could not create the app portal: ' + err.message };
  }
});

ipcMain.handle('wb:run', (e, spec) => {
  if (!spec) return { ok: false, error: 'This action does not specify a command.' };
  const ws = allWorkspaces().find(w => w.id === spec.workspaceId);
  const action = ws?.actions.find((a, i) => actionId(ws, a, i) === spec.actionId);
  if (action?.script) return runScript(ws, resolveAction(action), spec.actionId);
  if (!spec.command) return { ok: false, error: 'This action does not specify a command.' };
  return runAction(spec);
});

ipcMain.handle('wb:stop', (e, runId) => stopRun(runId));

/** 选一个工作区包目录（只读取、不安装）
 *  说明：界面上的「导入工作区」按钮已移除（安装改为"用户自行复制到工作区文件夹"）。
 *  下面这几个处理器保留着，供将来做"拖拽安装 / .wsp 一键导入"时直接复用。 */
ipcMain.handle('wb:pickPackage', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Select a workspace folder containing manifest.json',
    properties: ['openDirectory']
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  const dir = r.filePaths[0];
  const pkg = readPackage(dir);
  if (!pkg.ok) return { ok: false, error: pkg.error };
  return { ok: true, dir: dir, manifest: pkg.manifest };
});

/** 确认后真正安装：把工作区包**复制**进软件自己的目录（之后与原始文件夹无关） */
ipcMain.handle('wb:installPackage', (e, dir) => {
  const pkg = readPackage(dir);
  if (!pkg.ok) return { ok: false, error: pkg.error };

  const wsId = pkg.manifest.id || path.basename(dir);
  const target = path.join(MANAGED_DIR(), wsId);

  // 同名已安装 → 询问是否覆盖
  if (fs.existsSync(target)) {
    const btn = dialog.showMessageBoxSync(win, {
      type: 'warning', buttons: ['Replace', 'Cancel'], defaultId: 0, cancelId: 1,
      title: 'Workspace already installed',
      message: `Replace the installed copy of ${pkg.manifest.name}?`,
      detail: 'This replaces the files in the installed workspace folder.'
    });
    if (btn !== 0) return { ok: false, canceled: true };
  }

  try {
    const dest = copyPackageInto(dir, wsId);      // ← 复制进软件目录
    const re = readPackage(dest);
    if (!re.ok) return { ok: false, error: 'Could not read the installed workspace: ' + re.error };

    // 清掉同 id 的旧记录，再登记新目录
    installed = installed.filter(p => {
      if (path.resolve(p) === path.resolve(dest)) return false;
      const r2 = readPackage(p);
      return !(r2.ok && r2.manifest.id === re.manifest.id);
    });
    installed.push(dest);
    saveStore();
    return { ok: true, manifest: re.manifest, dir: dest, copiedTo: dest };
  } catch (err) {
    return { ok: false, error: 'Workspace operation failed: ' + err.message };
  }
});

/** 卸载：移除记录，并删掉**已复制进软件目录**的那份文件（不碰用户原始文件夹） */
ipcMain.handle('wb:uninstall', async (e, dir) => {
  const workspace = allWorkspaces().find(w => w.dir === dir);
  if (!workspace) return { ok: false, error: 'No workspace found' };

  const target = path.resolve(workspace.dir);
  const managed = path.resolve(MANAGED_DIR());
  const inWorkspaceFolder = path.dirname(target) === managed;
  const confirm = dialog.showMessageBoxSync(win, {
    type: 'warning',
    title: 'Remove Workspace',
    message: 'Remove ' + workspace.name + '?',
    detail: inWorkspaceFolder
      ? 'This operation permanently removes this workspace package from the workspace folder.'
      : 'This removes the import record. The original workspace files stay in place.',
    buttons: ['Cancel', 'Delete'],
    defaultId: 0,
    cancelId: 0,
    noLink: true
  });
  if (confirm !== 1) return { ok: false, canceled: true };

  // 先停服务再删文件，否则残留进程会一直占着端口，重装后也起不来
  await stopWorkspaceRuns(workspace.id);

  let deleted = false;
  try {
    if (inWorkspaceFolder && fs.existsSync(target)) {
      fs.rmSync(target, { recursive: true, force: true });
      deleted = true;
    }
  } catch (err) {
    return { ok: false, error: 'Workspace operation failed: ' + err.message };
  }
  installed = installed.filter(d => d !== workspace.dir);
  saveStore();
  return { ok: true, deleted: deleted };
});

/** 导出一个工作区包（在用户选的目录里写 manifest.json） */
ipcMain.handle('wb:exportPackage', async (e, id) => {
  const w = allWorkspaces().find(x => x.id === id);
  if (!w) return { ok: false, error: 'No workspace found' };
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose where to create the exported workspace folder',
    properties: ['openDirectory', 'createDirectory']
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  try {
    const target = path.join(r.filePaths[0], w.id);
    fs.mkdirSync(target, { recursive: true });
    const manifest = {
      id: w.id, name: w.name, icon: w.icon, description: w.description,
      version: w.version, permissions: w.permissions || ['exec'],
      actions: (w.actions || []).map(a => {
        const o = { title: a.title, icon: a.icon, command: a.command };
        if (a.cwd) o.cwd = a.cwd;
        if (a.mode) o.mode = a.mode;
        return o;
      })
    };
    fs.writeFileSync(path.join(target, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
    shell.openPath(target);
    return { ok: true, dir: target };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('wb:openPath', (e, p) => { shell.openPath(p); return { ok: true }; });

/** 安全在系统浏览器打开 http/https 链接（供插件商店打开 GitHub 仓库） */
ipcMain.handle('wb:openExternal', async (e, rawUrl) => {
  const raw = String(rawUrl == null ? '' : rawUrl).trim();
  let parsed;
  try { parsed = new URL(raw); }
  catch (err) { return { ok: false, error: 'Enter a valid web address.' }; }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTP and HTTPS addresses are supported.' };
  }
  try {
    await shell.openExternal(parsed.href);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

function storeItems() {
  return pluginStore.listStoreItems({
    workspaces: allWorkspaces(),
    localPluginsDir: LOCAL_PLUGINS_DIR,
    platform: process.platform
  });
}

/** 插件商店：获取精选目录与当前已安装状态 */
ipcMain.handle('wb:storeList', () => ({
  ok: true,
  platform: process.platform,
  categories: pluginStore.CATEGORIES,
  items: storeItems()
}));

function isSpluginWindow(event) {
  return win && event.sender === win.webContents && event.senderFrame === event.sender.mainFrame;
}

const gitHub = createGitHub({
  fetcher: (...args) => net.fetch(...args),
  workspaceDir: MANAGED_DIR,
  validate: readPackage,
  wordAvailable: () => process.platform === 'win32' &&
    [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).some(root =>
      ['Microsoft Office/root/Office16/WINWORD.EXE', 'Microsoft Office/Office16/WINWORD.EXE']
        .some(file => fs.existsSync(path.join(root, file))))
});

function previousSearch(input) {
  const output = input?.lastSearch;
  const strings = (value, count) => Array.isArray(value)
    ? value.filter(part => typeof part === 'string' && part.trim()).slice(0, count).map(part => part.slice(0, 110))
    : [];
  const keywords = strings(output?.keywords, 4);
  return keywords.length ? { action: 'search', keywords, must_have: strings(output.must_have, 8), question: null } : null;
}

function stopSplugin() {
  spluginSearch?.abort();
  splugin.stop();
}

function spluginSupport(text, context) {
  const wordWorkspace = allWorkspaces().find(isWordAdapter);
  const request = supportRequest(text, context, !!wordWorkspace);
  if (!request) return null;
  if (request.intent === 'install-location') {
    return {
      action: 'answer',
      message: 'Plugins are installed in your local workspace folder and appear in the sidebar. Use the workspace folder button to open their location.'
    };
  }
  if (!wordWorkspace) {
    return { action: 'answer', message: 'Install Word to PDF and choose a DOCX file. The save dialog lets you select the Desktop or another folder.' };
  }
  if (request.preference) fs.writeFileSync(pdfPreferencePath(), request.preference, 'utf8');
  const destination = pdfOutputPreference() === 'desktop' ? 'Desktop' : 'the original document folder';
  return {
    action: 'answer',
    workspaceId: wordWorkspace.id,
    message: (request.preference ? 'PDF output will default to ' : 'PDF output currently defaults to ') + destination +
      '. When a Word-to-PDF document is selected, the saving window will pop up and you can change your location or file name there.'
  };
}

ipcMain.handle('wb:spluginAsk', async (event, input) => {
  if (!isSpluginWindow(event)) return { ok: false, error: 'Open Splugin to make a request.' };
  const request = typeof input?.text === 'string' ? input.text.trim() : '';
  if (!request || request.length > 1000) return { ok: false, error: 'Please enter 1 to 1000 characters.' };
  if (spluginSearch) return { ok: false, error: 'The last message is still being processed.' };
  const currentSearch = new AbortController();
  spluginSearch = currentSearch;
  try {
    const support = spluginSupport(request, input.context);
    if (support) return { ok: true, output: support };
    const followup = isGitHubFollowup(request);
    const prior = followup ? previousSearch(input) : null;
    if (followup && !prior) {
      return { ok: true, output: { action: 'clarify', question: 'What should the plugin do? I can search GitHub for open-source options.' } };
    }
    const result = prior ? { ok: true, output: prior } : await splugin.ask(input);
    // A bundled converter is installable even if GitHub or the model is unavailable.
    const simplePdfConversion = /^(?:请|帮我|我想要?|我要|找|安装|推荐|给我|一个|把|将|可以|能|\s)*pdf\s*(?:转(?:换)?(?:成|为)?|to|2)\s*(?:word|docx)(?:文档|文件|的|插件|工具|[\s。？?!！])*$/i.test(request);
    if (!currentSearch.signal.aborted && simplePdfConversion) {
      const converter = storeItems().find(item => item.id === 'bentopdf' && item.localAvailable);
      if (converter) return {
        ok: true, localOnly: true,
        output: result.ok && result.output.action === 'search' ? result.output
          : { action: 'search', keywords: ['PDF to Word'], must_have: [], question: null },
        matches: [{ id: converter.id, name: converter.name, summary: converter.summary }]
      };
    }
    if (result.ok && result.output.action === 'clarify' && repeatsQuestion(result.output.question, input.context)) {
      return { ok: true, output: {
        action: 'answer',
        message: 'Describe the file type and the result you want, or open the installed plugin from the sidebar.'
      } };
    }
    if (!result.ok || result.output.action !== 'search') return result;
    const catalog = followup ? [] : storeItems();
    const matches = new Map();
    const named = catalog.filter(item => request.includes(item.name));
    const byKeyword = result.output.keywords.flatMap(query => pluginStore.filterStoreItems(catalog, { query }));
    for (const item of [...named, ...byKeyword]) {
      matches.set(item.id, { id: item.id, name: item.name, summary: item.summary });
    }
    let github = [], githubError = '';
    try {
      const found = await gitHub.search(result.output.keywords, currentSearch.signal);
      github = found.repositories;
      githubError = found.error;
    }
    catch (error) { githubError = error.message || 'Could not reach GitHub.'; }
    if (currentSearch.signal.aborted) return { ok: false, error: 'Search cancelled.' };
    return { ...result, matches: [...matches.values()].slice(0, 4), github, githubError, githubOnly: followup };
  } catch (error) {
    console.error('[Splugin]', error);
    return { ok: false, error: 'Could not complete the search. Try again.' };
  } finally {
    if (spluginSearch === currentSearch) spluginSearch = null;
  }
});

ipcMain.handle('wb:spluginStop', event => {
  if (isSpluginWindow(event)) stopSplugin();
});

for (const [channel, action] of [['wb:spluginGitHubInspect', gitHub.inspect], ['wb:spluginGitHubInstall', gitHub.install]]) {
  ipcMain.handle(channel, async (event, argument) => {
    if (!isSpluginWindow(event)) return { ok: false, error: 'Open Splugin to make a request.' };
    try { return { ok: true, value: await action(argument) }; }
    catch (error) { return { ok: false, error: error.message }; }
  });
}

/** 插件商店：一键安装指定插件到工作区文件夹 */
ipcMain.handle('wb:storeInstall', (e, itemId) => {
  const res = pluginStore.installStorePlugin({
    itemId,
    managedDir: MANAGED_DIR(),
    localPluginsDir: LOCAL_PLUGINS_DIR,
    validate: validateStagedPackage
  });
  if (!res.ok) return res;
  const check = readPackage(res.workspace.dir);
  if (!check.ok) {
    return { ok: false, error: 'Could not read the installed plugin: ' + check.error };
  }
  return { ...res, manifest: check.manifest };
});

/** 全面刷新：重载主进程插件商店模块并强制重新加载窗口界面 */
ipcMain.handle('wb:reloadApp', () => {
  try {
    stopSplugin();
    pluginStore = loadPluginStore(true);
    if (win && !win.isDestroyed()) {
      win.webContents.reloadIgnoringCache();
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ── 窗口控制（因为是无边框窗口，最小化/最大化/关闭由界面按钮触发）──
ipcMain.handle('wb:winMinimize', () => { if (win) win.minimize(); return { ok: true }; });

ipcMain.handle('wb:winToggleMaximize', () => {
  if (!win) return { maximized: false };
  if (win.isMaximized()) win.unmaximize(); else win.maximize();
  return { maximized: win.isMaximized() };
});

ipcMain.handle('wb:winClose', () => { if (win) win.close(); return { ok: true }; });

ipcMain.handle('wb:winIsMaximized', () => ({ maximized: win ? win.isMaximized() : false }));

// ── wsp:// 协议处理：按白名单目录（工作区目录）读取文件 ───────────
function registerWorkspaceProtocol() {
  protocol.handle('wsp', async (request) => {
    try {
      const u = new URL(request.url);
      const parts = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
      if (u.hostname !== 'local' || parts.length < 2) {
        return new Response('bad request', { status: 400 });
      }
      const wsId = parts[0];
      const rel = parts.slice(1).join('/');

      const ws = allWorkspaces().find(w => w.id === wsId);
      if (!ws || !ws.dir) return new Response('workspace not found: ' + wsId, { status: 404 });

      const baseDir = path.resolve(ws.dir);
      const target = path.resolve(baseDir, rel);
      // 防目录穿越：必须仍在工作区目录内
      if (target !== baseDir && !target.startsWith(baseDir + path.sep)) {
        return new Response('forbidden', { status: 403 });
      }
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        return new Response('not found: ' + rel, { status: 404 });
      }
      const headers = { 'content-type': mimeOf(target) };
      if (ws.ui?.isolated) {
        if (!rel.startsWith('source/')) return new Response('forbidden', { status: 403 });
        const scope = 'wsp://local/' + encodeURIComponent(wsId) + '/source/';
        headers['content-security-policy'] = "default-src 'none'; script-src " + scope +
          " 'unsafe-inline'; style-src " + scope + " 'unsafe-inline'; img-src " + scope +
          ' data: blob:; font-src ' + scope + "; base-uri 'none'; form-action 'none'";
      }
      return new Response(fs.readFileSync(target), { headers });
    } catch (e) {
      return new Response('error: ' + e.message, { status: 500 });
    }
  });
}

function registerDecorProtocol() {
  protocol.handle('wbg', async (request) => {
    try {
      const u = new URL(request.url);
      const ws = allWorkspaces().find(w => w.id === u.hostname && w.decor);
      const file = ws && resolveDecorFile(ws.dir, ws.decor, u.pathname);
      if (!file || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return new Response('not found', { status: 404 });
      const data = await fs.promises.readFile(file);
      const isEntry = u.pathname === '/' + ws.decor.entry;
      return new Response(isEntry ? injectHtml(data.toString('utf8'), ws.decor) : data, {
        headers: { 'content-type': mimeOf(file), 'access-control-allow-origin': '*', 'cache-control': 'no-cache' }
      });
    } catch (e) {
      return new Response('error: ' + e.message, { status: 500 });
    }
  });
}

// ── 生命周期 ────────────────────────────────────────────────────
app.whenReady().then(() => {
  // webview 里的 target=_blank / window.open：不弹新 Electron 窗口，交给系统浏览器
  app.on('web-contents-created', (event, contents) => {
    if (contents.getType() !== 'webview') return;
    contents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });
  });

  registerWorkspaceProtocol();
  registerDecorProtocol();
  loadStore();
  try { initializeWorkspaces(); }
  catch (err) { console.warn('Failed to initialize workspace folder', err.message); }
  setupHome();
  setupDeskPet();
  // 开机自动启动时只出桌宠，不弹主窗口
  const petOnly = process.argv.includes('--pet-only') || (process.platform === 'darwin' && !!app.getLoginItemSettings?.().wasOpenedAtLogin);
  if (!petOnly || !home.desk().on) createWindow();
  // WB_DESK_PET=0：不出桌宠（数窗口个数的测试用）
  if (process.env.WB_DESK_PET !== '0') setTimeout(() => deskPet.sync(), petOnly ? 0 : 1500).unref();
  setupAutomation();
  setupPipelines();
  palette.register();
  setTimeout(automation.start, 3000).unref();
  setInterval(automation.tick, 5000).unref();
  setTimeout(background.tick, 10e3).unref();
  setInterval(background.tick, 5 * 60e3).unref();
  powerMonitor?.on('resume', () => setTimeout(background.tick, 10e3));   // 睡眠醒来马上补查
  app.on('activate', () => { if (!win || win.isDestroyed()) createWindow(); });
});

app.on('will-quit', () => {
  palette.dispose();
  deskPet?.close();
  background.stop();
  // macOS 按 Cmd+Q 退出时不会触发 window-all-closed，这里也要停
  for (const [runId] of runs) stopRun(runId);
});

app.on('window-all-closed', () => {
  // 关窗口前，先停掉还在跑的进程，避免留下后台残留
  stopSplugin();
  for (const [runId] of runs) stopRun(runId);
  if (process.platform !== 'darwin') app.quit();
});
app.on('before-quit', stopSplugin);
