// MIRA Studio — uçtan uca akış testleri (node --test).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veritabaniAc } from '../src/db.js';
import { uygulamaOlustur } from '../src/app.js';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAROLA = 'test-parola-123';
let sunucu, taban, db, gecici;

before(async () => {
  gecici = mkdtempSync(join(tmpdir(), 'mira-test-'));
  db = veritabaniAc(join(gecici, 'test.db'));
  const uygulama = uygulamaOlustur({
    db,
    env: { MIRA_ADMIN_PAROLA: PAROLA, MIRA_LOGS: '0' },
    publicKlasoru: join(KOK, 'public'),
  });
  sunucu = createServer((req, res) => uygulama(req, res));
  await new Promise((c) => sunucu.listen(0, '127.0.0.1', c));
  taban = `http://127.0.0.1:${sunucu.address().port}`;
});

after(async () => {
  await new Promise((c) => sunucu.close(c));
  db.close();
  rmSync(gecici, { recursive: true, force: true });
});

// çerez kavanozu olan küçük istemci
function istemci() {
  const kavanoz = new Map();
  async function iste(yol, secenekler = {}) {
    const basliklar = { ...(secenekler.headers || {}) };
    if (kavanoz.size) basliklar.Cookie = [...kavanoz].map(([k, v]) => `${k}=${v}`).join('; ');
    const yanit = await fetch(taban + yol, { redirect: 'manual', ...secenekler, headers: basliklar });
    for (const c of yanit.headers.getSetCookie()) {
      const [cift] = c.split(';');
      const i = cift.indexOf('=');
      kavanoz.set(cift.slice(0, i), cift.slice(i + 1));
    }
    return yanit;
  }
  return { iste, kavanoz };
}

const formGonder = (yol, alanlar, basliklar = {}) =>
  new Request(taban + yol, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...basliklar },
    body: new URLSearchParams(alanlar).toString(),
  });

function jsonPost(istem, yol, govde, ekBaslik = {}) {
  return istem.iste(yol, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...ekBaslik },
    body: JSON.stringify(govde),
  });
}

const GECERLI_ADRES = {
  ad_soyad: 'Deniz Yılmaz',
  eposta: 'deniz@example.com',
  telefon: '05321234567',
  adres: 'Teşvikiye Mahallesi, Güzel Sokak No: 12 Daire 4',
  ilce: 'Şişli',
  sehir: 'İstanbul',
  posta_kodu: '34365',
  musteri_notu: 'Kapı zili çalışmıyor, arayın lütfen.',
  teslimat: 'standart',
};

const KART_ONAY = { kart_adi: 'Deniz Yılmaz', kart_numarasi: '4242 4242 4242 4242', son_ay: '12', son_yil: String(new Date().getFullYear() + 2), cvv: '123' };

// ---------------- sayfalar ve SEO ----------------
test('ana sayfa 200 döner ve marka ile koleksiyon sekmelerini içerir', async () => {
  const c = istemci();
  const r = await c.iste('/');
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /MIRA<span>Studio<\/span>/);
  assert.match(html, /lang="tr"/);
  assert.match(html, /Koleksiyonu keşfet/);
  assert.match(html, /rel="canonical"/);
  assert.match(html, /application\/ld\+json/);
});

test('ana sayfa seçilen koleksiyona göre editoryal içerik değiştirir', async () => {
  const c = istemci();
  const isik = await (await c.iste('/?koleksiyon=isik')).text();
  const oturma = await (await c.iste('/?koleksiyon=oturma')).text();
  assert.match(isik, /Işığı evin mimarı/);
  assert.match(isik, /hero-isik/);
  assert.match(oturma, /Bir yere ait olmak/);
  assert.match(oturma, /hero-oturma/);
  assert.notEqual(isik, oturma);
});

