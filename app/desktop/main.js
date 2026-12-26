// Vỏ máy tính: mở game nằm sẵn trong app, không cần mạng. F11 bật/tắt toàn màn hình.
const { app, BrowserWindow, Menu } = require('electron'), path = require('path');
app.commandLine.appendSwitch('force_high_performance_gpu');
if (!app.requestSingleInstanceLock()) app.quit();
let win;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({ width: 1280, height: 800, minWidth: 380, minHeight: 560, backgroundColor: '#3b3a68', title: 'Cờ tướng 3D', icon: path.join(__dirname, 'icon.png'), show: false });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(__dirname, 'www', 'index.html'));
});
app.on('window-all-closed', () => app.quit());
