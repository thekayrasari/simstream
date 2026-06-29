const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  invoke: (channel, data) => ipcRenderer.invoke(channel, data),
  listen: (channel, func) => {
    const subscription = (event, data) => func(data);
    ipcRenderer.on(channel, subscription);
    return () => ipcRenderer.removeListener(channel, subscription);
  },
  openDialog: (options) => ipcRenderer.invoke('dialog:open', options),
  showMessage: (msg, options) => ipcRenderer.invoke('dialog:message', msg, options),
  storeGet: (key) => ipcRenderer.invoke('store:get', key),
  storeSet: (key, value) => ipcRenderer.invoke('store:set', key, value),
  openUrl: (url) => ipcRenderer.invoke('shell:openUrl', url)
});
