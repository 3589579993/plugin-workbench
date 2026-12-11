'use strict';
/**
 * 全局命令面板：在任何软件里按快捷键弹出的搜索框，能找到所有插件的动作。
 * 面板是一个独立小窗，只负责“选”；选中后交给主界面去执行。
 * 用完就销毁，不留隐藏窗口（否则关掉主窗口时软件退不出去）。
 */
const fs = require('node:fs');
const path = require('node:path');
const { actionId, resolveAction } = require('./action-spec');
const { COPY } = require('../renderer/simple-panel');

// 依次尝试，前面的被别的软件占用就用后面的
const SHORTCUTS = ['CommandOrControl+Shift+Space', 'Alt+Shift+Space', 'CommandOrControl+Alt+K'];
const WIDTH = 640, HEIGHT = 440, MAX_RECENT = 8;

/** 面板里能选的全部条目；key 是主界面用来执行的标识 */
function paletteItems(workspaces, runningIds = [], platform = process.platform) {
  const running = new Set(runningIds);
  const out = [];
  for (const w of workspaces) {
    w.actions.forEach((a, i) => {
      if (COPY[w.id]?.[a.id]?.hidden || !resolveAction(a, platform).available) return;
      const uid = actionId(w, a, i);
      out.push({ key: 'action:' + uid, icon: a.icon || '▶', title: a.title, sub: w.name, running: running.has(uid) });
    });
    out.push({ key: 'plugin:' + w.id, icon: w.icon || '📦', title: 'Go to ' + w.name, sub: 'Plugin', words: w.description || '' });
  }
  out.push(
    { key: 'host:home', icon: '🏠', title: 'Home', sub: 'Workbench', words: 'home start 首页 主页' },
    { key: 'host:automation', icon: '⏰', title: 'Automations', sub: 'Workbench', words: 'schedule trigger timer 自动任务 定时' },
    { key: 'host:pipelines', icon: '⛓', title: 'Pipelines', sub: 'Workbench', words: 'pipeline workflow chain 流水线 工作流 串联' },
    { key: 'host:store', icon: '🛍', title: 'Plugin Store', sub: 'Workbench', words: 'install 插件商店' },
    { key: 'host:theme', icon: '🌓', title: 'Toggle light/dark theme', sub: 'Workbench', words: 'dark night appearance 深色 主题' },
    { key: 'host:folder', icon: '📁', title: 'Open workspace folder', sub: 'Workbench' }
  );
  return out;
}

/** 一句话组装的条目：key 里带着这句话，主界面拿到后打开流水线页并预填 */
const PIPE_KEY = /^pipe:[^\n]{2,300}$/;
function createPalette({ BrowserWindow, ipcMain, globalShortcut, screen, items, choose, recentFile, plan }) {
  let win = null, active = '';
  const alive = () => win && !win.isDestroyed();
  const mine = e => alive() && e.sender === win.webContents;
  const close = () => { if (alive()) win.destroy(); win = null; };

  function recent() {
    try { const a = JSON.parse(fs.readFileSync(recentFile(), 'utf8')); return Array.isArray(a) ? a.filter(k => typeof k === 'string') : []; }
    catch { return []; }
  }
  function remember(key) {
    try { fs.writeFileSync(recentFile(), JSON.stringify([key, ...recent().filter(k => k !== key)].slice(0, MAX_RECENT))); }
    catch (e) { console.warn('保存最近使用失败', e.message); }
  }

  function open() {
    if (alive()) { close(); return; }            // 再按一次收起
    const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    const created = new BrowserWindow({
      width: WIDTH, height: HEIGHT,
      x: Math.round(area.x + (area.width - WIDTH) / 2), y: Math.round(area.y + area.height * 0.18),
      ...(process.platform === 'darwin' ? { type: 'panel' } : {}),
      frame: false, resizable: false, show: false, skipTaskbar: true, alwaysOnTop: true,
      fullscreenable: false, minimizable: false, maximizable: false, title: 'Command palette',
      webPreferences: { preload: path.join(__dirname, 'palette-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
    });
    win = created;
    created.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    created.webContents.on('will-navigate', e => e.preventDefault());
    created.once('ready-to-show', () => { if (created.isDestroyed()) return; created.show(); created.focus(); });
    created.on('blur', () => { if (win === created) close(); });
    created.on('closed', () => { if (win === created) win = null; });
    created.loadFile(path.join(__dirname, '..', 'renderer', 'palette.html')).catch(() => { if (win === created) close(); });
  }

  ipcMain.handle('wb:paletteItems', e => mine(e) ? { items: items(), recent: recent() } : { items: [], recent: [] });
  ipcMain.handle('wb:paletteChoose', (e, key) => {
    if (!mine(e) || typeof key !== 'string') return;
    const sentence = PIPE_KEY.test(key);
    if (!sentence && !items().some(x => x.key === key)) return;
    if (!sentence) remember(key);
    // 先亮出主窗口再关面板：反过来的话 macOS 会把焦点交还给之前的软件
    choose(key);
    close();
  });
  ipcMain.handle('wb:paletteClose', e => { if (mine(e)) close(); });
  ipcMain.handle('wb:palettePlan', (e, text) => { if (!mine(e) || !plan) return null; try { return plan(String(text || '').slice(0, 300)); } catch { return null; } });

  return {
    open, close,
    shortcut: () => active,
    register() {
      for (const s of SHORTCUTS) {
        try { if (globalShortcut.register(s, open)) { active = s; return; } } catch { /* 试下一个 */ }
      }
      console.warn('全局快捷键都被占用，命令面板只能在工作台里打开');
    },
    dispose() { close(); if (active) globalShortcut.unregister(active); }
  };
}
module.exports = { createPalette, paletteItems };
