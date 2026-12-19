#!/usr/bin/env node
'use strict';

// TCMB açık kur verisiyle çalışan döviz takip aracı.
// Dış paket yok: Node çekirdek modülleri + node:sqlite.

const fs = require('node:fs');
const path = require('node:path');

const { bugunIstanbul, tarihCoz, aralikGunleri } = require('./lib/tarih');
const { bugunGetir, gunGetir } = require('./lib/tcmb');
const { Onbellek } = require('./lib/onbellek');
const R = require('./lib/rapor');

const EN_FAZLA_GUN = 60;

const YARDIM = `TCMB döviz takip aracı (TCMB açık kur verisi, dış paket kullanmaz)

Kullanım:
  node kur.js bugun                             USD, EUR, GBP alış/satış tablosu
  node kur.js gecmis 2026-11-03                 o günün TCMB kurları
  node kur.js aralik 2026-11-01 2026-11-30 USD  günlük satış kuru + en düşük / en yüksek / ortalama
  node kur.js csv 2026-11-01 2026-11-30         kurlar.csv (UTF-8 BOM'lu, ';' ayraçlı, Excel uyumlu)
  node kur.js panel                             http://localhost:4600 (KUR_PORT ile port değişir)

Notlar:
  - Tarihler YYYY-AA-GG biçiminde; gelecek tarih kabul edilmez.
  - Hafta sonu ve resmi tatillerde TCMB yayınlamaz; bu günler "yayın yok" yazılır, ortalamaya katılmaz.
  - Çekilen her gün .kur-onbellek\\kurlar.sqlite içinde saklanır; aynı gün ikinci kez indirilmez.
  - İnternet yoksa ya da TCMB cevap vermezse araç çökmez; saklanan veri varsa onu kullanır.
  - Aralık komutlarında en fazla ${EN_FAZLA_GUN} gün istenebilir.`;

function baglamOlustur() {
  const bugun = bugunIstanbul();
  const onbellek = new Onbellek(path.join(__dirname, '.kur-onbellek', 'kurlar.sqlite'));
  return {
    bugun,
    onbellek,
    fetchFn: (url, secenekler) => fetch(url, secenekler),
    zamanAsimi: 15000,
    agHatasi: null,
  };
}

function yaz(satirlar) {
  console.log(satirlar.join('\n'));
}

function hataCik(mesaj) {
  console.error(`Hata: ${mesaj}`);
  process.exitCode = 1;
}

async function komutBugun(ctx) {
  const sonuc = await bugunGetir(ctx);
  yaz(R.bugunSatirlari(sonuc));
  if (sonuc.durum === 'hata') process.exitCode = 1;
}

async function komutGecmis(ctx, tarihMetni) {
  const cozum = tarihCoz(tarihMetni, ctx.bugun);
  if (cozum.hata) return hataCik(cozum.hata);
  const sonuc = await gunGetir(cozum.tarih, ctx);
  yaz(R.gecmisSatirlari(sonuc));
  if (sonuc.durum === 'hata') process.exitCode = 1;
}

async function aralikVerisi(ctx, basMetin, bitMetin) {
  const bas = tarihCoz(basMetin, ctx.bugun);
  if (bas.hata) return { hata: bas.hata };
  const bit = tarihCoz(bitMetin, ctx.bugun);
  if (bit.hata) return { hata: bit.hata };
  if (bas.tarih > bit.tarih) {
    return { hata: `Başlangıç tarihi bitiş tarihinden sonra olamaz: ${bas.tarih} > ${bit.tarih}` };
  }
  const gunSayisi = Math.round((Date.parse(`${bit.tarih}T00:00:00Z`) - Date.parse(`${bas.tarih}T00:00:00Z`)) / 86400000) + 1;
  if (gunSayisi > EN_FAZLA_GUN) {
    return { hata: `Aralık en fazla ${EN_FAZLA_GUN} gün olabilir (istenen ${gunSayisi} gün).` };
  }
  const sonuclar = [];
  for (const gun of aralikGunleri(bas.tarih, bit.tarih)) {
    sonuclar.push(await gunGetir(gun, ctx));
  }
  return { bas: bas.tarih, bit: bit.tarih, sonuclar };
}