test('katalog arama, koleksiyon ve fiyat filtresi ile sıralama sunucuda çalışır', async () => {
  const c = istemci();
  const arama = await (await c.iste('/katalog?q=lamba')).text();
  assert.match(arama, /Terra Masa Lambası/);
  assert.match(arama, /Hale Zemin Lambası/);
  assert.doesNotMatch(arama, /Seramik Kâse/);
  assert.doesNotMatch(arama, /Luna Sarkıt/);

  const koleksiyon = await (await c.iste('/katalog?koleksiyon=isik')).text();
  assert.match(koleksiyon, /Luna Sarkıt/);
  assert.doesNotMatch(koleksiyon, /Kavun Koltuk/);

  const aralik = await c.iste('/katalog?fiyat=0-5000');
  const aralikHtml = await aralik.text();
  assert.match(aralikHtml, /Seramik Kâse/);
  assert.doesNotMatch(aralikHtml, /Kavun Koltuk/);

  const artan = await (await c.iste('/katalog?sirala=fiyat-artan')).text();
  assert.ok(artan.indexOf('Seramik Kâse') < artan.indexOf('Kavun Koltuk'), 'artan sıralamada ucuz ürün önce gelmeli');
  const azalan = await (await c.iste('/katalog?sirala=fiyat-azalan')).text();
  assert.ok(azalan.indexOf('Kavun Koltuk') < azalan.indexOf('Seramik Kâse'), 'azalan sıralamada pahalı ürün önce gelmeli');

  const bos = await c.iste('/katalog?q=zzzzbulunmaz');
  assert.equal(bos.status, 200);
  assert.match(await bos.text(), /Bu eşleşmede parça yok/);
});

test('arama girdisi HTML kaçışına uğrar (XSS yok)', async () => {
  const c = istemci();
  const html = await (await c.iste('/katalog?q=' + encodeURIComponent('<script>alert(1)</script>'))).text();
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.match(html, /&lt;script&gt;/);
});

test('ürün detay sayfası fiyat, varyant ve stok bilgisini gösterir; bilinmeyen ürün 404', async () => {
  const c = istemci();
  const r = await c.iste('/urun/terra-masa-lambasi');
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /Terra Masa Lambası/);
  assert.match(html, /7\.450 ₺/);
  assert.match(html, /Krem/);
  assert.match(html, /class="varyant tukendi"/);
  assert.match(html, /"@type":"Product"/);
  assert.equal((await c.iste('/urun/olmayan-urun')).status, 404);
});

test('statik dosyalar ve robots/sitemap sunulur, dizin dışına çıkılamaz', async () => {
  const c = istemci();
  assert.equal((await c.iste('/css/mira.css')).status, 200);
  assert.equal((await c.iste('/js/app.js')).status, 200);
  assert.equal((await c.iste('/img/urun/luna-sarkit-1.svg')).status, 200);
  assert.match(await (await c.iste('/robots.txt')).text(), /Sitemap/);
  assert.match(await (await c.iste('/sitemap.xml')).text(), /\/urun\/kavun-koltuk/);
  const kotu = await c.iste('/css/..%2f..%2fpackage.json');
  assert.notEqual(kotu.status, 200);
});

