function attachScriptBridge({ child, dialog, shell, getWindow, publish, active }) {
  const handlers = {
    async folder(params) {
      const result = await dialog.showOpenDialog(getWindow(), {
        title: String(params.title || '选择文件夹'), properties: ['openDirectory'], defaultPath: params.defaultPath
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
    async openUrl(params) {
      const raw = String(params.url || '').trim();
      let parsed;
      try { parsed = new URL(raw); } catch { throw new Error('网址格式不正确'); }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('只允许打开 http/https 网址');
      await shell.openExternal(parsed.href);
      return true;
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
      if (!Object.hasOwn(handlers, msg.method)) throw new Error('不支持的脚本请求');
      reply.value = await handlers[msg.method](msg.params || {});
    } catch (error) { reply.error = error.message; }
    if (active() && child.connected) child.send(reply, () => {});
  });
}
module.exports = { attachScriptBridge };