async function komutAralik(ctx, basMetin, bitMetin, kodMetni) {
  if (!kodMetni) {
    return hataCik('Kur kodu gerekli. Örnek: node kur.js aralik 2026-11-01 2026-11-30 USD');
  }
  const kod = String(kodMetni).toUpperCase();
  if (!/^[A-Z]{3}$/.test(kod)) {
    return hataCik(`Kur kodu 3 harfli olmalı (örnek: USD, EUR, GBP); alınan: "${kodMetni}"`);
  }
  const v = await aralikVerisi(ctx, basMetin, bitMetin);
  if (v.hata) return hataCik(v.hata);

  const bulunan = v.sonuclar.some((s) => s.durum === 'veri' && R.kurBul(s.kurlar, kod));
  if (!bulunan) {
    const kodlar = new Set();
    for (const s of v.sonuclar) if (s.durum === 'veri') for (const k of s.kurlar) kodlar.add(k.kod);
    if (kodlar.size > 0) {
      return hataCik(`${kod} kodu TCMB listesinde bulunamadı. Örnek kodlar: ${[...kodlar].slice(0, 12).join(', ')}`);
    }
  }
  yaz(R.aralikSatirlari(v.sonuclar, kod, { cevrimdisi: ctx.agHatasi }));
  if (v.sonuclar.every((s) => s.durum === 'hata')) process.exitCode = 1;
}

async function komutCsv(ctx, basMetin, bitMetin) {
  const v = await aralikVerisi(ctx, basMetin, bitMetin);
  if (v.hata) return hataCik(v.hata);

  const csv = R.csvOlustur(v.sonuclar);
  const hedef = path.join(process.cwd(), 'kurlar.csv');
  fs.writeFileSync(hedef, csv, 'utf8');

  const veriGun = v.sonuclar.filter((s) => s.durum === 'veri').length;
  const satirSayisi = csv.split('\r\n').filter((x) => x.length > 0).length - 1;
  console.log(`kurlar.csv yazıldı: ${hedef}`);
  console.log(
    `Aralık: ${v.bas} – ${v.bit} | yayın olan gün: ${veriGun} | kur satırı: ${satirSayisi} | kodlama: UTF-8 (BOM'lu), ayraç: ;`
  );
  if (ctx.agHatasi) console.log(`Not: ${ctx.agHatasi} Saklanan yerel veri kullanıldı.`);
  if (v.sonuclar.every((s) => s.durum === 'hata')) process.exitCode = 1;
}

async function komutPanel(ctx, args) {
  const port = Number(args[1] || process.env.KUR_PORT || 4600);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return hataCik(`Geçersiz port: ${args[1] || process.env.KUR_PORT}`);
  }
  const { sunucuBaslat } = require('./lib/panel');
  let server;
  try {
    server = await sunucuBaslat(ctx, port);
  } catch (e) {
    if (e.code === 'EADDRINUSE') {
      return hataCik(`${port} portu dolu: başka bir süreç kullanıyor. KUR_PORT=4601 node kur.js panel ile başka port seçebilirsiniz.`);
    }
    return hataCik(`Panel başlatılamadı: ${e.message}`);
  }
  console.log(`Panel hazır: http://localhost:${port}  (durdurmak için Ctrl+C)`);
  const kapat = () => {
    server.close(() => {
      try { ctx.onbellek.kapat(); } catch { /* zaten kapalı */ }
      process.exit(0);
    });
  };
  process.on('SIGINT', kapat);
  process.on('SIGTERM', kapat);
}

async function main() {
  const args = process.argv.slice(2);
  const komut = String(args[0] || '').toLowerCase();

  if (!komut || komut === 'yardim' || komut === '--help' || komut === '-h') {
    console.log(YARDIM);
    return;
  }
  if (!['bugun', 'gecmis', 'aralik', 'csv', 'panel'].includes(komut)) {
    return hataCik(`Bilinmeyen komut: "${args[0]}". Yardım için: node kur.js yardim`);
  }

  const ctx = baglamOlustur();
  try {
    switch (komut) {
      case 'bugun':
        await komutBugun(ctx);
        break;
      case 'gecmis':
        if (!args[1]) return hataCik('Tarih gerekli. Örnek: node kur.js gecmis 2026-11-03');
        await komutGecmis(ctx, args[1]);
        break;
      case 'aralik':
        if (!args[1] || !args[2]) {
          return hataCik('Başlangıç ve bitiş tarihi gerekli. Örnek: node kur.js aralik 2026-11-01 2026-11-30 USD');
        }
        await komutAralik(ctx, args[1], args[2], args[3]);
        break;
      case 'csv':
        if (!args[1] || !args[2]) {
          return hataCik('Başlangıç ve bitiş tarihi gerekli. Örnek: node kur.js csv 2026-11-01 2026-11-30');
        }
        await komutCsv(ctx, args[1], args[2]);
        break;
      case 'panel':
        await komutPanel(ctx, args);
        break;
    }
  } catch (e) {
    hataCik(`Beklenmeyen hata: ${e.message}`);
  } finally {
    if (komut !== 'panel') {
      try { ctx.onbellek.kapat(); } catch { /* zaten kapalı */ }
    }
  }
}

main();
