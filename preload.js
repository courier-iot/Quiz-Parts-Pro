const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('qp', {
  version: () => ipcRenderer.invoke('app:version'),
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  appInfo: () => ipcRenderer.invoke('app:info'),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  openUpdatePage: () => ipcRenderer.invoke('update:page'),
  onUpdateProgress: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('update:progress', handler);
    return () => ipcRenderer.removeListener('update:progress', handler);
  },
  saveSheet: (payload) => ipcRenderer.invoke('save:sheet', payload),
  getConfig: () => ipcRenderer.invoke('config:get'),
  setConfig: (partial) => ipcRenderer.invoke('config:set', partial),
  chooseFolder: () => ipcRenderer.invoke('folder:choose'),
  checkFolder: (p) => ipcRenderer.invoke('folder:check', p),
  openFolder: (p) => ipcRenderer.invoke('folder:open', p),
  openExternal: (url) => ipcRenderer.invoke('link:open', url),
  fetchJson: (url, headers) => ipcRenderer.invoke('http:json', { url, headers }),
  saveItems: (payload) => ipcRenderer.invoke('save:items', payload),
  onSaveProgress: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('save:progress', handler);
    return () => ipcRenderer.removeListener('save:progress', handler);
  }
});
