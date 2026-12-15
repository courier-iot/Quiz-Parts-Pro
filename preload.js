const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('qp', {
  version: () => ipcRenderer.invoke('app:version'),
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  appInfo: () => ipcRenderer.invoke('app:info'),
  onCloseRequest: (cb) => ipcRenderer.on('app:close-request', () => cb()),
  ackClose: () => ipcRenderer.invoke('app:close-ack'),
  closeNow: () => ipcRenderer.invoke('app:close-now'),
  chooseFiles: () => ipcRenderer.invoke('files:choose'),
  importFiles: (paths) => ipcRenderer.invoke('files:import', paths),
  pathForFile: (file) => { try { return webUtils.getPathForFile(file); } catch { return ''; } },
  prepareAudio: (o) => ipcRenderer.invoke('audio:prepare', o),
  trimAudio: (o) => ipcRenderer.invoke('audio:trim', o),
  loadImage: (o) => ipcRenderer.invoke('image:load', o),
  saveImage: (o) => ipcRenderer.invoke('image:save', o),
  saveSession: (o) => ipcRenderer.invoke('session:save', o),
  listSessions: () => ipcRenderer.invoke('session:list'),
  loadSession: (id) => ipcRenderer.invoke('session:load', id),
  deleteSession: (id) => ipcRenderer.invoke('session:delete', id),
  log: (entry) => ipcRenderer.invoke('log:write', entry),
  readLog: (n) => ipcRenderer.invoke('log:read', n),
  clearLog: () => ipcRenderer.invoke('log:clear'),
  openLogFolder: () => ipcRenderer.invoke('log:open'),
  previewBug: (data) => ipcRenderer.invoke('bug:preview', data),
  openBug: (data) => ipcRenderer.invoke('bug:open', data),
  clipAvailable: () => ipcRenderer.invoke('clip:available'),
  chooseVideo: () => ipcRenderer.invoke('video:choose'),
  makeClip: (opts) => ipcRenderer.invoke('clip:make', opts),
  cancelClip: () => ipcRenderer.invoke('clip:cancel'),
  onClipProgress: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('clip:progress', handler);
    return () => ipcRenderer.removeListener('clip:progress', handler);
  },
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
