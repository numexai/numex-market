@echo off
chcp 65001 >nul & powershell -NoProfile -ExecutionPolicy Bypass -Command "$k = [IO.File]::ReadAllText('%~f0', [Text.Encoding]::UTF8) -split '\r?\n', 5; try { & ([ScriptBlock]::Create($k[4])) } catch { Write-Host ''; Write-Host ('  KURULUM HATASI: ' + $_.Exception.Message) -ForegroundColor Red; exit 1 }"
if errorlevel 1 pause
exit /b
# Raf Etiketi kurulum betigi. Otomatik uretilmistir: arac/kurulum-uret.js
$ErrorActionPreference = 'Stop'
$hedef = $env:RAF_KUR_HEDEF
$testKipi = $false
if ($hedef) { $testKipi = $true } else { $hedef = Join-Path $env:LOCALAPPDATA 'RafEtiketi' }
Write-Host ''
Write-Host '  Raf Etiketi kuruluyor...'
if (-not (Test-Path -LiteralPath $hedef)) { New-Item -ItemType Directory -Path $hedef -Force | Out-Null }
$utf8 = New-Object System.Text.UTF8Encoding -ArgumentList $false
function Yaz([string]$goreli, [string]$icerik) {
  $yol = Join-Path $hedef $goreli
  $ust = Split-Path -Parent $yol
  if (-not (Test-Path -LiteralPath $ust)) { New-Item -ItemType Directory -Path $ust -Force | Out-Null }
  [IO.File]::WriteAllText($yol, $icerik, $utf8)
}

Yaz 'index.html' @'
<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Raf Etiketi — Mahalle Marketi</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect width='24' height='24' rx='5' fill='%231f5c3a'/%3E%3Cpath d='M5 12V6h6l7 7-6 6-7-7z' fill='none' stroke='%23fff' stroke-width='1.8' stroke-linejoin='round'/%3E%3C/svg%3E">
<link rel="stylesheet" href="app/style.css">
</head>
<body>
<div class="uygulama">
  <header class="ust">
    <div class="marka">
      <div class="marka-ikon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 12V4h8l9 9-8 8-9-9z"/><circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none"/></svg>
      </div>
      <div>
        <h1>Raf Etiketi</h1>
        <p class="alt-yazi">Ürün ekle, fiyatı değişeni gör, A4 kâğıda dizip yazdır</p>
      </div>
    </div>
    <div class="araclar">
      <button type="button" class="btn btn-soluk" id="btn-yedek" title="Ürün listesini dosyaya kaydet">Yedek al</button>
      <button type="button" class="btn btn-soluk" id="btn-geri-yukle" title="Daha önce alınan yedek dosyasını geri yükle">Yedekten yükle</button>
      <input type="file" id="dosya-girdi" accept=".json,application/json" hidden>
    </div>
  </header>

  <nav class="sekmeler" role="tablist" aria-label="Bölümler">
    <button type="button" class="sekme" role="tab" data-sekme="urunler">Ürünler <span class="rozet" id="sayi-urun">0</span></button>
    <button type="button" class="sekme" role="tab" data-sekme="degisenler">Fiyatı Değişenler <span class="rozet rozet-uyari bos" id="sayi-degisen">0</span></button>
    <button type="button" class="sekme" role="tab" data-sekme="kagit">A4 Etiket Kâğıdı <span class="rozet" id="sayi-secili">0</span></button>
  </nav>

  <main>
    <section class="panel" id="panel-urunler" role="tabpanel">
      <div class="arac-cubugu">
        <input id="arama" class="girdi arama" type="search" placeholder="Ürün ara (ad veya barkod)" autocomplete="off" aria-label="Ürün ara">
        <button type="button" class="btn btn-ana btn-buyuk" id="btn-yeni">+ Yeni Ürün Ekle</button>
      </div>
      <div id="urun-listesi" class="liste"></div>
    </section>

    <section class="panel gizli" id="panel-degisenler" role="tabpanel">
      <p class="bilgi-serit">Fiyatını değiştirdiğin ürünler burada durur. Etiketini kâğıda ekleyip yazdır; yeni etiketi rafa astıktan sonra <strong>“Etiketi astım”</strong> düğmesine bas.</p>
      <div class="arac-cubugu">
        <button type="button" class="btn btn-cizgi" id="btn-tumunu-ekle">Hepsini etikete ekle</button>
      </div>
      <div id="degisen-listesi" class="liste"></div>
    </section>

    <section class="panel gizli" id="panel-kagit" role="tabpanel">
      <div class="kagit-ust">
        <div id="kagit-ozet" class="ozet"></div>
        <div class="kagit-dugmeler">
          <button type="button" class="btn btn-soluk" id="btn-secim-temizle">Seçimi temizle</button>
          <button type="button" class="btn btn-ana btn-buyuk" id="btn-yazdir">Yazdır</button>
        </div>
      </div>
      <div id="kagit-onizleme" class="kagit-onizleme"></div>
    </section>
  </main>
</div>

<!-- Ürün ekleme / düzenleme penceresi -->
<div class="perde gizli" id="form-perde">
  <div class="pencere" role="dialog" aria-modal="true" aria-labelledby="form-baslik">
    <header class="pencere-ust">
      <h2 id="form-baslik">Yeni Ürün</h2>
      <button type="button" class="btn btn-soluk" id="form-kapat">Kapat</button>
    </header>
    <div class="pencere-govde">
      <form id="urun-formu" novalidate autocomplete="off">
        <label class="alan">
          <span>Ürün adı</span>
          <input id="f-ad" type="text" placeholder="Örnek: Tam Yağlı Süt" maxlength="60" autocomplete="off">
        </label>
        <div class="alan-ikili">
          <label class="alan">
            <span>Fiyat (₺)</span>
            <input id="f-fiyat" type="text" inputmode="decimal" placeholder="45,00 ya da 1.250" autocomplete="off">
          </label>
          <label class="alan">
            <span>Gramaj (gram) <em>boş bırakılabilir</em></span>
            <input id="f-gram" type="text" inputmode="numeric" placeholder="500" autocomplete="off">
          </label>
        </div>
        <label class="alan">
          <span>Barkod <em>(varsa 13 haneli numara)</em></span>
          <input id="f-barkod" type="text" inputmode="numeric" placeholder="8690000000000" maxlength="13" autocomplete="off">
        </label>

        <div class="onizleme-kutu">
          <span class="kucuk-baslik">Etiket önizleme</span>
          <div id="form-onizleme" class="onizleme-alani"></div>
        </div>
        <p id="form-not" class="form-not" aria-live="polite"></p>
        <p id="form-uyari" class="form-uyari" role="alert"></p>

        <div class="form-dugmeler">
          <button type="submit" class="btn btn-ana btn-buyuk" id="form-kaydet">Kaydet</button>
          <button type="button" class="btn btn-soluk btn-buyuk" id="form-vazgec">Vazgeç</button>
          <button type="button" class="btn btn-tehlike gizli" id="form-sil">Ürünü sil</button>
        </div>
      </form>
    </div>
  </div>
</div>

<div id="bildirim" class="bildirim" role="status" aria-live="polite"></div>
<div id="yazdirma-alani" aria-hidden="true"></div>

<script src="app/core.js"></script>
<script src="app/app.js"></script>
</body>
</html>

'@

Yaz 'app/style.css' @'
/* Raf Etiketi — arayüz stili
   Palet: sıcak krem zemin, koyu yeşil tek vurgu, turuncu yalnız "fiyat değişti" durumu için. */
