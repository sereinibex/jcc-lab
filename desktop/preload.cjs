const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopAPI', {
  isDesktop: true,
  setOverlayMode: (enabled) => ipcRenderer.invoke('desktop:setOverlayMode', Boolean(enabled)),
  setAlwaysOnTop: (enabled) => ipcRenderer.invoke('desktop:setAlwaysOnTop', Boolean(enabled)),
  setOpacity: (value) => ipcRenderer.invoke('desktop:setOpacity', Number(value)),
  setCollapsed: (collapsed) => ipcRenderer.invoke('desktop:setCollapsed', Boolean(collapsed)),
  minimize: () => ipcRenderer.invoke('desktop:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('desktop:toggleMaximize'),
  close: () => ipcRenderer.invoke('desktop:close'),
  openExternal: (url) => ipcRenderer.invoke('desktop:openExternal', url),
  fetchJson: (url) => ipcRenderer.invoke('desktop:fetchJson', String(url)),
  confirmOtaReady: () => ipcRenderer.invoke('desktop:confirmOtaReady'),
  checkOtaUpdate: device => ipcRenderer.invoke('desktop:checkOtaUpdate',device),
  applyOtaUpdate: () => ipcRenderer.invoke('desktop:applyOtaUpdate'),
  onOtaReady: (cb) => {
    const handler = (_ev, payload) => cb(payload);
    ipcRenderer.on('desktop:otaReady', handler);
    return () => ipcRenderer.removeListener('desktop:otaReady', handler);
  },
  onOverlayChange: (cb) => {
    const handler = (_ev, enabled) => cb(Boolean(enabled));
    ipcRenderer.on('desktop:overlayChanged', handler);
    return () => ipcRenderer.removeListener('desktop:overlayChanged', handler);
  },
});