// ---------------- sepet ve favori ----------------
test('sepet çerezle kalıcıdır: ekle, adet güncelle, stok sınırı, çıkar', async () => {
  const c = istemci();
  const ilk = await c.iste('/api/sepet');
  const urun = await (await ilk.json()).kalemler;
  assert.deepEqual(urun, []);

  // luna-sarkit-opal varyantı
  const v = db.prepare("SELECT id, stok FROM variants WHERE kod = 'luna-sarkit-opal'").get();
  const ekle = await jsonPost(c, '/api/sepet', { variantId: v.id, adet: 2 });
  assert.equal(ekle.status, 200);
  const ekleVeri = await ekle.json();
  assert.equal(ekleVeri.adetToplam, 2);
  assert.equal(ekleVeri.araToplam, 18900 * 2);

  // aynı çerezle yeni istek: sepet kalıcı
  const sepet = await (await c.iste('/api/sepet')).json();
  assert.equal(sepet.adetToplam, 2);

  // stoktan fazla adet reddedilir (2 adet stoklu varyant)
  const az = db.prepare("SELECT id FROM variants WHERE kod = 'kavun-kadife-terracotta'").get();
  assert.equal((await jsonPost(c, '/api/sepet', { variantId: az.id, adet: 2 })).status, 200);
  const fazla = await jsonPost(c, '/api/sepet', { variantId: az.id, adet: 1 });
  assert.equal(fazla.status, 409);
  assert.match((await fazla.json()).hata, /Stokta yalnızca/);
  await fetch(taban + `/api/sepet?variantId=${az.id}`, {
    method: 'DELETE',
    headers: { Cookie: [...c.kavanoz].map(([k, x]) => `${k}=${x}`).join('; ') },
  });
  assert.equal((await (await c.iste('/api/sepet')).json()).adetToplam, 2);

  // adet güncelle
  const guncelle = await fetch(taban + '/api/sepet', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: [...c.kavanoz].map(([k, x]) => `${k}=${x}`).join('; ') },
    body: JSON.stringify({ variantId: v.id, adet: 1 }),
  });
  assert.equal(guncelle.status, 200);
  assert.equal((await guncelle.json()).adetToplam, 1);

  // çıkar
  const sil = await fetch(taban + `/api/sepet?variantId=${v.id}`, {
    method: 'DELETE',
    headers: { Cookie: [...c.kavanoz].map(([k, x]) => `${k}=${x}`).join('; ') },
  });
  assert.equal((await sil.json()).adetToplam, 0);
});

test('tükenmiş varyant sepete eklenemez, başka originli istek reddedilir', async () => {
  const c = istemci();
  const tukendi = db.prepare("SELECT id FROM variants WHERE kod = 'terra-krem'").get();
  const r = await jsonPost(c, '/api/sepet', { variantId: tukendi.id, adet: 1 });
  assert.equal(r.status, 409);

  const disKaynak = await jsonPost(c, '/api/sepet', { variantId: 1, adet: 1 }, { Origin: 'https://kotu.example' });
  assert.equal(disKaynak.status, 403);
});

test('favori ekleme/çıkarma ve arama ucu çalışır', async () => {
  const c = istemci();
  const ekle = await (await jsonPost(c, '/api/favori', { slug: 'kavun-koltuk' })).json();
  assert.equal(ekle.favori, true);
  assert.equal(ekle.favoriSayisi, 1);
  const html = await (await c.iste('/favoriler')).text();
  assert.match(html, /Kavun Koltuk/);
  const cikar = await (await jsonPost(c, '/api/favori', { slug: 'kavun-koltuk' })).json();
  assert.equal(cikar.favori, false);

  const arama = await (await c.iste('/api/arama?q=vazo')).json();
  assert.equal(arama.sonuclar.length >= 1, true);
  assert.equal(arama.sonuclar[0].slug, 'toprak-vazo');
});

// ---------------- ödeme ve sipariş ----------------
test('ödeme: boş sepetle /odeme sepet sayfasına yönlendirir', async () => {
  const c = istemci();
  const r = await c.iste('/odeme');
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/sepet');
});

test('ödeme: geçersiz form 422 ile alan hatalarını döndürür ve sipariş oluşturmaz', async () => {
  const c = istemci();
  const v = db.prepare("SELECT id FROM variants WHERE kod = 'kase-krem'").get();
  await jsonPost(c, '/api/sepet', { variantId: v.id, adet: 1 });
  const oncekiSiparis = db.prepare('SELECT COUNT(*) AS n FROM orders').get().n;

  const r = await c.iste('/odeme', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ad_soyad: 'A', eposta: 'bozuk', telefon: '123', adres: 'kısa', ilce: '', sehir: '', posta_kodu: '123', kart_adi: 'x', kart_numarasi: '1111', son_ay: '1', son_yil: '2020', cvv: '1' }).toString(),
  });
  assert.equal(r.status, 422);
  const html = await r.text();
  assert.match(html, /Ad ve soyadınızı yazın/);
  assert.match(html, /Geçerli bir e-posta adresi yazın/);
  assert.match(html, /Kart numarası geçersiz/);
  assert.match(html, /Posta kodu 5 haneli olmalı/);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM orders').get().n, oncekiSiparis);
});

