const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('inputDialog', {
  init: callback => ipcRenderer.once('wb:input-init', (_event, value) => callback(value)),
  submit: value => ipcRenderer.send('wb:input-result', value)
});
