const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('palette', {
  load: () => ipcRenderer.invoke('wb:paletteItems'),
  choose: key => ipcRenderer.invoke('wb:paletteChoose', key),
  close: () => ipcRenderer.invoke('wb:paletteClose')
});
