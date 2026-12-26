'use strict';

// Servis fişini gerçekten PDF'e çevirir ve HTML'ini gözle bakmak için kaydeder.
// Çalıştırma: npx electron scripts/fis-test.js

const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Depo } = require('../src/store');
const { fisHtml } = require('../src/fis');

app.whenReady().then(async () => {
  const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'tamirhane-fispdf-'));
  const depo = new Depo(klasor);
  depo.ayarlariGuncelle({ isletmeAdi: 'Yılmaz Oto Tamir', telefon: '0212 555 44 33', adres: 'Kadıköy / İstanbul', kdvOrani: 20, fisNotu: 'Bizi tercih ettiğiniz için teşekkür ederiz.' });
  const arac = depo.aracKaydet({ plaka: '34 ABC 123', marka: 'Renault', model: 'Clio', yil: '2015', sahipAd: 'Ahmet Yılmaz', telefon: '0532 111 22 33' });
  const is = depo.isAcil({ plaka: arac.plaka, sikayet: 'Frende ses var, direksiyon titriyor', km: 120500, ustaId: depo.veri.ustalar[0].id });
  depo.iscilikEkle(is.id, { ad: 'Fren balatası değişimi', tutar: 700 });
  depo.iscilikEkle(is.id, { ad: 'Rot balans ayarı', tutar: 350 });
  depo.parcaEkle(is.id, { ad: 'Fren balatası takımı (ön)', adet: 1, birimFiyat: 500, maliyet: 300 });
  depo.parcaEkle(is.id, { ad: 'Fren diski (ön)', kod: 'FD-220', adet: 2, birimFiyat: 620, maliyet: 420 });
  depo.odemeEkle(is.id, { tutar: 1000, yontem: 'nakit', not: 'kalanı yarın' });
  depo.isDurum(is.id, 'teslim');

  const html = fisHtml(depo, is.id);
  const hedef = path.join(__dirname, '..', '.numex');
  fs.mkdirSync(hedef, { recursive: true });
  fs.writeFileSync(path.join(hedef, 'fis-ornek.html'), html, 'utf8');

  const p = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  await p.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  const pdf = await p.webContents.printToPDF({ printBackground: true, pageSize: 'A4' });
  const pdfYol = path.join(hedef, 'fis-ornek.pdf');
  fs.writeFileSync(pdfYol, pdf);
  console.log('FIS TEST: PDF üretildi', pdfYol, pdf.length, 'bayt');
  if (pdf.length < 10000 || pdf.slice(0, 4).toString() !== '%PDF') {
    console.error('FIS TEST HATASI: PDF geçersiz');
    app.exit(1); return;
  }
  console.log('FIS TEST TAMAM');
  p.destroy();
  app.exit(0);
}).catch(err => { console.error('FIS TEST HATASI:', err); app.exit(1); });