test('ödeme: reddedilen test kartı 402 döner, stok ve sepet değişmez', async () => {
  const c = istemci();
  const v = db.prepare("SELECT id, stok FROM variants WHERE kod = 'mumluk-sampanya'").get();
  await jsonPost(c, '/api/sepet', { variantId: v.id, adet: 1 });
  const r = await c.iste('/odeme', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...GECERLI_ADRES, ...KART_ONAY, kart_numarasi: '4000 0000 0000 0002' }).toString(),
  });
  assert.equal(r.status, 402);
  assert.match(await r.text(), /Yetersiz bakiye/);
  assert.equal(db.prepare('SELECT stok FROM variants WHERE id = ?').get(v.id).stok, v.stok);
  assert.equal((await (await c.iste('/api/sepet')).json()).adetToplam, 1);
});

test('uçtan uca: sepet → ödeme → sipariş → stok düşümü → sipariş sayfası', async () => {
  const c = istemci();
  const v = db.prepare("SELECT id, stok, fiyat FROM variants WHERE kod = 'kase-krem'").get();
  await jsonPost(c, '/api/sepet', { variantId: v.id, adet: 3 });
  // istemcinin gönderdiği sahte toplam alanı yok sayılmalı
  const r = await c.iste('/odeme', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...GECERLI_ADRES, ...KART_ONAY, toplam: '1', ara_toplam: '1' }).toString(),
  });
  assert.equal(r.status, 303);
  const konum = r.headers.get('location');
  assert.match(konum, /^\/siparis\/MIRA-\d{8}-[A-Z2-9]{4}\?t=[a-f0-9]+&yeni=1$/);

  const siparis = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 1').get();
  // 3 × 1.850 = 5.550 → 15.000 altı → standart kargo 149
  assert.equal(siparis.ara_toplam, 5550);
  assert.equal(siparis.teslimat_ucreti, 149);
  assert.equal(siparis.toplam, 5699);
  assert.equal(siparis.odeme_durumu, 'odendi_test');
  assert.equal(siparis.odeme_saglayici, 'test');
  assert.match(siparis.odeme_ref, /^TEST-MIRA-/);
  assert.equal(db.prepare('SELECT stok FROM variants WHERE id = ?').get(v.id).stok, v.stok - 3);

  // sepet boşaldı
  assert.equal((await (await c.iste('/api/sepet')).json()).adetToplam, 0);

  // sipariş sayfası token ile açılır
  const sayfa = await c.iste(konum);
  assert.equal(sayfa.status, 200);
  const html = await sayfa.text();
  assert.match(html, /Teşekkürler/);
  assert.match(html, new RegExp(siparis.kod));
  assert.match(html, /Test ödeme ile onaylandı/);
  assert.match(html, /gerçek bir tahsilat yapılmadı/);
  assert.match(html, /5\.699 ₺/);

  // yanlış/yok token ile erişilemez
  assert.equal((await c.iste(`/siparis/${siparis.kod}`)).status, 404);
  assert.equal((await c.iste(`/siparis/${siparis.kod}?t=yanlis`)).status, 404);
});

test('15.000 ₺ üzeri siparişte standart teslimat ücretsizdir', async () => {
  const c = istemci();
  const v = db.prepare("SELECT id, fiyat FROM variants WHERE kod = 'kavun-boucle-krem'").get();
  await jsonPost(c, '/api/sepet', { variantId: v.id, adet: 1 });
  const r = await c.iste('/odeme', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...GECERLI_ADRES, ...KART_ONAY }).toString(),
  });
  assert.equal(r.status, 303);
  const siparis = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 1').get();
  assert.equal(siparis.teslimat_ucreti, 0);
  assert.equal(siparis.toplam, v.fiyat);

  // ekspres seçilirse 449 eklenir
  await jsonPost(c, '/api/sepet', { variantId: v.id, adet: 1 });
  const r2 = await c.iste('/odeme', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...GECERLI_ADRES, ...KART_ONAY, teslimat: 'ekspres' }).toString(),
  });
  assert.equal(r2.status, 303);
  const s2 = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 1').get();
  assert.equal(s2.teslimat_ucreti, 449);
  assert.equal(s2.toplam, v.fiyat + 449);
});

