#!/usr/bin/env node
'use strict';

// Paket/market giriş sunucusu: `npm start` (ya da `node server.js`).
// Port: PORT ortam değişkeni, yoksa 4600. Giriş sayfası: kökteki index.html.

const path = require('node:path');
const { bugunIstanbul } = require('./lib/tarih');
const { Onbellek } = require('./lib/onbellek');
const { sunucuBaslat } = require('./lib/panel');

const port = Number(process.env.PORT || 4600);
const host = process.env.HOST || '0.0.0.0';

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`Hata: Geçersiz PORT değeri: ${process.env.PORT}`);
  process.exit(1);
}

const ctx = {
  bugun: bugunIstanbul(),
  onbellek: new Onbellek(path.join(__dirname, '.kur-onbellek', 'kurlar.sqlite')),
  fetchFn: (url, secenekler) => fetch(url, secenekler),
  zamanAsimi: 15000,
  agHatasi: null,
};

sunucuBaslat(ctx, port, host)
  .then((server) => {
    console.log(`Panel hazır: http://localhost:${port}  (giriş sayfası: index.html)`);
    const kapat = () => {
      server.close(() => {
        try { ctx.onbellek.kapat(); } catch { /* zaten kapalı */ }
        process.exit(0);
      });
    };
    process.on('SIGINT', kapat);
    process.on('SIGTERM', kapat);
  })
  .catch((e) => {
    if (e.code === 'EADDRINUSE') {
      console.error(`Hata: ${port} portu dolu: başka bir süreç kullanıyor. PORT=4601 npm start ile başka port seçebilirsiniz.`);
    } else {
      console.error(`Hata: Panel başlatılamadı: ${e.message}`);
    }
    try { ctx.onbellek.kapat(); } catch { /* zaten kapalı */ }
    process.exit(1);
  });