:root {
  --zemin: #f4eee0;
  --kart: #fffdf7;
  --murekkep: #22271d;
  --ikincil: #6b6555;
  --yesil: #1f5c3a;
  --yesil-koyu: #164630;
  --yesil-acik: #dcebe0;
  --uyari: #a0491a;
  --uyari-acik: #fbeadf;
  --cizgi: #d9d0ba;
  --cizgi-koyu: #b3a88d;
  --golge: 0 1px 2px rgba(34, 39, 29, .08), 0 6px 18px rgba(34, 39, 29, .06);
  --yaricap: 14px;
  --yazi: "Segoe UI", "Segoe UI Variable", system-ui, -apple-system, sans-serif;
  --sayi: "Segoe UI", "Segoe UI Variable", system-ui, sans-serif;
}

* { box-sizing: border-box; }
html { font-size: 17px; }
body {
  margin: 0;
  font-family: var(--yazi);
  background: var(--zemin);
  color: var(--murekkep);
  line-height: 1.45;
  -webkit-font-smoothing: antialiased;
}
.gizli { display: none !important; }
button, input { font-family: inherit; }

.uygulama { max-width: 1140px; margin: 0 auto; padding: 18px clamp(14px, 3vw, 28px) 70px; }

/* ---------- Üst başlık ---------- */
.ust { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; padding: 4px 0 16px; }
.marka { display: flex; align-items: center; gap: 14px; }
.marka-ikon { width: 52px; height: 52px; border-radius: 14px; background: var(--yesil); color: #fff; display: flex; align-items: center; justify-content: center; flex: none; }
.marka-ikon svg { width: 30px; height: 30px; }
h1 { font-size: clamp(1.35rem, 1.1rem + 1vw, 1.65rem); margin: 0; letter-spacing: -0.01em; }
.alt-yazi { margin: 2px 0 0; color: var(--ikincil); font-size: .95rem; }
.araclar { display: flex; gap: 8px; flex-wrap: wrap; }

/* ---------- Sekmeler ---------- */
.sekmeler { display: flex; gap: 6px; background: #e9e1cd; padding: 6px; border-radius: 16px; flex-wrap: wrap; }
.sekme {
  flex: 1 1 auto; min-height: 54px; border: 0; background: transparent; border-radius: 11px;
  padding: 10px 16px; font-weight: 600; font-size: clamp(.95rem, .9rem + .25vw, 1.05rem);
  color: var(--ikincil); cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 10px;
  transition: background .15s, color .15s;
}
.sekme:hover { color: var(--murekkep); background: rgba(255, 253, 247, .55); }
.sekme:focus-visible { outline: 3px solid var(--yesil-acik); outline-offset: 1px; }
.sekme.secili { background: var(--kart); color: var(--murekkep); box-shadow: var(--golge); }
.sekme.dikkat:not(.secili) { color: var(--uyari); }
.rozet { min-width: 26px; padding: 1px 8px; border-radius: 999px; background: var(--yesil-acik); color: var(--yesil-koyu); font-size: .85rem; font-weight: 700; text-align: center; font-variant-numeric: tabular-nums; }
.sekme.secili .rozet { background: var(--yesil); color: #fff; }
.rozet-uyari:not(.bos) { background: var(--uyari); color: #fff; }
.sekme.secili .rozet-uyari:not(.bos) { background: var(--uyari); color: #fff; }
.rozet.bos { display: none; }

/* ---------- Panel ve düğmeler ---------- */
.panel { margin-top: 18px; }
.arac-cubugu { display: flex; gap: 12px; margin-bottom: 14px; flex-wrap: wrap; }
.girdi {
  font: inherit; font-size: 1.05rem; padding: 12px 16px; border-radius: 12px;
  border: 1.5px solid var(--cizgi-koyu); background: var(--kart); color: var(--murekkep); min-height: 52px;
}
.girdi:focus { outline: 3px solid var(--yesil-acik); border-color: var(--yesil); }
.arama { flex: 1 1 260px; }

.btn {
  font: inherit; font-weight: 600; font-size: 1rem; border-radius: 12px; min-height: 48px; padding: 10px 18px;
  cursor: pointer; border: 1.5px solid transparent; display: inline-flex; align-items: center; justify-content: center;
  gap: 8px; white-space: nowrap; transition: background .15s, border-color .15s, color .15s;
}
.btn:focus-visible { outline: 3px solid var(--yesil-acik); outline-offset: 2px; }
.btn-ana { background: var(--yesil); color: #fff; }
.btn-ana:hover { background: var(--yesil-koyu); }
.btn-ana:disabled { background: #aeb9af; cursor: not-allowed; }
.btn-soluk { background: transparent; color: var(--murekkep); border-color: var(--cizgi-koyu); }
.btn-soluk:hover { background: var(--kart); }
.btn-cizgi { background: var(--kart); color: var(--murekkep); border-color: var(--cizgi-koyu); }
.btn-cizgi:hover { border-color: var(--yesil); color: var(--yesil-koyu); }
.btn-tehlike { background: transparent; color: #9c2f1c; border-color: #ddb4a8; }
.btn-tehlike:hover { background: #f9e4de; }
.btn-buyuk { min-height: 58px; font-size: 1.1rem; padding: 12px 26px; }

/* ---------- Ürün listesi ---------- */
.liste { display: flex; flex-direction: column; gap: 10px; }
.urun-kart {
  display: grid; grid-template-columns: 132px minmax(0, 1fr) auto auto; gap: 16px; align-items: center;
  background: var(--kart); border: 1.5px solid var(--cizgi); border-radius: var(--yaricap); padding: 12px 16px; cursor: pointer;
}
.urun-kart:hover { border-color: var(--cizgi-koyu); }
.urun-kart:focus-visible { outline: 3px solid var(--yesil-acik); outline-offset: 1px; }
.urun-kart.secili { border-color: var(--yesil); background: #f3f8f3; }
.secim { display: flex; align-items: center; gap: 10px; cursor: pointer; user-select: none; font-weight: 600; color: var(--ikincil); min-height: 44px; font-size: .95rem; }
.secim input { width: 26px; height: 26px; accent-color: var(--yesil); cursor: pointer; margin: 0; flex: none; }
.urun-kart.secili .secim { color: var(--yesil-koyu); }
.urun-ad { font-weight: 700; font-size: 1.08rem; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.urun-alt { color: var(--ikincil); font-size: .92rem; margin-top: 2px; }
.urun-fiyat { font-size: 1.3rem; font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }
.etiket-degisti { font-size: .78rem; font-weight: 700; background: var(--uyari-acik); color: var(--uyari); padding: 2px 10px; border-radius: 999px; white-space: nowrap; }

.bos-durum { background: var(--kart); border: 1.5px dashed var(--cizgi-koyu); border-radius: var(--yaricap); padding: 30px 24px; text-align: center; color: var(--ikincil); }
.bos-durum strong { display: block; color: var(--murekkep); font-size: 1.12rem; margin-bottom: 4px; }

/* ---------- Fiyatı değişenler ---------- */
.bilgi-serit { background: var(--uyari-acik); color: #6e3210; border-radius: 12px; padding: 12px 16px; margin: 0 0 14px; font-size: .98rem; }
.degisen-kart {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 16px; align-items: center;
  background: var(--kart); border: 1.5px solid var(--cizgi); border-left: 5px solid var(--uyari); border-radius: var(--yaricap); padding: 16px;
}
.degisen-kart.secili { border-color: var(--yesil); border-left-color: var(--uyari); background: #f3f8f3; }
.degisim { display: flex; align-items: baseline; gap: 10px; margin-top: 6px; font-variant-numeric: tabular-nums; flex-wrap: wrap; }
.eski { color: var(--ikincil); text-decoration: line-through; font-size: 1.05rem; }
.ok { color: var(--ikincil); }
.yeni { font-size: 1.35rem; font-weight: 800; }
.kart-dugmeler { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.kucuk-not { color: var(--ikincil); font-size: .88rem; margin-top: 4px; }

/* ---------- A4 kâğıt ---------- */
.kagit-ust { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; margin-bottom: 16px; }
.ozet { font-weight: 600; font-size: 1.02rem; }
.kagit-dugmeler { display: flex; gap: 10px; flex-wrap: wrap; }
.kagit-onizleme {
  background: #e4dcc8; border-radius: 16px; padding: 22px; display: flex; flex-direction: column;
  align-items: center; gap: 22px; overflow: auto;
}

/* A4 etiket sayfası: 65×38 mm etiket, 3 sütun × 7 satır = 21 etiket */
.etiket-sayfasi {
  width: 210mm; height: 297mm; padding: 5mm; background: #fff; flex: none;
  display: grid; grid-template-columns: repeat(3, 65mm); grid-auto-rows: 38mm; gap: 1.5mm;
  align-content: start; justify-content: center;
  box-shadow: 0 2px 10px rgba(34, 39, 29, .18);
}

/* ---------- Etiket (ekran önizlemesi ve baskı aynı) ---------- */
.etiket {
  width: 65mm; height: 38mm; background: #fff; color: #111;
  padding: 2mm 2.5mm 1.5mm; display: flex; flex-direction: column; overflow: hidden;
  border: 0.25mm dashed #b3a88d;
  font-family: var(--yazi);
}
.etiket-ad {
  font-size: 10pt; font-weight: 700; line-height: 1.12; height: 7.8mm; overflow: hidden;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; text-overflow: ellipsis;
}
.etiket-orta { display: flex; justify-content: space-between; align-items: baseline; gap: 2mm; margin-top: .3mm; }
.etiket-fiyat { font-size: 23pt; font-weight: 800; line-height: 1; letter-spacing: -0.4pt; white-space: nowrap; font-variant-numeric: tabular-nums; }
.etiket-gram { font-size: 9pt; font-weight: 600; color: #333; white-space: nowrap; }
.etiket-kilo { font-size: 8.5pt; font-weight: 600; color: #222; margin-top: .7mm; height: 3.6mm; white-space: nowrap; }
.etiket-barkod { margin-top: auto; height: 11.4mm; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; }
.barkod-svg { width: 46mm; height: 8.2mm; fill: #000; display: block; }
.barkod-rakam { font-size: 7pt; letter-spacing: .5pt; line-height: 1.15; font-family: Consolas, "Courier New", monospace; margin-top: .3mm; }

/* ---------- Ürün formu penceresi ---------- */
.perde { position: fixed; inset: 0; background: rgba(30, 28, 20, .52); display: flex; align-items: flex-start; justify-content: center; padding: 24px 14px; overflow-y: auto; z-index: 50; }
.pencere { background: var(--kart); width: min(780px, 100%); border-radius: 18px; box-shadow: 0 20px 60px rgba(0, 0, 0, .3); }
.pencere-ust { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 18px 22px 0; }
.pencere-ust h2 { margin: 0; font-size: 1.3rem; }
.pencere-govde { padding: 14px 22px 22px; }
.alan { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; flex: 1; min-width: 0; }
.alan > span { font-weight: 600; font-size: .95rem; }
.alan em { font-style: normal; font-weight: 400; color: var(--ikincil); font-size: .88rem; }
.alan input {
  font: inherit; font-size: 1.15rem; padding: 12px 14px; border-radius: 12px; border: 1.5px solid var(--cizgi-koyu);
  background: #fff; color: var(--murekkep); min-height: 54px; width: 100%;
}
.alan input:focus { outline: 3px solid var(--yesil-acik); border-color: var(--yesil); }
.alan-ikili { display: flex; gap: 14px; flex-wrap: wrap; }
.alan-ikili .alan { flex: 1 1 160px; }
.onizleme-kutu { margin: 4px 0 10px; }
.kucuk-baslik { display: block; font-size: .82rem; font-weight: 700; color: var(--ikincil); margin-bottom: 8px; text-transform: uppercase; letter-spacing: .05em; }
.onizleme-alani { display: flex; justify-content: center; background: #e4dcc8; border-radius: 12px; padding: 16px; overflow: auto; }
.onizleme-alani .etiket { box-shadow: 0 2px 8px rgba(34, 39, 29, .15); }
.form-not { font-size: .95rem; color: var(--ikincil); margin: 0 0 6px; min-height: 1.2em; }
.form-uyari { color: #9c2f1c; font-weight: 600; margin: 0 0 12px; min-height: 1.2em; }
.form-uyari:empty, .form-not:empty { min-height: 0; margin: 0; }
.form-dugmeler { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 12px; }
.form-dugmeler #form-sil { margin-left: auto; }

/* ---------- Bildirim ---------- */
.bildirim {
  position: fixed; left: 50%; bottom: 26px; transform: translate(-50%, 20px); background: #22271d; color: #fff;
  padding: 12px 20px; border-radius: 12px; font-weight: 600; opacity: 0; pointer-events: none; transition: opacity .25s, transform .25s;
  z-index: 80; max-width: min(660px, 92vw); text-align: center;
}
.bildirim.acik { opacity: 1; transform: translate(-50%, 0); }

/* ---------- Yazdırma ---------- */
#yazdirma-alani { display: none; }
@media print {
  @page { size: A4; margin: 0; }
  html, body { background: #fff !important; }
  body > *:not(#yazdirma-alani) { display: none !important; }
  #yazdirma-alani { display: block !important; }
  .etiket-sayfasi {
    width: 210mm; height: auto; box-shadow: none; padding: 5mm;
    page-break-after: always; break-after: page;
  }
  .etiket-sayfasi:last-child { page-break-after: auto; break-after: auto; }
  .etiket { border: 0.25mm solid #bdbdbd; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}

/* ---------- Dar ekran (dizüstü 1024 vb.) ---------- */
@media (max-width: 860px) {
  .urun-kart { grid-template-columns: 120px minmax(0, 1fr) auto; }
  .urun-kart .btn-cizgi { grid-column: 3; }
  .degisen-kart { grid-template-columns: 1fr; }
  .kart-dugmeler { justify-content: flex-start; }
}

'@

Yaz 'app/core.js' @'
/* Raf Etiketi — çekirdek mantık.
   Aynı dosya hem tarayıcıda (window.RafCore) hem Node testlerinde (module.exports) çalışır. */
(function (kok) {
  'use strict';

  // A4 sayfa düzeni: 65×38 mm etiket, 3 sütun × 7 satır = 21 etiket/sayfa.
  var ETIKET = {
    enMm: 65, boyMm: 38,
    sayfaEnMm: 210, sayfaBoyMm: 297,
    kenarMm: 5, aralikMm: 1.5,
    sutun: 3, satir: 7
  };
  var SAYFA_BASI = ETIKET.sutun * ETIKET.satir; // 21

  function yuvarla(x, basamak) {
    var k = Math.pow(10, basamak || 0);
    return Math.round((x + Number.EPSILON) * k) / k;
  }

  // NUMEX-DÜZELTME (2026-12-26): sayiyaCevir, virgül yokken noktayı her zaman ondalık sayıyordu; Türkçe yazımda '1.250' bin iki yüz elli demekken 1,25 kaydediliyordu. Virgülsüz binlik biçim (1.250, 12.500, 1.250.000) artık binlik sayılıyor; 45.50 ve 0.250 ondalık kalıyor.
  // "45,50" / "45.50" / "1.234,56" / "1.250" / "1.250.000" → sayı; bozuksa NaN
  function sayiyaCevir(deger) {
    if (typeof deger === 'number') return isFinite(deger) ? deger : NaN;
    if (deger === null || deger === undefined) return NaN;
    var s = String(deger).trim().replace(/\s/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') !== -1) {
      // virgül varsa ondalık virgüldür, noktalar binlik ayırıcıdır: 1.234,56
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
      // virgül yok ve "1.250" / "12.500" / "1.250.000" biçimindeyse nokta binlik ayırıcıdır
      s = s.replace(/\./g, '');
    }
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    return parseFloat(s);
  }

  // 1234.5 → "1.234,50"
  function paraYaz(x) {
    if (x === null || x === undefined || !isFinite(x)) return '';
    var neg = x < 0;
    x = Math.abs(x);
    var p = x.toFixed(2).split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + p[0] + ',' + p[1];
  }

  function fiyatYaz(x) {
    if (x === null || x === undefined || !isFinite(x)) return '';
    return paraYaz(x) + ' ₺';
  }

  // Kilo fiyatı = fiyat / (gram / 1000). Geçersiz girişte null.
  function kiloFiyati(fiyat, gram) {
    if (!(fiyat > 0) || !(gram > 0)) return null;
    return yuvarla(fiyat * 1000 / gram, 2);
  }

  // 500 → "500 g", 1000 → "1 kg", 1500 → "1,5 kg"
  function gramYaz(gram) {
    if (!(gram > 0)) return '';
    if (gram >= 1000) {
      var s = yuvarla(gram / 1000, 3).toFixed(3).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
      return s + ' kg';
    }
    return yuvarla(gram, 2).toString().replace('.', ',') + ' g';
  }

  function barkodTemizle(v) {
    return String(v === null || v === undefined ? '' : v).replace(/\D/g, '');
  }

  // ---- EAN-13 ----
  var L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  var G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  var R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
  var PARITE = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

  function ean13KontrolRakami(ilk12) {
    ilk12 = barkodTemizle(ilk12);
    if (ilk12.length !== 12) return null;
    var t = 0;
    for (var i = 0; i < 12; i++) t += (+ilk12[i]) * (i % 2 === 0 ? 1 : 3);
    return (10 - (t % 10)) % 10;
  }

  function ean13GecerliMi(kod) {
    kod = barkodTemizle(kod);
    if (kod.length !== 13) return false;
    // NUMEX-DÜZELTME (2026-12-26): ean13GecerliMi, 13 haneli kodun tamamını 12 hane bekleyen kontrol hesabına veriyordu; kontrol rakamı null dönüp tüm geçerli barkodlar reddediliyordu. İlk 12 hane gönderiliyor.
    return ean13KontrolRakami(kod.slice(0, 12)) === +kod[12];
  }

  // 13 haneli geçerli EAN-13 → 95 karakterlik '1'/'0' modül dizisi; geçersizse null
  function ean13Modulleri(kod) {
    kod = barkodTemizle(kod);
    if (!ean13GecerliMi(kod)) return null;
    var p = PARITE[+kod[0]];
    var out = '101';
    for (var i = 1; i <= 6; i++) out += (p[i - 1] === 'L' ? L : G)[+kod[i]];
    out += '01010';
    for (var j = 7; j <= 12; j++) out += R[+kod[j]];
    out += '101';
    return out;
  }

  // Barkodu SVG olarak çizer (vektör: yazıcıda keskin). Geçersizse ''.
  function ean13Svg(kod, yukseklik) {
    var m = ean13Modulleri(kod);
    if (!m) return '';
    var h = yukseklik || 40;
    var parcalar = [];
    var i = 0;
    while (i < 95) {
      if (m[i] === '1') {
        var j = i;
        while (j < 95 && m[j] === '1') j++;
        parcalar.push('<rect x="' + i + '" y="0" width="' + (j - i) + '" height="' + h + '"/>');
        i = j;
      } else {
        i++;
      }
    }
    kod = barkodTemizle(kod);
    return '<svg class="barkod-svg" viewBox="-9 0 113 ' + h + '" preserveAspectRatio="none" role="img" aria-label="Barkod ' + kod + '">' +
      parcalar.join('') + '</svg>';
  }

  // ---- Fiyat değişimi ----
  function fiyatAyniMi(a, b) {
    return yuvarla(a, 2) === yuvarla(b, 2);
  }

  // Ürünün fiyatını günceller. Fiyat değiştiyse eski fiyatı saklar ve 'degisti' işaretler.
  // Fiyat, değişiklik öncesi değere geri dönerse işaret kendiliğinden kalkar.
  function fiyatGuncelle(urun, yeniFiyat, tarih) {
    var kopya = Object.assign({}, urun);
    var yeni = yuvarla(yeniFiyat, 2);
    if (!isFinite(yeni) || yeni < 0) return kopya;
    if (fiyatAyniMi(urun.fiyat, yeni)) {
      kopya.fiyat = yuvarla(urun.fiyat, 2);
      return kopya;
    }
    if (urun.degisti && urun.oncekiFiyat !== null && urun.oncekiFiyat !== undefined && fiyatAyniMi(urun.oncekiFiyat, yeni)) {
      kopya.fiyat = yeni;
      kopya.oncekiFiyat = null;
      kopya.degisti = false;
      kopya.degisimTarihi = null;
      return kopya;
    }
    kopya.oncekiFiyat = urun.degisti ? urun.oncekiFiyat : yuvarla(urun.fiyat, 2);
    kopya.fiyat = yeni;
    kopya.degisti = true;
    kopya.degisimTarihi = tarih || new Date().toISOString();
    return kopya;
  }

  function fiyatiDegisenler(urunler) {
    return (urunler || []).filter(function (u) { return u.degisti === true; });
  }

  // Etikette görünecek tüm yazıları hazırlar.
  function etiketBilgisi(urun) {
    var fiyat = sayiyaCevir(urun.fiyat);
    var gram = sayiyaCevir(urun.gram);
    var kilo = kiloFiyati(fiyat, gram);
    var barkod = barkodTemizle(urun.barkod);
    var gecerli = ean13GecerliMi(barkod);
    return {
      ad: String(urun.ad || '').trim(),
      fiyatYazi: isFinite(fiyat) ? fiyatYaz(fiyat) : '',
      gramYazi: isFinite(gram) ? gramYaz(gram) : '',
      kilo: kilo,
      kiloYazi: kilo !== null ? 'Kg fiyatı: ' + fiyatYaz(kilo) : '',
      barkod: barkod,
      barkodGecerli: gecerli,
      barkodSvg: gecerli ? ean13Svg(barkod, 40) : '',
      // geçerli EAN-13 değilse en azından numarayı yazdırırız
      barkodYazi: barkod ? (barkod.length === 13 ? barkod[0] + ' ' + barkod.slice(1, 7) + ' ' + barkod.slice(7) : barkod) : ''
    };
  }

  // Etiketleri sayfalara böler: her sayfa en çok 21 öğe.
  function sayfalaraDiz(liste, sayfaBasi) {
    var sb = sayfaBasi || SAYFA_BASI;
    var arr = liste || [];
    var sayfalar = [];
    for (var i = 0; i < arr.length; i += sb) sayfalar.push(arr.slice(i, i + sb));
    return sayfalar;
  }

  function sayfaSayisi(adet, sayfaBasi) {
    var sb = sayfaBasi || SAYFA_BASI;
    return Math.max(1, Math.ceil((adet || 0) / sb));
  }

  var API = {
    ETIKET: ETIKET,
    SAYFA_BASI: SAYFA_BASI,
    yuvarla: yuvarla,
    sayiyaCevir: sayiyaCevir,
    paraYaz: paraYaz,
    fiyatYaz: fiyatYaz,
    kiloFiyati: kiloFiyati,
    gramYaz: gramYaz,
    barkodTemizle: barkodTemizle,
    ean13KontrolRakami: ean13KontrolRakami,
    ean13GecerliMi: ean13GecerliMi,
    ean13Modulleri: ean13Modulleri,
    ean13Svg: ean13Svg,
    fiyatAyniMi: fiyatAyniMi,
    fiyatGuncelle: fiyatGuncelle,
    fiyatiDegisenler: fiyatiDegisenler,
    etiketBilgisi: etiketBilgisi,
    sayfalaraDiz: sayfalaraDiz,
    sayfaSayisi: sayfaSayisi
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (kok) kok.RafCore = API;
})(typeof window !== 'undefined' ? window : globalThis);

'@

Yaz 'app/app.js' @'
/* Raf Etiketi — ekran mantığı: ürün kaydı (localStorage), sekmeler, form, A4 yazdırma, yedek. */
(function () {
  'use strict';

  var C = window.RafCore;
  var DEPO = 'raf-etiketi:veri:v1';
  var durum = { urunler: [], secili: [] };
  var duzenlenenId = null;
  var aktifSekme = 'urunler';
  var bildirimZaman = null;

  function $(sec) { return document.querySelector(sec); }
  function $$(sec) { return Array.prototype.slice.call(document.querySelectorAll(sec)); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------------- Kayıt ---------------- */
  function yukle() {
    try {
      var ham = localStorage.getItem(DEPO);
      if (!ham) return;
      var veri = JSON.parse(ham);
      if (veri && Array.isArray(veri.urunler)) durum.urunler = veri.urunler.filter(Boolean);
      if (veri && Array.isArray(veri.secili)) {
        durum.secili = veri.secili.filter(function (id) {
          return durum.urunler.some(function (u) { return u.id === id; });
        });
      }
    } catch (e) {
      durum.urunler = []; durum.secili = [];
    }
  }

  function kaydet() {
    try {
      localStorage.setItem(DEPO, JSON.stringify({ surum: 1, urunler: durum.urunler, secili: durum.secili }));
      return true;
    } catch (e) {
      bildir('Kayıt yapılamadı: tarayıcının veri saklama iznini kontrol edin.');
      return false;
    }
  }

  function yeniId() {
    return 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function urunBul(id) {
    for (var i = 0; i < durum.urunler.length; i++) if (durum.urunler[i].id === id) return durum.urunler[i];
    return null;
  }
  function seciliMi(id) { return durum.secili.indexOf(id) !== -1; }
  function seciliUrunler() {
    var out = [];
    for (var i = 0; i < durum.secili.length; i++) {
      var u = urunBul(durum.secili[i]);
      if (u) out.push(u);
    }
    return out;
  }

  /* ---------------- Bildirim ---------------- */
  function bildir(mesaj) {
    var el = $('#bildirim');
    el.textContent = mesaj;
    el.classList.add('acik');
    if (bildirimZaman) clearTimeout(bildirimZaman);
    bildirimZaman = setTimeout(function () { el.classList.remove('acik'); }, 4200);
  }

  function tarihYaz(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try {
      return d.toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return ''; }
  }

  /* ---------------- Etiket HTML'i ---------------- */
  function etiketHtml(urun) {
    var b = C.etiketBilgisi(urun);
    var barkod = '';
    if (b.barkodSvg) {
      barkod = b.barkodSvg + '<div class="barkod-rakam">' + esc(b.barkodYazi) + '</div>';
    } else if (b.barkodYazi) {
      barkod = '<div class="barkod-rakam">' + esc(b.barkodYazi) + '</div>';
    }
    return '<div class="etiket">' +
      '<div class="etiket-ad">' + esc(b.ad || 'Ürün adı') + '</div>' +
      '<div class="etiket-orta">' +
        '<div class="etiket-fiyat">' + esc(b.fiyatYazi) + '</div>' +
        '<div class="etiket-gram">' + esc(b.gramYazi) + '</div>' +
      '</div>' +
      '<div class="etiket-kilo">' + esc(b.kiloYazi) + '</div>' +
      '<div class="etiket-barkod">' + barkod + '</div>' +
    '</div>';
  }

  function sayfalarHtml(urunler) {
    return C.sayfalaraDiz(urunler).map(function (sayfa) {
      return '<div class="etiket-sayfasi">' + sayfa.map(etiketHtml).join('') + '</div>';
    }).join('');
  }

  /* ---------------- Çizim ---------------- */
  function ciz() {
    sekmeleriCiz();
    urunleriCiz();
    degisenleriCiz();
    kagidiCiz();
  }

  function sekmeleriCiz() {
    var degisenSayisi = C.fiyatiDegisenler(durum.urunler).length;
    $('#sayi-urun').textContent = durum.urunler.length;
    var rozet = $('#sayi-degisen');
    rozet.textContent = degisenSayisi;
    rozet.classList.toggle('bos', degisenSayisi === 0);
    $('#sayi-secili').textContent = durum.secili.length;

    $$('.sekme').forEach(function (b) {
      var secili = b.getAttribute('data-sekme') === aktifSekme;
      b.classList.toggle('secili', secili);
      b.setAttribute('aria-selected', secili ? 'true' : 'false');
      if (b.getAttribute('data-sekme') === 'degisenler') b.classList.toggle('dikkat', degisenSayisi > 0);
    });
    ['urunler', 'degisenler', 'kagit'].forEach(function (s) {
      $('#panel-' + s).classList.toggle('gizli', s !== aktifSekme);
    });
  }

  function urunleriCiz() {
    var kutu = $('#urun-listesi');
    var q = ($('#arama').value || '').trim().toLocaleLowerCase('tr');
    var qRakam = C.barkodTemizle(q);
    var liste = durum.urunler.slice().sort(function (a, b) {
      return String(a.ad || '').localeCompare(String(b.ad || ''), 'tr');
    });
    if (q) {
      liste = liste.filter(function (u) {
        var ad = String(u.ad || '').toLocaleLowerCase('tr');
        if (ad.indexOf(q) !== -1) return true;
        return qRakam.length >= 3 && C.barkodTemizle(u.barkod).indexOf(qRakam) !== -1;
      });
    }

    if (!durum.urunler.length) {
      kutu.innerHTML = '<div class="bos-durum"><strong>Henüz ürün yok</strong>' +
        '“+ Yeni Ürün Ekle” düğmesine bas; ürünün adını, fiyatını, gramajını ve barkodunu yaz. Etiket hemen hazır olsun.</div>';
      return;
    }
    if (!liste.length) {
      kutu.innerHTML = '<div class="bos-durum"><strong>“' + esc($('#arama').value.trim()) + '” bulunamadı</strong>Arama kutusunu temizleyip tekrar dene.</div>';
      return;
    }

    kutu.innerHTML = liste.map(function (u) {
      var b = C.etiketBilgisi(u);
      var sec = seciliMi(u.id);
      var altParca = [];
      if (b.gramYazi) altParca.push(b.gramYazi);
      if (b.kiloYazi) altParca.push(b.kiloYazi);
      altParca.push(b.barkod ? 'Barkod ' + b.barkod : 'Barkod yok');
      var degisti = u.degisti
        ? '<span class="etiket-degisti">Fiyat değişti · eski ' + esc(C.fiyatYaz(u.oncekiFiyat)) + '</span>'
        : '';
      return '<article class="urun-kart' + (sec ? ' secili' : '') + '" data-id="' + esc(u.id) + '" tabindex="0">' +
        '<label class="secim"><input type="checkbox" class="etiket-sec"' + (sec ? ' checked' : '') + ' aria-label="' + esc(u.ad) + ' etiketini kâğıda ekle"><span>Etikete ekle</span></label>' +
        '<div class="urun-bilgi">' +
          '<div class="urun-ad">' + esc(u.ad) + degisti + '</div>' +
          '<div class="urun-alt">' + esc(altParca.join(' · ')) + '</div>' +
        '</div>' +
        '<div class="urun-fiyat">' + esc(b.fiyatYazi) + '</div>' +
        '<button type="button" class="btn btn-cizgi" data-duzenle="' + esc(u.id) + '">Düzenle</button>' +
      '</article>';
    }).join('');
  }

  function degisenleriCiz() {
    var kutu = $('#degisen-listesi');
    var liste = C.fiyatiDegisenler(durum.urunler).sort(function (a, b) {
      return String(b.degisimTarihi || '').localeCompare(String(a.degisimTarihi || ''));
    });

    $('#btn-tumunu-ekle').classList.toggle('gizli', liste.length === 0);

    if (!liste.length) {
      kutu.innerHTML = '<div class="bos-durum"><strong>Fiyatı değişen ürün yok</strong>' +
        'Bir ürünün fiyatını düzenleyip değiştirdiğinde burada ayrı listelenir; etiketini kolayca kâğıda ekleyip yazdırırsın.</div>';
      return;
    }

    kutu.innerHTML = liste.map(function (u) {
      var sec = seciliMi(u.id);
      var b = C.etiketBilgisi(u);
      return '<article class="degisen-kart' + (sec ? ' secili' : '') + '" data-id="' + esc(u.id) + '">' +
        '<div>' +
          '<div class="urun-ad">' + esc(u.ad) + '</div>' +
          '<div class="degisim">' +
            '<span class="eski">' + esc(C.fiyatYaz(u.oncekiFiyat)) + '</span>' +
            '<span class="ok" aria-hidden="true">→</span>' +
            '<span class="yeni">' + esc(C.fiyatYaz(u.fiyat)) + '</span>' +
            '<span class="kucuk-not">' + (b.gramYazi ? esc(b.gramYazi) + ' · ' : '') + (b.kiloYazi ? esc(b.kiloYazi) : '') + '</span>' +
          '</div>' +
          '<div class="kucuk-not">Değişim: ' + esc(tarihYaz(u.degisimTarihi)) + '</div>' +
        '</div>' +
        '<div class="kart-dugmeler">' +
          '<button type="button" class="btn ' + (sec ? 'btn-cizgi' : 'btn-ana') + '" data-ekle="' + esc(u.id) + '">' + (sec ? 'Etikette var (çıkar)' : 'Etikete ekle') + '</button>' +
          '<button type="button" class="btn btn-cizgi" data-astim="' + esc(u.id) + '">Etiketi astım</button>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function kagidiCiz() {
    var sec = seciliUrunler();
    var onizleme = $('#kagit-onizleme');
    $('#sayi-secili').textContent = sec.length;

    if (!sec.length) {
      $('#kagit-ozet').textContent = 'Henüz etiket seçilmedi';
      $('#btn-yazdir').disabled = true;
      $('#btn-secim-temizle').disabled = true;
      onizleme.innerHTML = '<div class="bos-durum" style="width:min(560px,100%)"><strong>Kâğıt boş</strong>' +
        '“Ürünler” sekmesinde ürünün yanındaki <b>Etikete ekle</b> kutusunu işaretle ya da “Fiyatı Değişenler”den etiket ekle. Seçtiklerin burada A4 sayfasına dizilir.</div>';
      return;
    }

    var sayfaSayisi = C.sayfaSayisi(sec.length);
    $('#kagit-ozet').textContent = sec.length + ' etiket seçildi · ' + sayfaSayisi + ' A4 sayfası (her sayfaya ' + C.SAYFA_BASI + ' etiket sığar)';
    $('#btn-yazdir').disabled = false;
    $('#btn-secim-temizle').disabled = false;
    onizleme.innerHTML = sayfalarHtml(sec);
  }

  /* ---------------- Seçim ---------------- */
  function secimAyarla(id, acik) {
    if (!urunBul(id)) return;
    var i = durum.secili.indexOf(id);
    if (acik && i === -1) durum.secili.push(id);
    if (!acik && i !== -1) durum.secili.splice(i, 1);
    kaydet();
    sekmeleriCiz();
    kagidiCiz();
    // ürün listesindeki kartın görünümünü de tazele (tam liste yeniden çizilmeden)
    var kart = document.querySelector('.urun-kart[data-id="' + id + '"]');
    if (kart) {
      kart.classList.toggle('secili', acik);
      var kutu = kart.querySelector('.etiket-sec');
      if (kutu) kutu.checked = acik;
    }
    var dkart = document.querySelector('.degisen-kart[data-id="' + id + '"]');
    if (dkart) degisenleriCiz();
  }

  /* ---------------- Ürün formu ---------------- */
  function uyariGoster(mesaj) {
    $('#form-uyari').textContent = mesaj || '';
  }

  function formAc(id) {
    duzenlenenId = id || null;
    var u = id ? urunBul(id) : null;
    $('#form-baslik').textContent = u ? 'Ürünü Düzenle' : 'Yeni Ürün';
    $('#f-ad').value = u ? u.ad : '';
    $('#f-fiyat').value = u && isFinite(u.fiyat) ? C.paraYaz(u.fiyat) : '';
    $('#f-gram').value = u && u.gram > 0 ? String(u.gram).replace('.', ',') : '';
    $('#f-barkod').value = u ? (u.barkod || '') : '';
    $('#form-sil').classList.toggle('gizli', !u);
    $('#form-kaydet').textContent = u ? 'Değişiklikleri Kaydet' : 'Kaydet';
    uyariGoster('');
    formOnizleme();
    $('#form-perde').classList.remove('gizli');
    setTimeout(function () { $('#f-ad').focus(); }, 30);
  }

  function formKapat() {
    $('#form-perde').classList.add('gizli');
    duzenlenenId = null;
  }

  function formOnizleme() {
    var ad = $('#f-ad').value.trim();
    var fiyat = C.sayiyaCevir($('#f-fiyat').value);
    var gram = C.sayiyaCevir($('#f-gram').value);
    var barkod = C.barkodTemizle($('#f-barkod').value);

    $('#form-onizleme').innerHTML = etiketHtml({
      ad: ad || 'Ürün adı',
      fiyat: isFinite(fiyat) ? fiyat : 0,
      gram: isFinite(gram) ? gram : 0,
      barkod: barkod
    });

    var notlar = [];
    var kilo = C.kiloFiyati(fiyat, gram);
    if (kilo !== null) {
      notlar.push('Kilo fiyatı: ' + C.fiyatYaz(kilo) + ' (otomatik hesaplandı).');
    } else if (fiyat > 0 && !(gram > 0)) {
      notlar.push('Gramaj boş: etikete gramaj ve kilo fiyatı basılmaz (sünger, pil gibi adetle satılan ürünler). Yazarsan kilo fiyatı kendiliğinden hesaplanır.');
    }
    if (barkod && !C.ean13GecerliMi(barkod)) {
      notlar.push(barkod.length === 13
        ? 'Bu barkod geçerli bir EAN-13 değil (kontrol rakamı tutmuyor): etikete çubuk yerine yalnız numara yazılır.'
        : 'Barkod 13 hane değil: etikete çubuk yerine yalnız numara yazılır.');
    }
    if (duzenlenenId) {
      var eski = urunBul(duzenlenenId);
      if (eski && isFinite(fiyat) && !C.fiyatAyniMi(eski.fiyat, fiyat)) {
        notlar.push('Fiyat değişiyor: ' + C.fiyatYaz(eski.fiyat) + ' → ' + C.fiyatYaz(fiyat) +
          '. Kaydedince ürün “Fiyatı Değişenler” listesine eklenir.');
      }
    }
    $('#form-not').textContent = notlar.join(' ');
  }

  function formuKaydet(ev) {
    if (ev) ev.preventDefault();
    var ad = $('#f-ad').value.trim();
    var fiyat = C.sayiyaCevir($('#f-fiyat').value);
    var gramHam = $('#f-gram').value.trim();
    var gram = gramHam === '' ? 0 : C.sayiyaCevir(gramHam);
    var barkod = C.barkodTemizle($('#f-barkod').value);

    if (!ad) { uyariGoster('Ürün adını yazın.'); $('#f-ad').focus(); return; }
    if (!isFinite(fiyat) || fiyat <= 0) { uyariGoster('Fiyatı sayı olarak yazın (örnek: 45,50 ya da 1.250).'); $('#f-fiyat').focus(); return; }
    if (gramHam !== '' && (!isFinite(gram) || gram <= 0)) { uyariGoster('Gramajı gram olarak yazın (örnek: 500); gramajı olmayan üründe kutu boş kalsın.'); $('#f-gram').focus(); return; }
    if (barkod && (barkod.length > 13 || barkod.length < 8)) {
      uyariGoster('Barkod 8–13 hane olmalı. Barkod yoksa kutu boş kalsın.');
      $('#f-barkod').focus();
      return;
    }
    uyariGoster('');

    fiyat = C.yuvarla(fiyat, 2);
    gram = C.yuvarla(gram, 2);
    var simdi = new Date().toISOString();

    if (!duzenlenenId) {
      durum.urunler.push({
        id: yeniId(), ad: ad, fiyat: fiyat, gram: gram, barkod: barkod,
        degisti: false, oncekiFiyat: null, degisimTarihi: null,
        eklenme: simdi, guncelleme: simdi
      });
      kaydet();
      ciz();
      formKapat();
      bildir('“' + ad + '” eklendi. Etiketini kâğıda eklemek için “Etikete ekle” kutusunu işaretle.');
      return;
    }

    var eski = urunBul(duzenlenenId);
    if (!eski) { formKapat(); return; }
    var guncel = C.fiyatGuncelle(eski, fiyat, simdi);
    guncel.ad = ad;
    guncel.gram = gram;
    guncel.barkod = barkod;
    guncel.guncelleme = simdi;
    durum.urunler = durum.urunler.map(function (u) { return u.id === guncel.id ? guncel : u; });
    kaydet();
    ciz();
    formKapat();

    if (guncel.degisti && !eski.degisti) {
      bildir('Fiyat değişti: ' + C.fiyatYaz(guncel.oncekiFiyat) + ' → ' + C.fiyatYaz(guncel.fiyat) + '. “Fiyatı Değişenler” listesine eklendi.');
    } else if (!guncel.degisti && eski.degisti) {
      bildir('Fiyat eski değerine döndü; ürün “Fiyatı Değişenler” listesinden çıktı.');
    } else if (guncel.degisti && eski.degisti && !C.fiyatAyniMi(eski.fiyat, guncel.fiyat)) {
      bildir('Fiyat güncellendi: ' + C.fiyatYaz(eski.fiyat) + ' → ' + C.fiyatYaz(guncel.fiyat) + '.');
    } else {
      bildir('“' + ad + '” güncellendi.');
    }
  }

  function urunuSil() {
    var u = urunBul(duzenlenenId);
    if (!u) return;
    if (!window.confirm('“' + u.ad + '” silinsin mi?')) return;
    durum.urunler = durum.urunler.filter(function (x) { return x.id !== u.id; });
    durum.secili = durum.secili.filter(function (id) { return id !== u.id; });
    kaydet();
    ciz();
    formKapat();
    bildir('“' + u.ad + '” silindi.');
  }

  /* ---------------- Yazdırma ---------------- */
  function yazdir() {
    var sec = seciliUrunler();
    if (!sec.length) {
      bildir('Önce etiket seç: Ürünler sekmesinde “Etikete ekle” kutusunu işaretle.');
      return;
    }
    $('#yazdirma-alani').innerHTML = sayfalarHtml(sec);
    window.print();
  }

  /* ---------------- Yedek ---------------- */
  function yedekAl() {
    var veri = JSON.stringify({ surum: 1, zaman: new Date().toISOString(), urunler: durum.urunler }, null, 2);
    var d = new Date();
    var ad = 'raf-etiketi-yedek-' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '.json';
    var blob = new Blob([veri], { type: 'application/json' });
    var a = document.createElement('a');
    var url = URL.createObjectURL(blob);
    a.href = url;
    a.download = ad;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    bildir('Yedek kaydedildi: ' + ad + ' (İndirilenler klasörüne bakar).');
  }

  function yedektenYukle(dosya) {
    if (!dosya) return;
    var okuyucu = new FileReader();
    okuyucu.onload = function () {
      try {
        var veri = JSON.parse(String(okuyucu.result));
        var liste = veri && Array.isArray(veri.urunler) ? veri.urunler : null;
        if (!liste) throw new Error('biçim');
        liste = liste.filter(function (u) { return u && typeof u.ad === 'string' && isFinite(C.sayiyaCevir(u.fiyat)); });
        if (!window.confirm('Yedekte ' + liste.length + ' ürün var. Mevcut listedeki ' + durum.urunler.length +
          ' ürünün yerine bu liste yüklenecek. Devam edilsin mi?')) return;
        durum.urunler = liste.map(function (u) {
          return {
            id: u.id || yeniId(), ad: String(u.ad), fiyat: C.yuvarla(C.sayiyaCevir(u.fiyat), 2),
            gram: isFinite(C.sayiyaCevir(u.gram)) ? C.yuvarla(C.sayiyaCevir(u.gram), 2) : 0,
            barkod: C.barkodTemizle(u.barkod),
            degisti: u.degisti === true, oncekiFiyat: isFinite(u.oncekiFiyat) ? C.yuvarla(u.oncekiFiyat, 2) : null,
            degisimTarihi: u.degisimTarihi || null, eklenme: u.eklenme || null, guncelleme: u.guncelleme || null
          };
        });
        var idler = {};
        durum.urunler.forEach(function (u) { if (idler[u.id]) u.id = yeniId(); idler[u.id] = true; });
        durum.secili = [];
        kaydet();
        ciz();
        bildir('Yedek yüklendi: ' + durum.urunler.length + ' ürün.');
      } catch (e) {
        bildir('Bu dosya Raf Etiketi yedeği değil ya da bozuk.');
      }
    };
    okuyucu.readAsText(dosya, 'utf-8');
  }

  /* ---------------- Olaylar ---------------- */
  function olaylariBagla() {
    $$('.sekme').forEach(function (b) {
      b.addEventListener('click', function () {
        aktifSekme = b.getAttribute('data-sekme');
        sekmeleriCiz();
        if (aktifSekme === 'kagit') kagidiCiz();
        if (aktifSekme === 'urunler') urunleriCiz();
      });
    });

    $('#arama').addEventListener('input', urunleriCiz);
    $('#btn-yeni').addEventListener('click', function () { formAc(null); });

    // ürün kartı: kutu işaretleme seçim, karta tıklama düzenleme
    var urunListesi = $('#urun-listesi');
    urunListesi.addEventListener('change', function (ev) {
      var k = ev.target;
      if (!k.classList || !k.classList.contains('etiket-sec')) return;
      var kart = k.closest('.urun-kart');
      if (kart) secimAyarla(kart.getAttribute('data-id'), k.checked);
    });
    urunListesi.addEventListener('click', function (ev) {
      if (ev.target.closest('.secim')) return;
      var kart = ev.target.closest('.urun-kart');
      if (kart) formAc(kart.getAttribute('data-id'));
    });
    urunListesi.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      if (ev.target.classList && ev.target.classList.contains('etiket-sec')) return;
      var kart = ev.target.closest('.urun-kart');
      if (kart && ev.target === kart) { ev.preventDefault(); formAc(kart.getAttribute('data-id')); }
    });

    // fiyatı değişenler
    var degisenListesi = $('#degisen-listesi');
    degisenListesi.addEventListener('click', function (ev) {
      var ekle = ev.target.closest('[data-ekle]');
      if (ekle) {
        var id = ekle.getAttribute('data-ekle');
        secimAyarla(id, !seciliMi(id));
        degisenleriCiz();
        sekmeleriCiz();
        kagidiCiz();
        return;
      }
      var astim = ev.target.closest('[data-astim]');
      if (astim) {
        var u = urunBul(astim.getAttribute('data-astim'));
        if (!u) return;
        u.degisti = false;
        u.oncekiFiyat = null;
        u.degisimTarihi = null;
        kaydet();
        ciz();
        bildir('“' + u.ad + '” fiyat değişikliği listesinden çıkarıldı.');
      }
    });
    $('#btn-tumunu-ekle').addEventListener('click', function () {
      C.fiyatiDegisenler(durum.urunler).forEach(function (u) {
        if (!seciliMi(u.id)) durum.secili.push(u.id);
      });
      kaydet();
      ciz();
      bildir('Fiyatı değişen tüm ürünler etikete eklendi.');
    });

    // kâğıt
    $('#btn-yazdir').addEventListener('click', yazdir);
    $('#btn-secim-temizle').addEventListener('click', function () {
      durum.secili = [];
      kaydet();
      ciz();
      bildir('Etiket seçimi temizlendi.');
    });
    window.addEventListener('afterprint', function () {
      $('#yazdirma-alani').innerHTML = '';
    });

    // form
    $('#f-ad').addEventListener('input', formOnizleme);
    $('#f-fiyat').addEventListener('input', formOnizleme);
    $('#f-gram').addEventListener('input', formOnizleme);
    $('#f-barkod').addEventListener('input', function () {
      var temiz = C.barkodTemizle(this.value);
      if (this.value !== temiz) this.value = temiz;
      formOnizleme();
    });
    $('#urun-formu').addEventListener('submit', formuKaydet);
    $('#form-kapat').addEventListener('click', formKapat);
    $('#form-vazgec').addEventListener('click', formKapat);
    $('#form-sil').addEventListener('click', urunuSil);
    $('#form-perde').addEventListener('mousedown', function (ev) {
      if (ev.target === $('#form-perde')) formKapat();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !$('#form-perde').classList.contains('gizli')) formKapat();
    });

    // yedek
    $('#btn-yedek').addEventListener('click', yedekAl);
    $('#btn-geri-yukle').addEventListener('click', function () { $('#dosya-girdi').click(); });
    $('#dosya-girdi').addEventListener('change', function () {
      yedektenYukle(this.files && this.files[0]);
      this.value = '';
    });
  }

  /* ---------------- Başlat ---------------- */
  yukle();
  olaylariBagla();
  ciz();
})();

'@

Yaz 'baslat.bat' @'
@echo off
chcp 65001 >nul
setlocal
rem Raf Etiketi - baslatici. Cift tiklayin; program kendi penceresinde acilir.
set "HTML=%~dp0index.html"
if not exist "%HTML%" (
  echo index.html bulunamadi. Bu dosyayi index.html ile ayni klasorde tutun.
  pause
  exit /b 1
)
set "TARAYICI=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%TARAYICI%" set "TARAYICI=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%TARAYICI%" set "TARAYICI=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%TARAYICI%" (
  start "" "%TARAYICI%" --app="file:///%HTML:\=/%" --window-size=1280,900
) else (
  start "" "%HTML%"
)
endlocal

'@

if ($testKipi) { Write-Host ('  Test kipi: dosyalar yazildi: ' + $hedef); exit 0 }
# Tarayici: once Edge, sonra Chrome (ikisi de Windows'ta hazir gelir ya da yaygin kuruludur)
$tarayici = ''
$adaylar = @()
$pf86 = ${env:ProgramFiles(x86)}
if ($pf86) { $adaylar += (Join-Path $pf86 'Microsoft\Edge\Application\msedge.exe') }
if ($env:ProgramFiles) { $adaylar += (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe') }
if ($env:LOCALAPPDATA) { $adaylar += (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe') }
if ($env:ProgramFiles) { $adaylar += (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe') }
foreach ($a in $adaylar) { if (Test-Path -LiteralPath $a) { $tarayici = $a; break } }
$html = Join-Path $hedef 'index.html'
$url = 'file:///' + ($html -replace '\\', '/')
$masaustu = [Environment]::GetFolderPath('Desktop')
$lnk = Join-Path $masaustu 'Raf Etiketi.lnk'
$ws = New-Object -ComObject WScript.Shell
$k = $ws.CreateShortcut($lnk)
if ($tarayici) {
  $k.TargetPath = $tarayici
  $k.Arguments = '--app="' + $url + '" --window-size=1280,900'
  $k.IconLocation = $tarayici + ',0'
} else {
  $k.TargetPath = $html
}
$k.WorkingDirectory = $hedef
$k.Description = 'Raf Etiketi - mahalle marketi raf etiketi programi'
$k.Save()
Write-Host ''
Write-Host '  Kurulum tamamlandi.'
Write-Host '  Masaustune "Raf Etiketi" kisayolu eklendi. Program simdi aciliyor...'
Invoke-Item -LiteralPath $lnk
Start-Sleep -Seconds 2
