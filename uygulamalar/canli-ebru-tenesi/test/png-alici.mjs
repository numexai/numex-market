// Yalnız doğrulama aracı: tarayıcıdaki "PNG indir" çıktısını (aynı blob) projeye yazar.
// Kullanım: node test/png-alici.mjs 8124
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2] || 8124);
const root = process.cwd();

http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  if (req.method !== 'POST') { res.writeHead(405); res.end('POST only'); return; }
  const u = new URL(req.url, 'http://x');
  const hedef = path.resolve(root, u.searchParams.get('ad') || 'market/uretilen-png.png');
  if (!hedef.startsWith(root)) { res.writeHead(403); res.end('dışarı yazmam'); return; }
  const parcalar = [];
  req.on('data', (c) => parcalar.push(c));
  req.on('end', () => {
    const buf = Buffer.concat(parcalar);
    fs.mkdirSync(path.dirname(hedef), { recursive: true });
    fs.writeFileSync(hedef, buf);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ yazildi: path.relative(root, hedef), bayt: buf.length }));
  });
}).listen(port, '127.0.0.1', () => console.log('png-alici http://127.0.0.1:' + port));
