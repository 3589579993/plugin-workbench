'use strict';
/**
 * 桌面桌宠：一个透明小窗，主窗口关掉了也留在桌面上。
 * 点一下打开工作台；把文件拖到它身上，它就吃进首页的存储箱；右键有菜单。
 * 位置、开关、是否总在最前都存在首页数据里（home.json 的 desk）。
 */
const path = require('node:path');
const W = 150, H = 168, MARGIN = 24;

function createDeskPet({ BrowserWindow, ipcMain, screen, Menu, get, set, view, open, palette, shortcut, feed, quit, login }) {
  let win = null, drag = null, stroll = null;
  const alive = () => win && !win.isDestroyed();
  const mine = e => alive() && e.sender === win.webContents;

  /** 记住的位置还在某块屏幕上就用它，否则放到主屏右下角 */
  function place() {
    const d = get();
    if (d.x != null && screen.getAllDisplays().some(s => { const a = s.workArea; return d.x >= a.x - W / 2 && d.y >= a.y - 10 && d.x + W / 2 <= a.x + a.width && d.y + H / 2 <= a.y + a.height; })) return { x: d.x, y: d.y };
    const a = screen.getPrimaryDisplay().workArea;
    return { x: a.x + a.width - W - MARGIN, y: a.y + a.height - H - MARGIN };
  }
  function create() {
    const at = place(), top = get().top;
    win = new BrowserWindow({
      width: W, height: H, ...at, transparent: true, backgroundColor: '#00000000', frame: false, hasShadow: false, resizable: false,
      movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, show: false, title: 'Desktop pet',
      alwaysOnTop: top, ...(process.platform === 'darwin' ? { type: 'panel' } : {}),
      webPreferences: { preload: path.join(__dirname, 'desk-pet-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
    });
    const me = win;
    me.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
    me.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    me.webContents.on('will-navigate', e => e.preventDefault());       // 文件没落在桌宠身上时，别把窗口导航到那个文件
    me.once('ready-to-show', () => { if (!me.isDestroyed()) me.showInactive(); });
    me.on('closed', () => { if (win === me) { stopWalk(); stopDrag(); win = null; } });
    me.loadFile(path.join(__dirname, '..', 'renderer', 'desk-pet.html')).catch(() => {});
  }
  function close() { stopWalk(); stopDrag(); if (alive()) win.destroy(); win = null; }
  /** 按设置开关窗口 */
  function sync() {
    const d = get();
    if (!d.walk) stopWalk();
    if (!d.on) return close();
    if (!alive()) return create();
    win.setAlwaysOnTop(d.top);
    win.webContents.send('desk:event', { type: 'state' });
  }
  /** 自己走一段：在所在屏幕的范围里左右挪，碰到边就往回走 */
  function walk(dir) {
    if (!alive() || drag || stroll) return Promise.resolve();
    const [x, y] = win.getPosition(), a = screen.getDisplayMatching(win.getBounds()).workArea;
    let to = x + dir * (60 + Math.random() * 100);
    if (to < a.x || to + W > a.x + a.width) to = x - dir * (60 + Math.random() * 60);
    to = Math.round(Math.max(a.x, Math.min(a.x + a.width - W, to)));
    const from = x, ms = Math.max(400, Math.abs(to - from) / 45 * 1000), t0 = Date.now();
    return new Promise(done => {
      stroll = { done, timer: setInterval(() => {
        const k = Math.min(1, (Date.now() - t0) / ms);
        if (!alive()) return stopWalk();
        win.setPosition(Math.round(from + (to - from) * k), y);
        if (k >= 1) { stopWalk(); set({ x: to, y }); }
      }, 16) };
    });
  }
  function stopWalk() { if (!stroll) return; clearInterval(stroll.timer); const d = stroll.done; stroll = null; d(); }
  function stopDrag() {
    if (!drag) return false;
    clearInterval(drag.timer);
    const moved = drag.moved;
    drag = null;
    if (moved && alive()) { const [x, y] = win.getPosition(); set({ x, y }); }
    return moved;
  }

  ipcMain.handle('desk:state', e => mine(e) ? view() : null);
  ipcMain.handle('desk:open', e => { if (mine(e)) open(); });
  ipcMain.handle('desk:feed', (e, paths) => mine(e) ? feed(Array.isArray(paths) ? paths.filter(p => typeof p === 'string') : []) : { added: [], skipped: [] });
  /** 拖动：按下后主进程跟着鼠标挪窗口，松开时告诉界面是拖了还是点了 */
  ipcMain.handle('desk:dragStart', e => {
    if (!mine(e)) return;
    stopDrag(); stopWalk();
    const c = screen.getCursorScreenPoint(), [x, y] = win.getPosition();
    drag = { c, x, y, moved: false, timer: setInterval(() => {
      if (!alive() || !drag) return stopDrag();
      const p = screen.getCursorScreenPoint(), dx = p.x - drag.c.x, dy = p.y - drag.c.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      win.setPosition(Math.round(drag.x + dx), Math.round(drag.y + dy));
    }, 16) };
    setTimeout(() => { if (drag && drag.c === c) stopDrag(); }, 60e3);   // 万一没收到松开
  });
  ipcMain.handle('desk:dragEnd', e => mine(e) ? stopDrag() : false);
  ipcMain.handle('desk:walk', (e, dir) => mine(e) && get().walk ? walk(dir < 0 ? -1 : 1) : null);
  ipcMain.handle('desk:menu', e => {
    if (!mine(e)) return;
    const d = get(), key = shortcut();
    Menu.buildFromTemplate([
      { label: 'Open workbench', click: open },
      { label: 'Command palette', accelerator: key || undefined, registerAccelerator: false, click: palette },
      { type: 'separator' },
      { label: 'Always on top', type: 'checkbox', checked: d.top, click: () => { set({ top: !d.top }); sync(); } },
      { label: '到处走走', type: 'checkbox', checked: d.walk, click: () => { set({ walk: !d.walk }); sync(); } },
      ...(login ? [{ label: 'Show at login', type: 'checkbox', checked: login.get(), click: () => login.set(!login.get()) }] : []),
      { label: 'Hide for now', click: () => { set({ on: false }); sync(); } },
      { type: 'separator' },
      { label: 'Quit workbench', click: quit }
    ]).popup({ window: win });
  });

  return {
    sync, close,
    /** 首页数据变了（改名、换装扮、存储箱有变化）时让桌宠重读 */
    refresh() { if (alive()) win.webContents.send('desk:event', { type: 'state' }); },
    /** 任务完成或失败时，桌面上的桌宠也有反应 */
    react(ok) { if (alive()) win.webContents.send('desk:event', { type: 'task', ok }); },
    window: () => (alive() ? win : null)
  };
}
module.exports = { createDeskPet, SIZE: { W, H } };
