/* Ceviz Mobilya defteri — basit yerel sunucu (http://localhost:5173).
   Kullanım: npm start   (kapatmak için Ctrl+C) */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 5173;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  // NUMEX-DÜZELTME (2026-12-26): Bozuk yüzde kodlu adres (ör. /%E0) decodeURIComponent'te URIError atıp süreci çökertiyordu; çözümleme try/catch içine alındı ve 400 dönülüyor.
  let urlPath;
  try { urlPath = decodeURIComponent(req.url.split('?')[0]); }
  catch (e) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Geçersiz adres'); return; }
  if (urlPath === '/') urlPath = '/index.html';
  // NUMEX-DÜZELTME (2026-12-26): Statik sunucu proje kökündeki her dosyayı (sunucu kodu, testler) sunuyordu; yalnız uygulama dosyaları ve assets/ altına izin verecek şekilde beyaz liste kondu.
  const ALLOWED = new Set(['/index.html', '/app.js', '/core.js', '/style.css']);
  const isAsset = urlPath.startsWith('/assets/') && !urlPath.includes('..');
  if (!ALLOWED.has(urlPath) && !isAsset) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Bulunamadı: ' + urlPath); return; }
  const filePath = path.normalize(path.join(ROOT, urlPath));
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('Yasak'); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Bulunamadı: ' + urlPath); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});
server.listen(PORT, '127.0.0.1', () => {
  console.log('Ceviz Mobilya defteri açık: http://localhost:' + PORT);
});
