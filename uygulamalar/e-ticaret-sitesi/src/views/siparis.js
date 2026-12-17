// Sipariş onay / sipariş detay sayfası.
import { esc, para, tarihBicimle } from '../util.js';
import { ikon } from './icons.js';
import { TESLIMAT_SECENEKLERI } from '../data.js';

export const DURUM_ETIKET = {
  yeni: 'Yeni sipariş',
  hazirlaniyor: 'Hazırlanıyor',
  kargoda: 'Kargoda',
  teslim: 'Teslim edildi',
  iptal: 'İptal edildi',
  olusturuldu: 'Sipariş oluşturuldu',
};

export function durumSinifi(durum) {
  if (durum === 'teslim') return 'i';
  if (durum === 'iptal') return 'kirmizi';
  if (durum === 'hazirlaniyor' || durum === 'kargoda') return 'sari';
  return '';
}

export function siparisSayfasi({ siparis, yeni = true }) {
  const teslimat = TESLIMAT_SECENEKLERI.find((t) => t.kod === siparis.teslimat);
  const kalemler = siparis.kalemler
    .map(
      (k) => `<div class="siparis-kalemi">
      <img src="${esc(k.gorsel)}" alt="" width="70" height="84" loading="lazy">
      <div><b><a href="/urun/${esc(k.product_slug)}">${esc(k.urun_ad)}</a></b><small>${esc(k.varyant_etiket)} · ${k.adet} × ${para(k.birim_fiyat)}</small></div>
      <span class="para">${para(k.birim_fiyat * k.adet)}</span>
    </div>`
    )
    .join('');

  const olaylar = siparis.olaylar
    .slice()
    .reverse()
    .map(
      (o) => `<div class="zaman-adim"><i></i><div><b>${esc(DURUM_ETIKET[o.durum] || o.durum)}</b><small>${esc(tarihBicimle(o.zaman))}${
        o.not_metni ? ` · ${esc(o.not_metni)}` : ''
      }</small></div></div>`
    )
    .join('');

  const testOdeme = siparis.odeme_saglayici === 'test';
  const odemeEtiket = siparis.odeme_durumu === 'odendi_test' ? 'Test ödeme ile onaylandı' : siparis.odeme_durumu;

  const icerik = `
  <div class="onay">
    <div class="onay-tik">${ikon('tik', 32)}</div>
    <span class="kicker">${yeni ? 'Siparişiniz alındı' : 'Sipariş detayı'}</span>
    <h1 style="margin-top:12px">Teşekkürler, <em>${esc(siparis.ad_soyad.split(' ')[0])}</em>.</h1>
    <p>${yeni ? 'Siparişiniz atölyeye düştü. Hazırlanmaya başladığında ve kargoya verildiğinde bu sayfadaki durumu güncelleyeceğiz.' : 'Bu sayfayı yer imlerinize ekleyerek siparişinizin durumunu izleyebilirsiniz.'} Sipariş onayı <b>${esc(siparis.eposta)}</b> adresine gönderildi.</p>

    <div class="onay-ustbilgi">
      <div><small>Sipariş kodu</small><b>${esc(siparis.kod)}</b></div>
      <div><small>Tarih</small><b>${esc(tarihBicimle(siparis.olusturma))}</b></div>
      <div><small>Durum</small><span class="durum-rozet ${durumSinifi(siparis.durum)}">${esc(DURUM_ETIKET[siparis.durum] || siparis.durum)}</span></div>
      <div><small>Ödeme</small><span class="durum-rozet ${siparis.odeme_durumu === 'odendi_test' ? 'sari' : 'kirmizi'}">${esc(odemeEtiket)}</span></div>
    </div>

    ${
      testOdeme
        ? `<div class="odeme-uyari">${ikon('bilgi', 18)}<span><b>Bu sipariş test ödeme akışıyla oluşturuldu; gerçek bir tahsilat yapılmadı.</b> Ödeme referansı: ${esc(
            siparis.odeme_ref || '—'
          )}. Gerçek ödeme sağlayıcısı bağlandığında kart bilgisi sağlayıcının güvenli sayfasında işlenecek.</span></div>`
        : ''
    }

    <section class="onay-kart">
      <h2>Parçalar</h2>
      ${kalemler}
      <div class="ayrac" style="height:1px;background:var(--cizgi)"></div>
      <div class="ozet-satir"><span>Ara toplam</span><span>${para(siparis.ara_toplam)}</span></div>
      <div class="ozet-satir"><span>${esc(teslimat?.ad || 'Teslimat')}</span><span>${siparis.teslimat_ucreti === 0 ? 'Ücretsiz' : para(siparis.teslimat_ucreti)}</span></div>
      <div class="ozet-satir guclu"><span>Toplam</span><span>${para(siparis.toplam)}</span></div>
    </section>

    <section class="onay-kart">
      <h2>Teslimat bilgileri</h2>
      <p><b>${esc(siparis.ad_soyad)}</b><br>${esc(siparis.adres)}<br>${esc(siparis.ilce)}, ${esc(siparis.sehir)} ${esc(siparis.posta_kodu)}<br>${esc(siparis.telefon)} · ${esc(siparis.eposta)}</p>
      <p><b>${esc(teslimat?.ad || 'Teslimat')}:</b> ${esc(teslimat?.aciklama || '')}</p>
      ${siparis.musteri_notu ? `<p><b>Sipariş notu:</b> ${esc(siparis.musteri_notu)}</p>` : ''}
    </section>

    <section class="onay-kart">
      <h2>Sipariş geçmişi</h2>
      <div class="zaman-cizelgesi">${olaylar}</div>
    </section>

    <div style="display:flex;gap:12px;flex-wrap:wrap">
      <a class="btn" href="/katalog">Alışverişe devam et ${ikon('ok', 16)}</a>
      <a class="btn btn-cizgi" href="/">Ana sayfa</a>
    </div>
  </div>`;

  return {
    baslik: `Sipariş ${siparis.kod}`,
    aciklama: 'MIRA Studio sipariş onayı ve sipariş durumu.',
    icerik,
    govdeSinifi: 'sayfa-siparis',
    veriSayfa: 'siparis',
    yol: `/siparis/${siparis.kod}`,
  };
}
