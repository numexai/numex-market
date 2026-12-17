// Yönetim paneli: giriş, sipariş listesi, durum güncelleme, stok tablosu.
import { esc, para, tarihKisa } from '../util.js';
import { ikon } from './icons.js';
import { DURUM_ETIKET, durumSinifi } from './siparis.js';
import { SIPARIS_DURUMLARI, TESLIMAT_SECENEKLERI } from '../data.js';

export function yonetimGirisSayfasi({ hata = '' } = {}) {
  const icerik = `
  <div class="yonetim-giris">
    <div class="odeme-blok">
      <span class="kicker">MIRA Studio</span>
      <h1 style="margin-top:12px">Yönetim paneli</h1>
      <p style="color:var(--sessiz);margin:8px 0 22px">Siparişleri ve stok durumunu yönetmek için yönetici parolasıyla giriş yapın.</p>
      ${hata ? `<div class="form-hatalari" role="alert"><b>Giriş yapılamadı</b>${esc(hata)}</div>` : ''}
      <form method="post" action="/yonetim/giris" style="display:grid;gap:14px;margin-top:14px">
        <div class="alan">
          <label class="alan-etiket" for="parola">Yönetici parolası</label>
          <input class="girdi" id="parola" name="parola" type="password" autocomplete="current-password" required autofocus>
        </div>
        <button class="btn btn-tam" type="submit">Giriş yap ${ikon('kilit', 16)}</button>
      </form>
    </div>
  </div>`;
  return { baslik: 'Yönetim — Giriş', aciklama: 'MIRA Studio yönetim paneli girişi.', icerik, govdeSinifi: 'sayfa-yonetim', veriSayfa: 'yonetim', yol: '/yonetim' };
}

