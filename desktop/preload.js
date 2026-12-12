const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('tanjirNative', {
  scrape: (onProgress) => {
    const h = (_e, m) => { try { onProgress && onProgress(m); } catch {} };
    ipcRenderer.on('tanjir:progress', h);
    return ipcRenderer.invoke('tanjir:scrape').finally(() => ipcRenderer.removeListener('tanjir:progress', h));
  }
});
