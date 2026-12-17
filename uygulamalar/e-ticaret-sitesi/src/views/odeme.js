// Ödeme (checkout) sayfası — adres, teslimat, kart ve sipariş özeti.
import { esc, para } from '../util.js';
import { ikon } from './icons.js';
import { hataOzeti } from './bilesenler.js';
import { TESLIMAT_SECENEKLERI } from '../data.js';

export function teslimatUcreti(secenek, araToplam) {
  if (secenek.esikUcretsiz && araToplam >= secenek.esikUcretsiz) return 0;
  return secenek.ucret;
}

export function odemeSayfasi({ sepet, deger = {}, hatalar = {}, odemeHatasi = '', saglayici }) {
  const teslimatKodu = deger.teslimat || 'standart';
  const secili = TESLIMAT_SECENEKLERI.find((t) => t.kod === teslimatKodu) || TESLIMAT_SECENEKLERI[0];
  const teslimat = teslimatUcreti(secili, sepet.araToplam);
  const toplam = sepet.araToplam + teslimat;

  const d = (ad) => esc(deger[ad] || '');
  const gecersiz = (ad) => (hatalar[ad] ? ' aria-invalid="true" aria-describedby="hata-' + ad + '"' : '');
  const hata = (ad) => (hatalar[ad] ? `<p class="alan-hata" id="hata-${ad}">${iconUyari()} ${esc(hatalar[ad])}</p>` : '');
  const kartHatasi = hatalar.kart_numarasi || hatalar.son_kullanma || hatalar.kart_adi || hatalar.cvv;

  const teslimatlar = TESLIMAT_SECENEKLERI.map((t) => {
    const ucret = teslimatUcreti(t, sepet.araToplam);
    return `<label class="teslimat-secenek">
      <input type="radio" name="teslimat" value="${t.kod}" ${t.kod === secili.kod ? 'checked' : ''} data-teslimat-secim data-ucret="${ucret}">
      <span class="radyo" aria-hidden="true"></span>
      <span><b>${esc(t.ad)}</b><small>${esc(t.aciklama)}</small></span>
      <span class="teslimat-ucret">${ucret === 0 ? 'Ücretsiz' : para(ucret)}</span>
    </label>`;
  }).join('');

  const kalemler = sepet.kalemler
    .map(
      (k) => `<div class="odeme-kalem">
      <img src="${esc(k.gorsel)}" alt="" width="56" height="66" loading="lazy">
      <div><b>${esc(k.ad)}</b><small>${esc(k.etiket)} · ${k.adet} adet</small></div>
      <span>${para(k.satirToplam)}</span>
    </div>`
    )
    .join('');

  const icerik = `
  <header class="sayfa-ust">
    <nav class="kirinti" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span>/</span><a href="/sepet">Sepet</a><span>/</span><span aria-current="page">Ödeme</span></nav>
    <h1>Ödeme <em>adımı</em></h1>
    <p>Bilgileriniz sunucu tarafında doğrulanır. Sipariş kodu, ödeme onayından hemen sonra ekranda ve e-postanızda yer alır.</p>
  </header>

  <div class="odeme-izgara">
    <form class="odeme-form" method="post" action="/odeme" novalidate data-odeme-form data-ara-toplam="${sepet.araToplam}" data-teslimat="${teslimat}">
      ${odemeHatasi ? `<div class="form-hatalari" role="alert"><b>Ödeme tamamlanamadı</b>${esc(odemeHatasi)}</div>` : ''}
      ${hataOzeti(hatalar, 'Formda eksik ya da geçersiz alanlar var.')}

      <section class="odeme-blok" aria-labelledby="adim-iletisim">
        <h2 id="adim-iletisim"><span>01</span> İletişim</h2>
        <div class="izgara-2">
          <div class="alan alan-tam">
            <label class="alan-etiket" for="ad_soyad">Ad soyad</label>
            <input class="girdi" id="ad_soyad" name="ad_soyad" value="${d('ad_soyad')}" autocomplete="name" required${gecersiz('ad_soyad')}>
            ${hata('ad_soyad')}
          </div>
          <div class="alan">
            <label class="alan-etiket" for="eposta">E-posta</label>
            <input class="girdi" id="eposta" name="eposta" type="email" value="${d('eposta')}" autocomplete="email" required${gecersiz('eposta')}>
            ${hata('eposta')}
          </div>
          <div class="alan">
            <label class="alan-etiket" for="telefon">Telefon</label>
            <input class="girdi" id="telefon" name="telefon" type="tel" value="${d('telefon')}" placeholder="05xx xxx xx xx" autocomplete="tel" required${gecersiz('telefon')}>
            ${hata('telefon')}
          </div>
        </div>
      </section>

      <section class="odeme-blok" aria-labelledby="adim-adres">
        <h2 id="adim-adres"><span>02</span> Teslimat adresi</h2>
        <div class="izgara-2">
          <div class="alan alan-tam">
            <label class="alan-etiket" for="adres">Açık adres</label>
            <textarea class="metin-alani" id="adres" name="adres" rows="3" autocomplete="street-address" required${gecersiz('adres')}>${d('adres')}</textarea>
            ${hata('adres')}
          </div>
          <div class="alan">
            <label class="alan-etiket" for="ilce">İlçe</label>
            <input class="girdi" id="ilce" name="ilce" value="${d('ilce')}" autocomplete="address-level2" required${gecersiz('ilce')}>
            ${hata('ilce')}
          </div>
          <div class="alan">
            <label class="alan-etiket" for="sehir">Şehir</label>
            <input class="girdi" id="sehir" name="sehir" value="${d('sehir')}" autocomplete="address-level1" required${gecersiz('sehir')}>
            ${hata('sehir')}
          </div>
          <div class="alan">
            <label class="alan-etiket" for="posta_kodu">Posta kodu</label>
            <input class="girdi" id="posta_kodu" name="posta_kodu" inputmode="numeric" value="${d('posta_kodu')}" autocomplete="postal-code" required${gecersiz('posta_kodu')}>
            ${hata('posta_kodu')}
          </div>
          <div class="alan">
            <label class="alan-etiket" for="musteri_notu">Sipariş notu (isteğe bağlı)</label>
            <input class="girdi" id="musteri_notu" name="musteri_notu" value="${d('musteri_notu')}" placeholder="Kapı zili, teslim saati…">
          </div>
        </div>
      </section>

      <section class="odeme-blok" aria-labelledby="adim-teslimat">
        <h2 id="adim-teslimat"><span>03</span> Teslimat yöntemi</h2>
        <div class="teslimat-secenekleri">${teslimatlar}</div>
      </section>

      <section class="odeme-blok" aria-labelledby="adim-odeme">
        <h2 id="adim-odeme"><span>04</span> Ödeme</h2>
        <div class="odeme-uyari">
          ${ikon('bilgi', 18)}
          <span><b>Bu bir test ödeme akışıdır — gerçek tahsilat yapılmaz.</b> Sağlayıcı: <b>${esc(saglayici.etiket)}</b>. Kart bilgileriniz yalnızca doğrulama için kullanılır, saklanmaz. Başarılı test kartı: <b>4242 4242 4242 4242</b>, red senaryosu için: <b>4000 0000 0000 0002</b>.</span>
        </div>
        <div class="izgara-2">
          <div class="alan alan-tam">
            <label class="alan-etiket" for="kart_adi">Kart üzerindeki ad</label>
            <input class="girdi" id="kart_adi" name="kart_adi" value="${d('kart_adi')}" autocomplete="cc-name" required${gecersiz('kart_adi')}>
            ${hata('kart_adi')}
          </div>
          <div class="alan alan-tam">
            <label class="alan-etiket" for="kart_numarasi">Kart numarası</label>
            <input class="girdi" id="kart_numarasi" name="kart_numarasi" value="${d('kart_numarasi')}" inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000" maxlength="23" required data-kart-numarasi${gecersiz('kart_numarasi')}>
            ${hata('kart_numarasi')}
          </div>
          <div class="alan">
            <label class="alan-etiket" for="son_ay">Son kullanma (AA/YY)</label>
            <div class="izgara-2" style="gap:10px">
              <select class="secim" id="son_ay" name="son_ay" autocomplete="cc-exp-month" required${gecersiz('son_kullanma')}>
                ${Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
                  .map((a) => `<option value="${Number(a)}"${String(Number(deger.son_ay || 0)) === String(Number(a)) ? ' selected' : ''}>${a}</option>`)
                  .join('')}
              </select>
              <select class="secim" id="son_yil" name="son_yil" aria-label="Son kullanma yılı" autocomplete="cc-exp-year" required${gecersiz('son_kullanma')}>
                ${Array.from({ length: 12 }, (_, i) => new Date().getFullYear() + i)
                  .map((y) => `<option value="${y}"${String(deger.son_yil || '') === String(y) ? ' selected' : ''}>${y}</option>`)
                  .join('')}
              </select>
            </div>
            ${hatalar.son_kullanma ? `<p class="alan-hata" id="hata-son_kullanma">${iconUyari()} ${esc(hatalar.son_kullanma)}</p>` : ''}
          </div>
          <div class="alan">
            <label class="alan-etiket" for="cvv">CVV</label>
            <input class="girdi" id="cvv" name="cvv" inputmode="numeric" value="" placeholder="123" maxlength="4" autocomplete="cc-csc" required${gecersiz('cvv')}>
            ${hata('cvv')}
          </div>
        </div>
        <div class="kart-gorsel" style="margin-top:16px">${ikon('kilit', 16)} 256-bit TLS · Kart bilgileri sunucuda saklanmaz · Test sağlayıcı: ${esc(saglayici.kod)}</div>
      </section>

      <div>
        <button class="btn btn-buyuk btn-tam" type="submit">${para(toplam)} — Siparişi tamamla ${ikon('ok', 16)}</button>
        <p class="alan-ipucu" style="text-align:center;margin-top:12px">Siparişi tamamlayarak <a href="/atolye#satis-sozlesmesi" style="text-decoration:underline">satış sözleşmesini</a> kabul etmiş olursunuz. Bu kurulumda ödeme test modundadır.</p>
      </div>
    </form>

    <aside class="odeme-ozet" aria-label="Sipariş özeti">
      <h2>Siparişiniz</h2>
      ${kalemler}
      <div class="ayrac"></div>
      <div class="ozet-satir"><span>Ara toplam</span><span>${para(sepet.araToplam)}</span></div>
      <div class="ozet-satir"><span data-ozet-teslimat-ad>${esc(secili.ad)}</span><span data-ozet-teslimat>${teslimat === 0 ? 'Ücretsiz' : para(teslimat)}</span></div>
      <div class="ayrac"></div>
      <div class="ozet-satir guclu"><span>Toplam</span><span data-ozet-toplam>${para(toplam)}</span></div>
      <div class="ozet-not">${ikon('kalkan', 15)}<span>Fiyatlar KDV dâhildir. Sipariş onayı e-posta ile gönderilir.</span></div>
    </aside>
  </div>`;

  return { baslik: 'Ödeme', aciklama: 'Adres, teslimat ve ödeme bilgileri ile siparişinizi tamamlayın.', icerik, govdeSinifi: 'sayfa-odeme', veriSayfa: 'odeme', yol: '/odeme' };
}

function iconUyari() {
  return ikon('bilgi', 14);
}
