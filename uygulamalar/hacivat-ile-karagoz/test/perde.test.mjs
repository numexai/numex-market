// PERDE ARKASI — statik sözleşme testleri (node --test test/)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const oku = ad => readFileSync(join(kok, ad), 'utf8');
const html = oku('index.html');
const css = oku('stil.css');
const js = oku('oyun.js');

test('dosyalar yerinde: index.html, stil.css, oyun.js', () => {
  for (const ad of ['index.html', 'stil.css', 'oyun.js']) assert.ok(existsSync(join(kok, ad)), ad + ' yok');
});

test('harici kaynak yok: CDN, dış script, dış görsel, @import yok', () => {
  // Arama ve paylaşım etiketleri adres yazar ama hiçbir şey yüklemez; kendi adresimiz olduğu için denetime girmez.
  const govde = html.replace(/<link rel="canonical"[^>]*>|<meta property="og:[^>]*>|<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
  const belge = govde + css + js;
  // xmlns ad alanı hariç hiçbir http(s) adresi olmamalı
  const adresler = (belge.match(/https?:\/\/[^\s"'<>)]+/g) || []).filter(u => !u.startsWith('http://www.w3.org/'));
  assert.deepEqual(adresler, [], 'dış adres bulundu: ' + adresler.join(', '));
  assert.ok(!/<link[^>]+href\s*=\s*["']https?:/i.test(govde), 'dış link');
  assert.ok(!/@import/i.test(css), '@import yok');
  assert.ok(!/<img[^>]+src\s*=/i.test(html), 'harici görsel etiketi yok');
  assert.ok(!/fonts\.googleapis|cdn\.|unpkg|jsdelivr/i.test(belge), 'CDN adı geçmemeli');
});

test('tek sahne: iki kukla, her biri kendi SVG çizimiyle', () => {
  const kuklalar = html.match(/class="kukla"/g) || [];
  assert.equal(kuklalar.length, 2, 'iki kukla olmalı');
  assert.ok(html.includes('id="kukla-k"') && html.includes('id="kukla-h"'));
  // her kukla gövdesi + oynar kolu (üst/alt eklem) + çubuk
  assert.equal((html.match(/data-parca="govde"/g) || []).length, 2);
  assert.equal((html.match(/data-parca="kol"/g) || []).length, 4);
  assert.ok(!/<image\b/i.test(html), 'SVG içinde gömülü raster görsel yok (özgün çizim)');
});

test('her kuklada iki kol ve iki bacak: biri oynar, diğerinin eli sakalda; şalvar altında pabuç', () => {
  assert.equal((html.match(/class="kol-sabit"/g) || []).length, 2, 'her kuklada bir sabit kol');
  assert.equal((html.match(/class="bacaklar"/g) || []).length, 2, 'her kuklada bacaklar');
  assert.equal((html.match(/class="baldir"/g) || []).length, 4, 'her kuklada iki bacak');
  assert.equal((html.match(/class="pabuc"/g) || []).length, 4, 'her kuklada iki pabuç');
  // sabit kol gövde grubunun içinde (parça="govde"), oynar koldan ayrı
  assert.equal(html.split('data-parca="govde"').length - 1, 2);
  for (const parca of html.split('data-parca="govde"').slice(1)) assert.ok(parca.slice(0, 2600).includes('kol-sabit'), 'sabit kol gövdede');
});

test('kuklalar siyah silüet değil: bordo, kehribar, zeytin ve yarı saydam dolgular', () => {
  for (const renk of ['#8a2130', '#e29a2e', '#7d8c30']) assert.ok(html.toLowerCase().includes(renk), 'renk eksik: ' + renk);
  assert.ok(html.includes('fill="url(#gBordo)"') && html.includes('fill="url(#gKehribar)"') && html.includes('fill="url(#gZeytin)"'));
  assert.ok(/opacity\s*=\s*"\.9\d?"/.test(html), 'ışık geçen yarı saydam katmanlar');
  // gövde ve kolda dörtten fazla renkli dolgu
  assert.ok((html.match(/fill="url\(#g/g) || []).length >= 30);
});

test('ilk etkileşim menü değil kandil: kontroller baştan kapalı, ilk dokunuş kandilYak çağırır', () => {
  assert.ok(/class="kontrol kapali"/.test(html), 'kontrol şeridi baştan kapalı olmalı');
  assert.ok(/id="btnOyun"[^>]*disabled/.test(html));
  assert.ok(/addEventListener\('pointerdown'[\s\S]{0,220}kandilYak\(false\)/.test(js), 'ilk pointerdown kandili yakmalı');
  assert.ok(html.includes('id="dokun"') && /Perdeye dokun/.test(html));
});

test('perdenin altında küçük kontroller: Karagöz, Hacivat, Kol, Kısa oyun, Ses', () => {
  for (const metin of ['Karagöz', 'Hacivat', 'Kol', 'Kısa oyun', 'Ses']) assert.ok(html.includes('>' + metin + '<'), 'düğme yok: ' + metin);
  // kontroller perde bölümünün kardeşi (altında), perdenin içinde değil
  const perdeSon = html.indexOf('</section>');
  assert.ok(html.indexOf('id="kontrol"') > perdeSon, 'kontrol şeridi perdenin altında olmalı');
});

test('kısa oyun: iki kukla, birden çok replik, otomatik başlar ve kontrolü bırakır', () => {
  const replikler = js.match(/\{ t: \d+,/g) || [];
  assert.ok(replikler.length >= 16, 'en az 16 replik (ek bölümlerle): ' + replikler.length);
  assert.ok(js.includes('balonYerlestir') && html.includes('id="balon"'), 'söz balonu var');
  assert.ok(/tepeY = .*0\.845/.test(js), 'balon konuşanın başı üstünde konumlanır');
  assert.ok(html.includes('id="oyunBaslik"'), 'oyun başlığı perdenin tepesinde');
  // her replik bir öncekinin bitişiyle çakışmadan ilerler ve toplam süre son repliği kapsar
  const blok = js.slice(js.indexOf('const SENARYO'), js.indexOf('const OYUN_SURESI'));
  const satir = [...blok.matchAll(/\{ t: (\d+),\s+sure: (\d+)/g)].map(m => [Number(m[1]), Number(m[2])]);
  for (let i = 1; i < satir.length; i++) assert.equal(satir[i][0], satir[i - 1][0] + satir[i - 1][1], 'replik zaman çizelgesi kopuk: ' + i);
  const toplam = Number((js.match(/const OYUN_SURESI = (\d+)/) || [])[1]);
  const son = satir[satir.length - 1];
  assert.ok(toplam >= son[0] + son[1] && toplam - (son[0] + son[1]) < 800, 'oyun süresi son repliğin bitişiyle uyumlu');
  assert.ok(js.includes("soz: 'Kandil Kimin?'"));
  assert.match(js, /function oyunBasla\(\)/);
  assert.match(js, /function oyunBitir\(tamamlandi\)/);
  assert.match(js, /btnOyun\.textContent = 'Kısa oyun'/);
  assert.ok(/oyunBitir\(true\)/.test(js), 'oyun sonunda kontrol kullanıcıya bırakılmalı');
});

test('oynar kol iki eklemli: omuz ve dirsek dönüşü, ayrı kol hedefi', () => {
  assert.ok(js.includes('function ik(ayar, el)'));
  assert.ok(js.includes("this.kolUst.setAttribute('transform', `rotate("));
  assert.ok(js.includes("this.kolAlt.setAttribute('transform', `rotate("));
  assert.match(js, /parcaEl\.getAttribute\('data-parca'\) === 'kol'/, 'kola ayrı sürükleme');
});

test('mobil: sürüklemeden oynatma (dokun → seçili kukla oraya) ve Kol kipi var', () => {
  assert.match(js, /pointerType === 'mouse'/);
  assert.ok(css.includes('touch-action: none'), 'perde kaydırmayı yutmalı (css)');
  assert.ok(js.includes('durum.kolModu'), 'Kol kipi');
  assert.ok(/b\.tur === 'bos' && !b\.tasindi/.test(js), 'boş perdeye dokunma seçili kuklayı oynatmalı');
  assert.ok(/min-height:\s*42px|height:\s*42px/.test(css));
  assert.ok(css.includes('@media (pointer: coarse)'), 'dokunmatikte 44px hedef');
});

test('kapak kipi (?kapak) ve okunabilir durum kancası', () => {
  assert.ok(js.includes("has('kapak')"));
  assert.ok(js.includes('window.perdeArkasi'));
});
