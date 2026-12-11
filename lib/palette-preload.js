const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('palette', {
  lang: () => ipcRenderer.invoke('wb:lang'),
  onLang: cb => { ipcRenderer.on('wb:lang', (_e, lang) => cb(lang)); },
  load: () => ipcRenderer.invoke('wb:paletteItems'),
  choose: key => ipcRenderer.invoke('wb:paletteChoose', key),
  close: () => ipcRenderer.invoke('wb:paletteClose'),
  plan: text => ipcRenderer.invoke('wb:palettePlan', text)
});
