const path = require('node:path');
function inputDialog(parent, params, child, tr = s => s) {
  const { BrowserWindow, ipcMain } = require('electron');
  return new Promise(resolve => {
    const win = new BrowserWindow({ parent: parent || undefined, modal: !!parent, width: 480, height: 270, resizable: false, show: false,
      title: tr(String(params.title || 'Please enter')), webPreferences: { preload: path.join(__dirname, 'input-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
    let done = false;
    const close = value => {
      if (done) return;
      done = true;
      ipcMain.removeListener('wb:input-result', receive);
      child.removeListener('close', cancel);
      if (!win.isDestroyed()) win.destroy();
      resolve(value);
    };
    const cancel = () => close(null);
    const receive = (event, value) => {
      if (event.sender === win.webContents && (value === null || typeof value === 'string')) close(value);
    };
    ipcMain.on('wb:input-result', receive);
    child.once('close', cancel);
    win.once('closed', cancel);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.once('did-finish-load', () => {
      if (done) return;
      win.webContents.send('wb:input-init', { message: tr(String(params.message || '')), value: String(params.defaultValue || ''), ok: tr('OK'), cancel: tr('Cancel') });
      win.show();
    });
    win.webContents.once('did-fail-load', cancel);
    win.loadFile(path.join(__dirname, 'input.html')).catch(cancel);
  });
}
module.exports = { inputDialog };
