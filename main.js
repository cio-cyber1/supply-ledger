const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// Veri klasoru eski uygulama adiyla kalsin (%APPDATA%\kot-takip). Paket adi
// degisince Electron'un userData yolu da degisir ve mevcut kayitlar gorunmez olur.
app.setPath('userData', path.join(app.getPath('appData'), 'kot-takip'));

const isDev = !app.isPackaged;
let win = null;

/* ---------------- Veri dosyasi yonetimi ---------------- */

function dataDir() {
  const dir = path.join(app.getPath('userData'), 'veri');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}
function dataFile() { return path.join(dataDir(), 'veri.json'); }
function backupDir() {
  const dir = path.join(dataDir(), 'yedekler');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const BOS_VERI = {
  version: 1,
  ayarlar: { firma: '', paraBirimi: '\u20BA', cekUyariGun: 30 },
  partiler: [],
  hareketler: [],
  musteriler: [],
  tahsilatlar: [],
  cekler: [],
  kasa: []
};

function veriOku() {
  const f = dataFile();
  try {
    if (!fs.existsSync(f)) {
      fs.writeFileSync(f, JSON.stringify(BOS_VERI, null, 2), 'utf8');
      return BOS_VERI;
    }
    const raw = fs.readFileSync(f, 'utf8');
    if (!raw.trim()) return BOS_VERI;
    const obj = JSON.parse(raw);
    return Object.assign({}, BOS_VERI, obj);
  } catch (e) {
    // Bozuk dosya -> yedege al, son saglam yedegi dene
    try {
      const bozuk = path.join(backupDir(), 'BOZUK-' + Date.now() + '.json');
      if (fs.existsSync(f)) fs.copyFileSync(f, bozuk);
      const yedekler = fs.readdirSync(backupDir()).filter(x => x.startsWith('yedek-')).sort();
      if (yedekler.length) {
        const son = path.join(backupDir(), yedekler[yedekler.length - 1]);
        return Object.assign({}, BOS_VERI, JSON.parse(fs.readFileSync(son, 'utf8')));
      }
    } catch (_) {}
    return BOS_VERI;
  }
}

let yedekSayaci = 0;
function veriYaz(veri) {
  const f = dataFile();
  const tmp = f + '.tmp';
  const metin = JSON.stringify(veri, null, 2);
  fs.writeFileSync(tmp, metin, 'utf8');
  fs.renameSync(tmp, f);

  // Her 10 kayitta bir gunluk yedek
  yedekSayaci++;
  if (yedekSayaci % 10 === 1) {
    try {
      const g = new Date();
      const ad = 'yedek-' + g.getFullYear() + String(g.getMonth() + 1).padStart(2, '0') +
        String(g.getDate()).padStart(2, '0') + '.json';
      fs.writeFileSync(path.join(backupDir(), ad), metin, 'utf8');
      const hepsi = fs.readdirSync(backupDir()).filter(x => x.startsWith('yedek-')).sort();
      while (hepsi.length > 30) { fs.unlinkSync(path.join(backupDir(), hepsi.shift())); }
    } catch (_) {}
  }
  return true;
}

/* ---------------- Pencere ---------------- */

function pencereOlustur() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1080,
    minHeight: 640,
    show: false,
    backgroundColor: '#f4f6fa',
    title: 'Supply Ledger',
    icon: path.join(__dirname, 'src', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  if (isDev) {
    win.webContents.on('before-input-event', (e, input) => {
      if (input.key === 'F12') win.webContents.toggleDevTools();
    });
  }
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

app.whenReady().then(() => {
  pencereOlustur();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) pencereOlustur(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

/* ---------------- IPC ---------------- */

ipcMain.handle('veri:oku', () => veriOku());
ipcMain.handle('veri:yaz', (e, veri) => veriYaz(veri));
ipcMain.handle('veri:klasor', () => { shell.openPath(dataDir()); return dataDir(); });
ipcMain.handle('veri:yol', () => dataFile());

ipcMain.handle('veri:disaAktar', async (e, veri) => {
  const g = new Date();
  const varsayilan = 'kot-takip-yedek-' + g.getFullYear() + '-' +
    String(g.getMonth() + 1).padStart(2, '0') + '-' + String(g.getDate()).padStart(2, '0') + '.json';
  const r = await dialog.showSaveDialog(win, {
    title: 'Yedegi Kaydet',
    defaultPath: path.join(app.getPath('documents'), varsayilan),
    filters: [{ name: 'JSON Yedek', extensions: ['json'] }]
  });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, JSON.stringify(veri, null, 2), 'utf8');
  return { ok: true, yol: r.filePath };
});

ipcMain.handle('veri:iceAktar', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Yedek Dosyasi Sec',
    properties: ['openFile'],
    filters: [{ name: 'JSON Yedek', extensions: ['json'] }]
  });
  if (r.canceled || !r.filePaths.length) return { ok: false };
  try {
    const obj = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.partiler)) {
      return { ok: false, hata: 'Dosya gecerli bir yedek degil.' };
    }
    return { ok: true, veri: Object.assign({}, BOS_VERI, obj) };
  } catch (err) {
    return { ok: false, hata: 'Dosya okunamadi: ' + err.message };
  }
});

ipcMain.handle('dosya:csvKaydet', async (e, { ad, icerik }) => {
  const r = await dialog.showSaveDialog(win, {
    title: 'Excel (CSV) olarak kaydet',
    defaultPath: path.join(app.getPath('documents'), ad),
    filters: [{ name: 'CSV', extensions: ['csv'] }]
  });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, '\uFEFF' + icerik, 'utf8');
  shell.showItemInFolder(r.filePath);
  return { ok: true, yol: r.filePath };
});

ipcMain.handle('uygulama:yazdir', () => { if (win) win.webContents.print({ silent: false }); });
