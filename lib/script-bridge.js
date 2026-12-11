const path = require('node:path');

/**
 * answers：自动任务预先备好的回答（如 { file: 路径 }），各用一次，用完照常弹窗——
 * 否则脚本嫌答案不对反复追问时会死循环。confirm 永远由用户本人确认。
 * onAsk：真的要弹窗问用户时调用。
 */
const ASKS = ['folder', 'file', 'input', 'confirm'];
function attachScriptBridge({ child, dialog, shell, getWindow, publish, active, docxOutputDir, notify, only, answers, onAsk, tr = s => s }) {
  const ready = new Map(Object.entries(answers || {}).filter(([k, v]) => k !== 'confirm' && ASKS.includes(k) && v));
  let docxSaveDialog;
  const handlers = {
    async folder(params) {
      const result = await dialog.showOpenDialog(getWindow(), {
        title: tr(String(params.title || 'Select Folder')), properties: ['openDirectory'], defaultPath: params.defaultPath
      });
      return result.canceled ? null : result.filePaths[0] || null;
    },
    async docxFile() {
      const result = await dialog.showOpenDialog(getWindow(), {
        title: tr('Select Word Document to Convert'), properties: ['openFile'],
        filters: [{ name: 'Word Document', extensions: ['docx'] }]
      });
      return result.canceled ? null : result.filePaths[0] || null;
    },
    docxSaveFile(params) {
      if (docxSaveDialog) return docxSaveDialog;
      const output = String(params.defaultPath || '');
      const folder = docxOutputDir?.();
      docxSaveDialog = dialog.showSaveDialog(getWindow(), {
        title: tr('Select PDF Save Location'),
        defaultPath: folder ? path.join(folder, path.basename(output)) : output,
        filters: [{ name: 'PDF File', extensions: ['pdf'] }]
      }).then(result => result.canceled ? null : result.filePath || null);
      return docxSaveDialog;
    },
    async file(params) {
      const filters = (Array.isArray(params.filters) ? params.filters : [])
        .filter(f => f && Array.isArray(f.extensions))
        .map(f => ({ name: tr(String(f.name || 'Documentation')), extensions: f.extensions.map(String) }));
      const result = await dialog.showOpenDialog(getWindow(), {
        title: tr(String(params.title || 'Select File')), message: tr(String(params.title || 'Select File')),
        properties: ['openFile'], defaultPath: params.defaultPath, filters
      });
      return result.canceled ? null : result.filePaths[0] || null;
    },
    input(params) {
      return require('./input-dialog').inputDialog(getWindow(), params, child, tr);
    },
    terminal(params) { return require('./desktop-tools').terminal(params.cwd); },
    editor(params) { return require('./desktop-tools').editor(params.cwd); },
    async confirm(params) {
      const result = await dialog.showMessageBox(getWindow(), {
        type: 'question', title: tr(String(params.title || 'Please confirm.')), message: tr(String(params.message || '')),
        buttons: [tr('Cancel'), tr('OK')], defaultId: 0, cancelId: 0, noLink: true
      });
      return result.response === 1;
    },
    async openPath(params) {
      const reason = await shell.openPath(String(params.path || ''));
      if (reason) throw new Error(reason);
      return true;
    },
    /** 移到系统废纸篓（可恢复），不需要“控制访达”的授权 */
    async trash(params) {
      const target = String(params.path || '');
      if (!path.isAbsolute(target)) throw new Error('An absolute file path is required.');
      await shell.trashItem(target);
      return true;
    },
    async openUrl(params) {
      const raw = String(params.url || '').trim();
      let parsed;
      try { parsed = new URL(raw); } catch { throw new Error('The site format is not correct'); }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Only open http/https web sites are allowed');
      await shell.openExternal(parsed.href);
      return true;
    },
    /** 弹系统通知 */
    notify(params) {
      if (!notify) throw new Error('The workbench does not support the notification.');
      return notify({ title: params.title, body: params.body });
    },
    publish(params) {
      if (typeof params.name !== 'string') throw new Error('A workspace message must have a name.');
      publish(params.name, params.data);
    }
  };
  child.on('message', async msg => {
    if (!active() || msg?.type !== 'wb:request' || !Number.isInteger(msg.id)) return;
    const reply = { type: 'wb:reply', id: msg.id };
    try {
      if (!Object.hasOwn(handlers, msg.method) || (only && !only.includes(msg.method))) throw new Error('Unsupported Script Request');
      if (ready.has(msg.method)) {
        reply.value = ready.get(msg.method);
        ready.delete(msg.method);
      } else {
        if (onAsk && ASKS.includes(msg.method)) onAsk(msg.params || {});
        reply.value = await handlers[msg.method](msg.params || {});
      }
    } catch (error) { reply.error = error.message; }
    if (active() && child.connected) child.send(reply, () => {});
  });
}
module.exports = { attachScriptBridge };
