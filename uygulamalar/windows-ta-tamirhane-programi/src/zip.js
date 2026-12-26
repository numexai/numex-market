'use strict';

// Bağımlılıksız küçük ZIP yazıcı/okuyucu (deflate + store).
// Yedek paketi (.zip) için kullanılır; harici kütüphane gerektirmez.

const zlib = require('zlib');

const CRC_TABLO = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLO[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zipOlustur(girdiler) {
  // girdiler: [{ ad: 'db.json', veri: Buffer }]
  const parcalar = [];
  const merkez = [];
  let ofset = 0;

  for (const g of girdiler) {
    const ad = Buffer.from(g.ad, 'utf8');
    const ham = Buffer.isBuffer(g.veri) ? g.veri : Buffer.from(g.veri);
    const sikistirilmis = zlib.deflateRawSync(ham, { level: 6 });
    const kullan = sikistirilmis.length < ham.length ? sikistirilmis : ham;
    const yontem = kullan === ham && sikistirilmis.length >= ham.length ? 0 : 8;
    const veri = yontem === 0 ? ham : kullan;
    const crc = crc32(ham);

    const yerel = Buffer.alloc(30);
    yerel.writeUInt32LE(0x04034b50, 0);
    yerel.writeUInt16LE(20, 4);
    yerel.writeUInt16LE(0x0800, 6); // UTF-8 ad
    yerel.writeUInt16LE(yontem, 8);
    yerel.writeUInt16LE(0, 10);
    yerel.writeUInt16LE(0x21, 12); // tarih (1980-01-01 tabanlı sabit değer)
    yerel.writeUInt32LE(crc, 14);
    yerel.writeUInt32LE(veri.length, 18);
    yerel.writeUInt32LE(ham.length, 22);
    yerel.writeUInt16LE(ad.length, 26);
    yerel.writeUInt16LE(0, 28);
    parcalar.push(yerel, ad, veri);

    const merkezKayit = Buffer.alloc(46);
    merkezKayit.writeUInt32LE(0x02014b50, 0);
    merkezKayit.writeUInt16LE(20, 4);
    merkezKayit.writeUInt16LE(20, 6);
    merkezKayit.writeUInt16LE(0x0800, 8);
    merkezKayit.writeUInt16LE(yontem, 10);
    merkezKayit.writeUInt16LE(0, 12);
    merkezKayit.writeUInt16LE(0x21, 14);
    merkezKayit.writeUInt32LE(crc, 16);
    merkezKayit.writeUInt32LE(veri.length, 20);
    merkezKayit.writeUInt32LE(ham.length, 24);
    merkezKayit.writeUInt16LE(ad.length, 28);
    merkezKayit.writeUInt16LE(0, 30);
    merkezKayit.writeUInt16LE(0, 32);
    merkezKayit.writeUInt16LE(0, 34);
    merkezKayit.writeUInt16LE(0, 36);
    merkezKayit.writeUInt32LE(0, 38);
    merkezKayit.writeUInt32LE(ofset, 42);
    merkez.push(merkezKayit, ad);

    ofset += yerel.length + ad.length + veri.length;
  }

  const merkezBuf = Buffer.concat(merkez);
  const son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0);
  son.writeUInt16LE(0, 4);
  son.writeUInt16LE(0, 6);
  son.writeUInt16LE(girdiler.length, 8);
  son.writeUInt16LE(girdiler.length, 10);
  son.writeUInt32LE(merkezBuf.length, 12);
  son.writeUInt32LE(ofset, 16);
  son.writeUInt16LE(0, 20);

  return Buffer.concat([...parcalar, merkezBuf, son]);
}

function zipAc(buf) {
  // Bulut: { ad: Buffer } döndürür
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65536); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Geçersiz yedek dosyası (zip sonu bulunamadı).');

  const sayi = buf.readUInt16LE(eocd + 10);
  let ofset = buf.readUInt32LE(eocd + 16);
  const sonuc = {};

  for (let n = 0; n < sayi; n++) {
    if (buf.readUInt32LE(ofset) !== 0x02014b50) throw new Error('Bozuk yedek dosyası (merkez dizin).');
    const yontem = buf.readUInt16LE(ofset + 10);
    const sikisikBoy = buf.readUInt32LE(ofset + 20);
    const adUzun = buf.readUInt16LE(ofset + 28);
    const ekUzun = buf.readUInt16LE(ofset + 30);
    const yorumUzun = buf.readUInt16LE(ofset + 32);
    const yerelOfset = buf.readUInt32LE(ofset + 42);
    const ad = buf.slice(ofset + 46, ofset + 46 + adUzun).toString('utf8');
    ofset += 46 + adUzun + ekUzun + yorumUzun;

    const yerelAdUzun = buf.readUInt16LE(yerelOfset + 26);
    const yerelEkUzun = buf.readUInt16LE(yerelOfset + 28);
    const veriBas = yerelOfset + 30 + yerelAdUzun + yerelEkUzun;
    const ham = buf.slice(veriBas, veriBas + sikisikBoy);

    if (yontem === 0) sonuc[ad] = Buffer.from(ham);
    else if (yontem === 8) sonuc[ad] = zlib.inflateRawSync(ham);
    else throw new Error('Desteklenmeyen sıkıştırma yöntemi: ' + yontem);
  }
  return sonuc;
}

module.exports = { zipOlustur, zipAc, crc32 };
