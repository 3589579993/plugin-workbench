'use strict';
const { execFile } = require('node:child_process');

/** macOS 自带的脚本通知：开发版工作台没有正式签名、系统不让它发通知时用；文字走参数，不拼进脚本 */
function scriptNotify(title, body) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'darwin') return reject(new Error('MacOS only'));
    execFile('/usr/bin/osascript', [
      '-e', 'on run argv', '-e', 'display notification (item 2 of argv) with title (item 1 of argv) sound name "Glass"', '-e', 'end run',
      '--', title, body
    ], { timeout: 10e3 }, err => err ? reject(err) : resolve());
  });
}

/** 弹右上角通知：工作台自己的通知 → macOS 脚本通知 → 实在不行弹窗口 */
function createNotifier({ Notification, dialog, getWindow, focus, attract = () => {}, script = scriptNotify }) {
  const alive = new Set();          // 通知对象被回收后点击会失效，留住引用
  return function notify({ title, body } = {}) {
    title = String(title || 'Synchronising folder').slice(0, 100);
    body = String(body || '').slice(0, 800);
    return new Promise(resolve => {
      let done = false;
      const finish = how => { if (!done) { done = true; clearTimeout(timer); resolve(how); } };
      let failed = false;
      const fallback = async () => {
        if (done || failed) return;
        failed = true;
        clearTimeout(timer);
        try { await script(title, body); return finish('script'); } catch (_) { /* 再退一步 */ }
        finish('dialog');
        attract();
        const options = { type: 'info', title, message: title, detail: body, buttons: ['Okay.'] };
        const win = getWindow();
        Promise.resolve(win ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options)).catch(() => {});
      };
      const timer = setTimeout(fallback, 5000);
      if (!Notification.isSupported()) return fallback();
      const n = new Notification({ title, body, timeoutType: 'never' });
      alive.add(n);
      n.on('show', () => finish('system'));
      n.on('failed', fallback);
      n.on('close', () => alive.delete(n));
      n.on('click', () => { alive.delete(n); focus(); });
      n.show();
    });
  };
}
module.exports = { createNotifier };
