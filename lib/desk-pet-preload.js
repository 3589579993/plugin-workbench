const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('desk', {
  lang: () => ipcRenderer.invoke('wb:lang'),
  onLang: cb => { ipcRenderer.on('wb:lang', (_e, lang) => cb(lang)); },
  state: () => ipcRenderer.invoke('desk:state'),
  open: () => ipcRenderer.invoke('desk:open'),
  menu: () => ipcRenderer.invoke('desk:menu'),
  dragStart: () => ipcRenderer.invoke('desk:dragStart'),
  dragEnd: () => ipcRenderer.invoke('desk:dragEnd'),
  walk: dir => ipcRenderer.invoke('desk:walk', dir),
  /** 拖进来的文件 → 本机路径（界面在沙箱里拿不到路径，只能在这里换） */
  pathOf: file => { try { return webUtils.getPathForFile(file) || ''; } catch { return ''; } },
  feed: paths => ipcRenderer.invoke('desk:feed', paths),
  tall: on => ipcRenderer.invoke('desk:tall', on),
  pipe: (id, file) => ipcRenderer.invoke('desk:pipe', id, file),
  openResult: p => ipcRenderer.invoke('desk:openResult', p),
  openPipes: () => ipcRenderer.invoke('desk:openPipes'),
  onEvent: cb => { ipcRenderer.on('desk:event', (_e, m) => cb(m)); }
});