export function yonetimPanelSayfasi({ istatistik, siparisler, urunler }) {
  const satirlar = siparisler.length
    ? siparisler
        .map((s) => {
          const teslimat = TESLIMAT_SECENEKLERI.find((t) => t.kod === s.teslimat);
          return `<tr>
          <td><b>${esc(s.kod)}</b><br><small style="color:var(--sessiz)">${esc(tarihKisa(s.olusturma))}</small></td>
          <td>${esc(s.ad_soyad)}<br><small style="color:var(--sessiz)">${esc(s.eposta)}</small></td>
          <td>${esc(teslimat?.ad || s.teslimat)}<br><small style="color:var(--sessiz)">${esc(s.sehir)}</small></td>
          <td class="para">${para(s.toplam)}</td>
          <td><span class="durum-rozet ${s.odeme_durumu === 'odendi_test' ? 'sari' : 'kirmizi'}">${s.odeme_durumu === 'odendi_test' ? 'Test ödeme' : esc(s.odeme_durumu)}</span></td>
          <td><span class="durum-rozet ${durumSinifi(s.durum)}">${esc(DURUM_ETIKET[s.durum] || s.durum)}</span></td>
          <td>
            <form method="post" action="/yonetim/siparis/${esc(s.kod)}/durum" style="display:flex;gap:8px;align-items:center">
              <label class="gorsel-gizli" for="durum-${esc(s.kod)}">Sipariş durumu</label>
              <select class="secim" id="durum-${esc(s.kod)}" name="durum">
                ${SIPARIS_DURUMLARI.map((d) => `<option value="${d}"${d === s.durum ? ' selected' : ''}>${esc(DURUM_ETIKET[d])}</option>`).join('')}
              </select>
              <button class="giris-cikis" type="submit">Kaydet</button>
            </form>
            <details class="siparis-acilir" style="margin-top:8px">
              <summary>Detay</summary>
              <div class="siparis-detay">
                <div><b>Adres:</b> ${esc(s.adres)}, ${esc(s.ilce)} / ${esc(s.sehir)} ${esc(s.posta_kodu)}</div>
                <div><b>Telefon:</b> ${esc(s.telefon)}</div>
                <div><b>Ödeme ref:</b> ${esc(s.odeme_ref || '—')} (${esc(s.odeme_saglayici)})</div>
                ${s.musteri_notu ? `<div><b>Not:</b> ${esc(s.musteri_notu)}</div>` : ''}
                <div><b>Kalemler:</b><ul>${s.kalemler
                  .map((k) => `<li>${k.adet} × ${esc(k.urun_ad)} (${esc(k.varyant_etiket)}) — ${para(k.birim_fiyat * k.adet)}</li>`)
                  .join('')}</ul></div>
                <div><a class="baglanti" href="/siparis/${esc(s.kod)}?t=${esc(s.token)}" target="_blank" rel="noopener">Müşteri görünümü ↗</a></div>
              </div>
            </details>
          </td>
        </tr>`;
        })
        .join('')
    : `<tr><td colspan="7" style="text-align:center;padding:40px;color:var(--sessiz)">Henüz sipariş yok. Müşteri görünümünden bir test siparişi oluşturduğunuzda burada görünecek.</td></tr>`;

  const stokSatirlari = urunler
    .flatMap((u) => u.varyantlar.map((v) => ({ ...v, urunAd: u.ad, slug: u.slug })))
    .map(
      (v) => `<tr>
      <td>${esc(v.urunAd)}</td>
      <td><i style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${esc(v.renk)};box-shadow:inset 0 0 0 1px rgba(0,0,0,.15);margin-right:8px;vertical-align:-1px"></i>${esc(v.etiket)}</td>
      <td>${esc(v.kod)}</td>
      <td class="para">${para(v.fiyat)}</td>
      <td><span class="durum-rozet ${v.stok === 0 ? 'kirmizi' : v.stok <= 5 ? 'sari' : 'i'}">${v.stok} adet</span></td>
    </tr>`
    )
    .join('');

  const icerik = `
  <div class="yonetim" style="padding-top:26px">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap">
      <div>
        <span class="kicker">MIRA Studio</span>
        <h1 style="font-size:var(--s-orta);font-weight:300;margin-top:10px">Yönetim paneli</h1>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <a class="giris-cikis" href="/">Mağazaya dön ↗</a>
        <form method="post" action="/yonetim/cikis"><button class="giris-cikis" type="submit">Çıkış yap</button></form>
      </div>
    </div>

    <div class="istatistik">
      <div><small>Toplam sipariş</small><b>${istatistik.adet}</b></div>
      <div><small>Ciro (iptal hariç)</small><b>${para(istatistik.ciro)}</b></div>
      <div><small>Hazırlanacak sipariş</small><b>${istatistik.bekleyen}</b></div>
      <div><small>Aktif ürün / varyant</small><b>${urunler.length} / ${urunler.reduce((t, u) => t + u.varyantlar.length, 0)}</b></div>
    </div>

    <section class="panel-kart" aria-labelledby="siparisler-baslik">
      <h2 id="siparisler-baslik">Siparişler</h2>
      <div class="tablo-sar">
        <table class="tablo">
          <thead><tr><th>Sipariş</th><th>Müşteri</th><th>Teslimat</th><th>Tutar</th><th>Ödeme</th><th>Durum</th><th>İşlem</th></tr></thead>
          <tbody>${satirlar}</tbody>
        </table>
      </div>
    </section>

    <section class="panel-kart" aria-labelledby="stok-baslik">
      <h2 id="stok-baslik">Stok durumu</h2>
      <div class="tablo-sar">
        <table class="tablo">
          <thead><tr><th>Ürün</th><th>Varyant</th><th>Kod</th><th>Fiyat</th><th>Stok</th></tr></thead>
          <tbody>${stokSatirlari}</tbody>
        </table>
      </div>
    </section>
  </div>`;

  return { baslik: 'Yönetim Paneli', aciklama: 'MIRA Studio sipariş ve stok yönetimi.', icerik, govdeSinifi: 'sayfa-yonetim', veriSayfa: 'yonetim', yol: '/yonetim' };
}
