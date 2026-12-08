const path = require('node:path');

function attachScriptBridge({ child, dialog, shell, getWindow, publish, active, docxOutputDir, notify, only }) {
  let docxSaveDialog;
  const handlers = {
    async folder(params) {
      const result = await dialog.showOpenDialog(getWindow(), {
        title: String(params.title || '选择文件夹'), properties: ['openDirectory'], defaultPath: params.defaultPath
      });
      return result.canceled ? null : result.filePaths[0] || null;
    },
    async docxFile() {
      const result = await dialog.showOpenDialog(getWindow(), {
        title: '选择要转换的 Word 文档', properties: ['openFile'],
        filters: [{ name: 'Word 文档', extensions: ['docx'] }]
      });
      return result.canceled ? null : result.filePaths[0] || null;
    },
    docxSaveFile(params) {
      if (docxSaveDialog) return docxSaveDialog;
      const output = String(params.defaultPath || '');
      const folder = docxOutputDir?.();
      docxSaveDialog = dialog.showSaveDialog(getWindow(), {
        title: '选择 PDF 保存位置',
        defaultPath: folder ? path.join(folder, path.basename(output)) : output,
        filters: [{ name: 'PDF 文件', extensions: ['pdf'] }]
      }).then(result => result.canceled ? null : result.filePath || null);
      return docxSaveDialog;
    },
    async file(params) {
      const filters = (Array.isArray(params.filters) ? params.filters : [])
        .filter(f => f && Array.isArray(f.extensions))
        .map(f => ({ name: String(f.name || '文件'), extensions: f.extensions.map(String) }));
      const result = await dialog.showOpenDialog(getWindow(), {
        title: String(params.title || '选择文件'), message: String(params.title || '选择文件'),
        properties: ['openFile'], defaultPath: params.defaultPath, filters
      });
      return result.canceled ? null : result.filePaths[0] || null;
    },
    input(params) {
      return require('./input-dialog').inputDialog(getWindow(), params, child);
    },
    terminal(params) { return require('./desktop-tools').terminal(params.cwd); },
    editor(params) { return require('./desktop-tools').editor(params.cwd); },
    async confirm(params) {
      const result = await dialog.showMessageBox(getWindow(), {
        type: 'question', title: String(params.title || '请确认'), message: String(params.message || ''),
        buttons: ['取消', '确定'], defaultId: 0, cancelId: 0, noLink: true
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
      if (!path.isAbsolute(target)) throw new Error('需要完整的文件路径');
      await shell.trashItem(target);
      return true;
    },
    async openUrl(params) {
      const raw = String(params.url || '').trim();
      let parsed;
      try { parsed = new URL(raw); } catch { throw new Error('网址格式不正确'); }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('只允许打开 http/https 网址');
      await shell.openExternal(parsed.href);
      return true;
    },
    /** 弹系统通知 */
    notify(params) {
      if (!notify) throw new Error('工作台不支持通知');
      return notify({ title: params.title, body: params.body });
    },
    publish(params) {
      if (typeof params.name !== 'string') throw new Error('缺少工作区消息名称');
      publish(params.name, params.data);
    }
  };
  child.on('message', async msg => {
    if (!active() || msg?.type !== 'wb:request' || !Number.isInteger(msg.id)) return;
    const reply = { type: 'wb:reply', id: msg.id };
    try {
      if (!Object.hasOwn(handlers, msg.method) || (only && !only.includes(msg.method))) throw new Error('不支持的脚本请求');
      reply.value = await handlers[msg.method](msg.params || {});
    } catch (error) { reply.error = error.message; }
    if (active() && child.connected) child.send(reply, () => {});
  });
}
module.exports = { attachScriptBridge };
