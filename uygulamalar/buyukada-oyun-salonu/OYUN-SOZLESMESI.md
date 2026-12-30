# Büyükada Oyun Salonu — Oyun Sözleşmesi

Bu belge üç oyunun da uyduğu ortak kuraldır. Salon sunucusu, giriş sayfası ve ustabaşının testleri bu sözleşmeye güvenir.

## 1. Yer ve teslim

| Oyun | Klasör | `oyun` kimliği |
|---|---|---|
| Vapur | `vapur/` | `vapur` |
| Martı | `marti/` | `marti` |
| Âşıklar Tepesi | `asiklar/` | `asiklar` |

- Teslim edilecek tek dosya: `<klasör>/index.html`.
- Başka klasöre yazma. Testler `<klasör>/test/` altında durur, geçici dosyalar iş bitince silinir.
- Tek HTML dosyası: bütün CSS, JS, çizim (canvas/SVG), ses (WebAudio) dosyanın içinde. Görsel gerekirse data: URI ya da canvas ile.
- **İnternetsiz çalışır**: dış bağlantı yok — CDN, uzak script, uzak font, uzak görsel, uzak `fetch`/`import` yok (tek istisna: aşağıdaki `/api/skor`, o da aynı salon sunucusuna gider).
- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` olur; sayfa telefon dikeyinde de masaüstünde de taşmadan oynanır (genişlik 360px'ten 1920px'e).
- Dil Türkçe, yazılar düzgün Türkçe harfli (`Âşıklar Tepesi`, `martı`, `iskelesi`...). Arayüzde başkasına gidecek metinlerde argo/küfür yok.

## 2. Kontroller

- **Klavye**: yön tuşları ve/veya WASD, `Enter`/`Boşluk` başlatır ve tekrar oynatır (en az bir eksen oyunun ihtiyacına göre; ekranda tuşlar yazılı gösterilir).
- **Parmak (dokunmatik)**: ekranın üstünde en az 44×44 px dokunma alanları (basılı tutma da desteklenir, `pointerdown/pointerup/pointercancel`, `touch-action: none`). Parmakla oynamak klavyeyle oynamakla aynı derecede mümkün olmalı; sadece klavye olmaz.
- **Fare** de çalışsın (pointer olayları yeterli).
- Oyun kendi döngüsünü `requestAnimationFrame` ile çevirir; sekme arka plana geçince kendiliğinden durur/duraklar.

## 3. Akış

- Açılış ekranı: oyunun adı (tek satır), tek cümle nasıl oynanacağı, tuş/dokunma ipucu, büyük **Başla** düğmesi.
- Oyun sırasında skor ekranda görünür.
- Tur bitince sonuç ekranı: **son skor**, kısa bir değerlendirme, **Tekrar oyna** düğmesi. Tur bitişi oyuna özgü bir koşulla olur (batma/çarpma/hak bitmesi/süre dolması...); sonsuz oyun olsa bile mutlaka bir bitiş koşulu tanımla ki skor salona bildirilsin.
- Skor: tam sayı, 0 veya üstü (`Math.max(0, Math.round(x))`).

## 4. Skoru salona bildirme (AYNI BİÇİM — değiştirme)

Oyun, tur bitince skoru **bir kez** bildirir. Salon sayfası oyunu iframe içinde açar ve oyuncu adını `localStorage` anahtarı `buyukada_oyuncu` ile paylaşır (aynı köken). Oyun dosyası doğrudan açıldığında da çalışsın diye:

```js
const OYUN_ID = "vapur"; // marti | asiklar

function skorBildir(skor) {
  skor = Math.max(0, Math.round(Number(skor) || 0));
  let oyuncu = "";
  try { oyuncu = (localStorage.getItem("buyukada_oyuncu") || "").trim().slice(0, 24); } catch (e) {}
  const yedekYol = () => { try { window.parent.postMessage({ tip: "buyukada-skor", oyun: OYUN_ID, skor, oyuncu }, "*"); } catch (e) {} };
  if (location.protocol === "http:" || location.protocol === "https:") {
    fetch("/api/skor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ oyun: OYUN_ID, oyuncu, skor })
    }).then(r => { if (!r.ok) yedekYol(); }).catch(yedekYol);
  } else {
    yedekYol(); // file:// ile açıldıysa salon sayfası aracılığıyla gönderir
  }
}
```

- Sunucu cevabı: `201 { ok: true, skor: { id, oyun, oyuncu, skor, zaman } }`.
- Sonuç ekranında bildirimin durumu yazılı olsun: "Skor salona bildirildi" ya da "Skor salona ulaşmadı" + tekrar dene düğmesi (aynı skoru yeniden `skorBildir` eder).
- Aynı tur için `skorBildir` iki kez çağrılmaz (tekrar dene istisna).

## 5. Test kancası (ustabaşı ölçüm için kullanır — silme)

```js
window.__buyukada = {
  surum: 1,
  durum() { return "hazir" | "oyunda" | "bitti"; },
  skor() { return 0; },      // o anki/güncel skor (tam sayı)
  basla() { /* Başla düğmesiyle aynı şey */ },
  bitir() { /* turu şimdi bitir: bitiş ekranı + skorBildir, aynen doğal bitiş gibi */ }
};
```

## 6. Test ve doğrulama

- `<klasör>/test/oyun.test.js`, `node --test` ile yeşil olmalı. En azından: tek dosyada dış `http(s)://` kaynağı yok; viewport meta var; `OYUN_ID`, `/api/skor`, `buyukada-skor`, `__buyukada` var; satır içi script sözdizimi `node --check` ile geçerli (script çıkarılıp kontrol edilir); dokunma ve klavye dinleyicileri var.
- Kendi tarayıcı testini yapacaksan sabit ve ÇAKIŞMAYAN bir port kullan (vapur 8137, martı 8138, asiklar 8139) ve **işin bitince servisi durdur**; salon sunucusu üç oyunu `http://localhost:4173/<klasör>/` adresinden kendisi sunacak.
- İş bitince özet: ne yaptın, oyunun mekaniği, skor bildirimi denendi mi, test sonucu, açık kalan ne var.
