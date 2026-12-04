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
  onOverlayChange: (cb) => {
    const handler = (_ev, enabled) => cb(Boolean(enabled));
    ipcRenderer.on('desktop:overlayChanged', handler);
    return () => ipcRenderer.removeListener('desktop:overlayChanged', handler);
  },
});
