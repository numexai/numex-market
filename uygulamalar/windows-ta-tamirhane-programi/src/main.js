'use strict';

const { app, BrowserWindow, ipcMain, dialog, Menu, protocol, net, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { Depo, DURUMLAR, plakaNorm } = require('./store');
const { gunMetni } = require('./yzaman');
const { fisHtml } = require('./fis');

protocol.registerSchemesAsPrivileged([
  { scheme: 'tamirhane-foto', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
]);

let depo = null;
let anaPencere = null;

// Renderer'dan çağrılabilecek depo metotları (beyaz liste)
const IZINLI = new Set([
  'ayarlariGuncelle', 'ustaEkle', 'ustaGuncelle', 'ustaSil', 'ustaAdi',
  'aracBul', 'aracKaydet', 'aracGecmisi', 'aracSil',
  'isAcil', 'isGuncelle', 'isDurum', 'isSil', 'isBul', 'hesap',
  'parcaEkle', 'parcaGuncelle', 'parcaSil',
  'iscilikEkle', 'iscilikGuncelle', 'iscilikSil',
  'odemeEkle', 'odemeSil',
  'stokEkle', 'stokGuncelle', 'stokSil', 'stokUyarilari',
  'fotoSil', 'borclular', 'bakimGelenler', 'gunlukOzet', 'aylikOzet'
]);

function durumOzeti() {
  const bugun = gunMetni();
  const hesapMap = {};
  for (const is of depo.veri.isler) hesapMap[is.id] = depo.hesap(is);
  const d = new Date();
  return {
    veri: depo.veri,
    durumlar: DURUMLAR,
    bugun,
    gunluk: depo.gunlukOzet(bugun),
    ay: depo.aylikOzet(d.getFullYear(), d.getMonth() + 1),
    borclar: depo.borclular(),
    uyarilar: depo.stokUyarilari(),
    bakim: depo.bakimGelenler(bugun),
    hesapMap,
    klasor: depo.klasor
  };
}

function menuKur() {
  const sablon = [
    {
      label: 'Düzen',
      submenu: [
        { label: 'Geri Al', role: 'undo' },
        { label: 'Yinele', role: 'redo' },
        { type: 'separator' },
        { label: 'Kes', role: 'cut' },
        { label: 'Kopyala', role: 'copy' },
        { label: 'Yapıştır', role: 'paste' },
        { label: 'Tümünü Seç', role: 'selectAll' }
      ]
    },
    {
      label: 'Görünüm',
      submenu: [
        { label: 'Yenile', role: 'reload' },
        { label: 'Yakınlaştır', role: 'zoomIn' },
        { label: 'Uzaklaştır', role: 'zoomOut' },
        { label: 'Normal Boyut', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Geliştirici Araçları', role: 'toggleDevTools' }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(sablon));
}

function pencereOlustur() {
  anaPencere = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'Tamirhane',
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    backgroundColor: '#eef2f6',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  anaPencere.once('ready-to-show', () => anaPencere.show());
  anaPencere.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  anaPencere.on('closed', () => { anaPencere = null; });
}

async function fisYazdir(isId, mod) {
  const html = fisHtml(depo, isId);
  if (mod === 'pdf') {
    const is = depo.isBul(isId);
    const arac = depo.veri.araclar.find(a => a.id === is.aracId) || {};
    const onerilen = `Servis-Fisi-${is.no}-${(arac.plaka || 'arac').replace(/[^A-Za-z0-9]/g, '')}.pdf`;
    const { canceled, filePath } = await dialog.showSaveDialog(anaPencere, {
      title: 'Servis fişini PDF olarak kaydet',
      defaultPath: path.join(app.getPath('documents'), onerilen),
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    });
    if (canceled || !filePath) return { ok: true, sonuc: { iptal: true } };
    const p = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
    await p.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    const pdf = await p.webContents.printToPDF({ printBackground: true, pageSize: 'A4' });
    p.destroy();
    fs.writeFileSync(filePath, pdf);
    return { ok: true, sonuc: { dosya: filePath } };
  }

  // Yazdırma diyaloğu
  const p = new BrowserWindow({ show: false, width: 900, height: 1100, webPreferences: { sandbox: true } });
  await p.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  return new Promise((resolve) => {
    p.webContents.print({ silent: false, printBackground: true }, (basari, neden) => {
      try { if (!p.isDestroyed()) p.destroy(); } catch (_) { /* yok say */ }
      if (basari) resolve({ ok: true, sonuc: { yazdirildi: true } });
      else resolve({ ok: true, sonuc: { iptal: true, neden: String(neden || '') } });
    });
  });
}

app.whenReady().then(() => {
  // Normalde %APPDATA%/Tamirhane/veri; TAMIRHANE_VERI yalnızca test/deneme için başka klasör verir
  const veriKlasoru = process.env.TAMIRHANE_VERI || path.join(app.getPath('userData'), 'veri');
  depo = new Depo(veriKlasoru);

  protocol.handle('tamirhane-foto', (istek) => {
    try {
      const url = new URL(istek.url);
      const dosya = path.basename(decodeURIComponent(url.pathname));
      const tam = depo.fotoYolu(dosya);
      if (!dosya || !fs.existsSync(tam)) return new Response('Bulunamadı', { status: 404 });
      return net.fetch(pathToFileURL(tam).toString());
    } catch (e) {
      return new Response('Hata', { status: 500 });
    }
  });

  menuKur();

  ipcMain.handle('durum', () => {
    try { return { ok: true, sonuc: durumOzeti() }; }
    catch (e) { return { ok: false, hata: e.message }; }
  });

  ipcMain.handle('depo:cagir', (_e, metot, args) => {
    try {
      if (!IZINLI.has(metot)) return { ok: false, hata: 'Bilinmeyen işlem: ' + metot };
      const sonuc = depo[metot](...(Array.isArray(args) ? args : []));
      return { ok: true, sonuc };
    } catch (e) {
      return { ok: false, hata: e.message || String(e) };
    }
  });

  ipcMain.handle('rapor:ay', (_e, yil, ay) => {
    try { return { ok: true, sonuc: depo.aylikOzet(Number(yil), Number(ay)) }; }
    catch (e) { return { ok: false, hata: e.message }; }
  });

  ipcMain.handle('foto:sec', async (_e, isId) => {
    try {
      const { canceled, filePaths } = await dialog.showOpenDialog(anaPencere, {
        title: 'Arabanın geldiği hâlin fotoğrafları',
        properties: ['openFile', 'multiSelections'],
        filters: [{ name: 'Resimler', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }]
      });
      if (canceled || !filePaths.length) return { ok: true, sonuc: { eklenen: 0 } };
      const eklenen = [];
      for (const yol of filePaths) {
        try { eklenen.push(depo.fotoEkle(isId, yol)); } catch (_) { /* tek dosya atlanır */ }
      }
      return { ok: true, sonuc: { eklenen: eklenen.length, fotolar: eklenen } };
    } catch (e) { return { ok: false, hata: e.message }; }
  });

  ipcMain.handle('fis:yazdir', async (_e, isId, mod) => {
    try { return await fisYazdir(isId, mod || 'yazdir'); }
    catch (e) { return { ok: false, hata: e.message || String(e) }; }
  });

  ipcMain.handle('yedek:al', async () => {
    try {
      const gun = gunMetni().replace(/-/g, '');
      const { canceled, filePath } = await dialog.showSaveDialog(anaPencere, {
        title: 'Yedeği nereye kaydedeyim?',
        defaultPath: path.join(app.getPath('documents'), `Tamirhane-Yedek-${gun}.zip`),
        filters: [{ name: 'Tamirhane yedeği', extensions: ['zip'] }]
      });
      if (canceled || !filePath) return { ok: true, sonuc: { iptal: true } };
      const r = depo.yedekAl(filePath);
      return { ok: true, sonuc: r };
    } catch (e) { return { ok: false, hata: e.message }; }
  });

  ipcMain.handle('yedek:geri', async () => {
    try {
      const { canceled, filePaths } = await dialog.showOpenDialog(anaPencere, {
        title: 'Geri yüklenecek yedek dosyasını seçin',
        properties: ['openFile'],
        filters: [{ name: 'Tamirhane yedeği', extensions: ['zip'] }]
      });
      if (canceled || !filePaths.length) return { ok: true, sonuc: { iptal: true } };
      const onay = await dialog.showMessageBox(anaPencere, {
        type: 'warning',
        buttons: ['Vazgeç', 'Yedekten geri yükle'],
        defaultId: 0,
        cancelId: 0,
        title: 'Yedekten geri yükle',
        message: 'Mevcut verilerin yerine yedekteki veriler gelecek. Devam edilsin mi?',
        detail: 'Geri yüklemeden önce mevcut durumun yedeği otomatik alınır (veri klasöründeki yedekler).'
      });
      if (onay.response !== 1) return { ok: true, sonuc: { iptal: true } };
      const ozet = depo.yedekGeriYukle(filePaths[0]);
      return { ok: true, sonuc: ozet };
    } catch (e) { return { ok: false, hata: e.message || String(e) }; }
  });

  ipcMain.handle('klasor:ac', async () => {
    try {
      await shell.openPath(depo.klasor);
      return { ok: true, sonuc: {} };
    } catch (e) { return { ok: false, hata: e.message }; }
  });

  ipcMain.handle('plaka:norm', (_e, p) => plakaNorm(p));

  pencereOlustur();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) pencereOlustur(); });
});

app.on('window-all-closed', () => {
  app.quit();
});
