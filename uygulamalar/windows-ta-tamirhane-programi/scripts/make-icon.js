'use strict';

// assets/icon.png ve assets/icon.ico üretir: electron scripts/make-icon.js

const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const BOYUTLAR = [16, 24, 32, 48, 64, 128, 256];

function svgUret() {
  const disler = [0, 45, 90, 135, 180, 225, 270, 315]
    .map(a => `<rect x="-20" y="-120" width="40" height="48" rx="9" transform="translate(128 128) rotate(${a})"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f7a13b"/>
      <stop offset="1" stop-color="#de7a0c"/>
    </linearGradient>
  </defs>
  <rect x="6" y="6" width="244" height="244" rx="54" fill="url(#g)"/>
  <g fill="#0f2a43">${disler}<circle cx="128" cy="128" r="80"/></g>
  <circle cx="128" cy="128" r="46" fill="url(#g)"/>
  <circle cx="128" cy="128" r="18" fill="#0f2a43"/>
</svg>`;
}

function icoOlustur(pngler) {
  // pngler: [{ boyut, veri: Buffer }] — PNG gömülü ICO (Vista+)
  const adet = pngler.length;
  const baslik = Buffer.alloc(6);
  baslik.writeUInt16LE(0, 0);
  baslik.writeUInt16LE(1, 2); // tip: ikon
  baslik.writeUInt16LE(adet, 4);

  const kayitlar = [];
  let ofset = 6 + 16 * adet;
  for (const p of pngler) {
    const k = Buffer.alloc(16);
    k.writeUInt8(p.boyut >= 256 ? 0 : p.boyut, 0);
    k.writeUInt8(p.boyut >= 256 ? 0 : p.boyut, 1);
    k.writeUInt8(0, 2);
    k.writeUInt8(0, 3);
    k.writeUInt16LE(1, 4);
    k.writeUInt16LE(32, 6);
    k.writeUInt32LE(p.veri.length, 8);
    k.writeUInt32LE(ofset, 12);
    kayitlar.push(k);
    ofset += p.veri.length;
  }
  return Buffer.concat([baslik, ...kayitlar, ...pngler.map(p => p.veri)]);
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 256, height: 256, show: false, frame: false, transparent: true, resizable: false,
    webPreferences: { contextIsolation: true }
  });
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}svg{display:block}</style></head><body>${svgUret()}</body></html>`;
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise(r => setTimeout(r, 500));

  const gorsel = await win.webContents.capturePage();
  const olcu = gorsel.getSize();
  console.log('yakalanan boyut:', olcu.width, 'x', olcu.height);

  const assets = path.join(__dirname, '..', 'assets');
  fs.mkdirSync(assets, { recursive: true });

  const yuz = gorsel.resize({ width: 256, height: 256, quality: 'best' });
  fs.writeFileSync(path.join(assets, 'icon.png'), yuz.toPNG());

  const pngler = BOYUTLAR.map(b => ({ boyut: b, veri: gorsel.resize({ width: b, height: b, quality: 'best' }).toPNG() }));
  fs.writeFileSync(path.join(assets, 'icon.ico'), icoOlustur(pngler));
  console.log('yazıldı:', path.join(assets, 'icon.png'), 've icon.ico');

  win.destroy();
  app.quit();
}).catch(err => {
  console.error('İkon üretilemedi:', err);
  app.exit(1);
});