// ---------------- yönetim paneli ----------------
test('yönetim: yetkisiz erişim girişe düşer, yanlış parola 401, doğru parola paneli açar', async () => {
  const c = istemci();
  const giris = await (await c.iste('/yonetim')).text();
  assert.match(giris, /Yönetici parolası/);

  const yanlis = await c.iste('/yonetim/giris', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ parola: 'yanlis' }).toString(),
  });
  assert.equal(yanlis.status, 401);

  // yetkisiz durum güncelleme denemesi
  const yetkisiz = await c.iste('/yonetim/siparis/MIRA-X/durum', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ durum: 'kargoda' }).toString(),
  });
  assert.equal(yetkisiz.status, 303);
  assert.equal(yetkisiz.headers.get('location'), '/yonetim');

  const dogru = await c.iste('/yonetim/giris', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ parola: PAROLA }).toString(),
  });
  assert.equal(dogru.status, 303);
  assert.equal(dogru.headers.get('location'), '/yonetim');

  const panel = await c.iste('/yonetim');
  assert.equal(panel.status, 200);
  const html = await panel.text();
  assert.match(html, /Siparişler/);
  assert.match(html, /MIRA-\d{8}-/);
  assert.match(html, /Stok durumu/);
});

test('yönetim: sipariş durumu güncellenir, geçersiz durum yok sayılır, müşteri sayfasına yansır', async () => {
  const c = istemci();
  await c.iste('/yonetim/giris', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ parola: PAROLA }).toString(),
  });
  const siparis = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 1').get();

  const g = await c.iste(`/yonetim/siparis/${siparis.kod}/durum`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ durum: 'kargoda' }).toString(),
  });
  assert.equal(g.status, 303);
  assert.equal(db.prepare('SELECT durum FROM orders WHERE id = ?').get(siparis.id).durum, 'kargoda');

  await c.iste(`/yonetim/siparis/${siparis.kod}/durum`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ durum: 'saçmalık' }).toString(),
  });
  assert.equal(db.prepare('SELECT durum FROM orders WHERE id = ?').get(siparis.id).durum, 'kargoda');

  // yönetici, token olmadan da müşteri görünümünü açabilir
  const musteri = await c.iste(`/siparis/${siparis.kod}`);
  assert.equal(musteri.status, 200);
  assert.match(await musteri.text(), /Kargoda/);

  // çıkış sonrası oturum kapanır
  const cikis = await c.iste('/yonetim/cikis', { method: 'POST' });
  assert.equal(cikis.status, 303);
  assert.match(await (await c.iste('/yonetim')).text(), /Yönetici parolası/);
});

test('bülten aboneliği e-posta doğrular ve kaydeder', async () => {
  const c = istemci();
  const kotu = await jsonPost(c, '/api/abone', { eposta: 'gecersiz' });
  assert.equal(kotu.status, 422);
  const iyi = await jsonPost(c, '/api/abone', { eposta: 'Okur@Example.com ' });
  assert.equal(iyi.status, 200);
  assert.equal(db.prepare('SELECT eposta FROM subscribers WHERE eposta = ?').get('okur@example.com').eposta, 'okur@example.com');
  // form gönderimi (JS'siz) yönlendirir
  const form = await c.iste('/api/abone', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ eposta: 'ikinci@example.com' }).toString(),
  });
  assert.equal(form.status, 303);
  assert.equal(form.headers.get('location'), '/?bulten=ok#bulten');
});
