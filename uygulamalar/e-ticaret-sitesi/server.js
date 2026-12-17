// MIRA Studio — sunucu girişi.  Çalıştırma: node server.js   (PORT=3000 varsayılan)
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veritabaniAc } from './src/db.js';
import { uygulamaOlustur } from './src/app.js';

const KOK = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const DB_YOLU = process.env.MIRA_DB || join(KOK, 'data', 'mira.db');

const db = veritabaniAc(DB_YOLU);
const istekIsle = uygulamaOlustur({ db, env: process.env, publicKlasoru: join(KOK, 'public') });

const sunucu = createServer((req, res) => {
  istekIsle(req, res).catch((hata) => {
    console.error('Beklenmeyen hata:', hata);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Sunucu hatası');
  });
});

sunucu.listen(PORT, HOST, () => {
  console.log(`MIRA Studio → http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(`Veritabanı: ${DB_YOLU}`);
  console.log(`Ödeme sağlayıcısı: ${process.env.MIRA_ODEME_SAGLAYICI || 'test'} (test modu gerçek tahsilat yapmaz)`);
});

function kapat() {
  sunucu.close(() => {
    try {
      db.close();
    } catch {
      /* zaten kapalı */
    }
    process.exit(0);
  });
}
process.on('SIGINT', kapat);
process.on('SIGTERM', kapat);
