// Tanjir desktop app (Electron). Opens the same app as the web version, and adds
// "Update prices now", which runs the scraper here (desktop apps aren't blocked from reading other sites).
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

function createWindow() {
  const win = new BrowserWindow({
    width: 1360, height: 900, minWidth: 380, minHeight: 600,
    backgroundColor: '#1c241f', titleBarStyle: 'hiddenInset', title: 'Tanjir',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false }
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'), { hash: 'plan' });
  // open shop links in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (/^https?:/.test(url)) { e.preventDefault(); shell.openExternal(url); } });
}

ipcMain.handle('tanjir:scrape', async (event) => {
  const { run } = await import(pathToFileURL(path.join(__dirname, 'scraper', 'scrape.mjs')).href);
  return run({ onProgress: m => event.sender.send('tanjir:progress', String(m)) });
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
