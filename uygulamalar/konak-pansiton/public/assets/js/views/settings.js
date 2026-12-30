// Konak — patron ayarları: otel bilgileri, kurallar, odalar, ekstralar, şifreler, yedek
import { api, esc, fmtMoney, toast, applyBrand, DAY_LONG, brandHtml } from '../util.js';
import { core, confirmModal, openModal, closeModal } from '../core.js';

const S = { view: null, data: null };

const WEEK_DAYS = [
  [1, 'Pazartesi'],
  [2, 'Salı'],
  [3, 'Çarşamba'],
  [4, 'Perşembe'],
  [5, 'Cuma'],
  [6, 'Cumartesi'],
  [0, 'Pazar'],
];

export async function mount(el) {
  S.view = el;
  core.reloader = () => load();
  await load();
}

async function load() {
  try {
    S.data = await api('GET', '/api/manager/overview');
    core.setHotel(S.data.settings);
    render();
  } catch (e) {
    S.view.innerHTML = `<div class="card">${esc(e.message)}</div>`;
  }
}

function render() {
  if (!S.view) return;
  const d = S.data;
  const s = d.settings;
  const cur = s.currency || '₺';

  S.view.innerHTML = `
    <div class="page-head">
      <h2>Ayarlar</h2>
      <div class="spacer"></div>
      <span class="small muted">Buradaki her değişiklik tanıtım sitesine ve bütün ekranlara anında yansır.</span>
    </div>
    ${d.sample ? `<div class="sample-banner"><span>Örnek otel yüklü. Kendi otelinize geçmek için en alttaki “Her şeyi sıfırla” ile kurulum sihirbazına dönebilirsiniz.</span></div>` : ''}

    <div class="settings-grid">
      <!-- OTEL BİLGİLERİ -->
      <section class="card">
        <div class="sec-head"><h3>Otel bilgileri</h3><span class="small muted">Tanıtım sitesinde ve kabukta görünür</span></div>
        <div class="row">
          <div class="field" style="flex:2 1 240px"><label for="s-name">Otel adı</label><input type="text" id="s-name" value="${esc(s.hotelName)}" maxlength="80"></div>
          <div class="field" style="flex:0 1 120px"><label for="s-color">Ana renk</label><input type="color" id="s-color" value="${esc(s.color)}"></div>
        </div>
        <div class="row">
          <div class="field"><label for="s-tag-tr">Slogan (Türkçe)</label><input type="text" id="s-tag-tr" value="${esc(s.tagline_tr)}" maxlength="140"></div>
          <div class="field"><label for="s-tag-en">Slogan (English)</label><input type="text" id="s-tag-en" value="${esc(s.tagline_en)}" maxlength="140"></div>
        </div>
        <div class="row">
          <div class="field"><label for="s-desc-tr">Tanıtım yazısı (Türkçe)</label><textarea id="s-desc-tr" maxlength="1200">${esc(s.description_tr)}</textarea></div>
          <div class="field"><label for="s-desc-en">Description (English)</label><textarea id="s-desc-en" maxlength="1200">${esc(s.description_en)}</textarea></div>
        </div>
        <div class="row">
          <div class="field"><label for="s-phone">Telefon</label><input type="tel" id="s-phone" value="${esc(s.phone)}"></div>
          <div class="field"><label for="s-email">E-posta</label><input type="email" id="s-email" value="${esc(s.email)}"></div>
        </div>
        <div class="row">
          <div class="field" style="flex:2 1 260px"><label for="s-address">Adres</label><input type="text" id="s-address" value="${esc(s.address)}" maxlength="200"></div>
          <div class="field"><label for="s-cur">Para birimi simgesi</label><input type="text" id="s-cur" value="${esc(s.currency)}" maxlength="4"></div>
        </div>
        <div class="row" style="align-items:end">
          <div class="field" style="flex:1 1 260px"><label for="s-logo-file">Logo</label>
            <div class="logo-preview" id="logo-prev">${s.logo ? `<img src="${esc(s.logo)}" alt="logo">` : '<span class="small muted">Logo yok — otel adının ilk harfi kullanılıyor.</span>'}</div>
            <input type="file" id="s-logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml">
          </div>
          <div class="field" style="flex:0 0 auto">
            <label>&nbsp;</label>
            <button class="btn sm" type="button" id="s-logo-clear" ${s.logo ? '' : 'disabled'}>Logoyu kaldır</button>
          </div>
          <div class="field" style="flex:0 0 auto">
            <label>&nbsp;</label>
            <label class="checks" style="border:none;padding:0"><label style="border:none;padding:0"><input type="checkbox" id="s-site" ${s.siteEnabled !== false ? 'checked' : ''}> Tanıtım sitesi yayında</label></label>
          </div>
        </div>
        <div class="modal-foot" style="justify-content:flex-start"><button class="btn primary" type="button" id="save-hotel">Otel bilgilerini kaydet</button></div>
      </section>

      <!-- KURALLAR -->
      <section class="card">
        <div class="sec-head"><h3>Otel kuralları ve oranlar</h3><span class="small muted">Yeni kayıtlara uygulanır; mevcut kayıtlar kendi fiyatını korur</span></div>
        <div class="row">
          <div class="field"><label for="r-in">Giriş saati</label><input type="time" id="r-in" value="${esc(s.checkInTime)}"></div>
          <div class="field"><label for="r-out">Çıkış saati</label><input type="time" id="r-out" value="${esc(s.checkOutTime)}"></div>
          <div class="field"><label for="r-wu">Hafta sonu zammı (%)</label><input type="number" id="r-wu" value="${s.weekendUplift}" min="0" max="200"></div>
        </div>
        <div class="field"><label>Hafta sonu sayılan geceler (gecenin başladığı gün)</label>
          <div class="checks">${WEEK_DAYS.map(([v, l]) => `<label><input type="checkbox" data-day="${v}" ${(s.weekendNights || []).includes(v) ? 'checked' : ''}>${l}</label>`).join('')}</div>
        </div>
        <div class="row">
          <div class="field"><label for="r-cf">Bu yaşın altındaki çocuk ücretsiz</label><input type="number" id="r-cf" value="${s.childFreeUnder}" min="0" max="17"></div>
          <div class="field"><label for="r-ch">Bu yaşa kadar (dahil) yarı ücret</label><input type="number" id="r-ch" value="${s.childHalfUntil}" min="0" max="17"></div>
        </div>
        <div class="row">
          <div class="field"><label for="r-ln">Uzun konaklama kaç geceden başlar</label><input type="number" id="r-ln" value="${s.longStayNights}" min="1" max="60"></div>
          <div class="field"><label for="r-ld">Uzun konaklama indirimi (%)</label><input type="number" id="r-ld" value="${s.longStayDiscount}" min="0" max="90"></div>
        </div>
        <div class="row">
          <div class="field"><label for="r-cd">Ücretsiz iptal kaç gün öncesine kadar</label><input type="number" id="r-cd" value="${s.cancelFreeDays}" min="0" max="60"></div>
          <div class="field"><label for="r-cn">Son gün iptalinde kaç gecelik ücret</label><input type="number" id="r-cn" value="${s.cancelFeeNights}" min="1" max="10"></div>
        </div>
        <div class="modal-foot" style="justify-content:flex-start"><button class="btn primary" type="button" id="save-rules">Kuralları kaydet</button></div>
      </section>

      <!-- ODALAR -->
      <section class="card">
        <div class="sec-head"><h3>Odalar</h3><button class="btn sm primary" type="button" id="add-room">+ Yeni oda</button></div>
        ${d.rooms.length ? d.rooms.map(roomEditHtml).join('') : '<p class="muted">Henüz oda yok. “Yeni oda” ile ekleyin.</p>'}
        ${!d.rooms.length && !d.counts.active ? '<button class="btn" type="button" id="load-sample">Örnek oteli yükle (6 oda + örnek kayıtlar)</button>' : ''}
      </section>

      <!-- EKSTRALAR -->
      <section class="card">
        <div class="sec-head"><h3>Ekstra kalemler</h3><span class="small muted">Resepsiyonun hesap ekranında tek tıkla eklenebilen minibar, yemek gibi kalemler</span></div>
        <div id="extras-list">
          ${(d.extras || [])
            .map(
              (x, i) => `<div class="row" data-ex="${i}" style="align-items:end;margin-bottom:6px">
              <div class="field" style="flex:2 1 160px"><label>Türkçe ad</label><input type="text" data-k="name_tr" value="${esc(x.name_tr)}"></div>
              <div class="field" style="flex:1.4 1 120px"><label>English</label><input type="text" data-k="name_en" value="${esc(x.name_en || '')}"></div>
              <div class="field" style="flex:1 1 90px"><label>Tutar (${esc(cur)})</label><input type="number" data-k="price" value="${x.price}" min="0" step="1"></div>
              <div class="field" style="flex:1 1 110px"><label>Birim</label><select data-k="unit"><option value="adet" ${x.unit === 'adet' ? 'selected' : ''}>adet</option><option value="gece" ${x.unit === 'gece' ? 'selected' : ''}>gece başına</option></select></div>
              <button class="btn ghost" type="button" data-ex-del="${i}" title="Sil">✕</button>
            </div>`
            )
            .join('')}
        </div>
        <div class="row" style="margin-top:6px">
          <button class="btn sm" type="button" id="add-extra">+ Kalem ekle</button>
          <button class="btn sm primary" type="button" id="save-extras">Ekstraları kaydet</button>
        </div>
      </section>

      <!-- ŞİFRELER -->
      <section class="card">
        <div class="sec-head"><h3>Ekran şifreleri</h3><span class="small muted">Her ekran yalnız kendi şifresiyle açılır. En az 4 karakter.</span></div>
        ${[
          ['reception', 'Resepsiyon'],
          ['housekeeping', 'Kat görevlisi'],
          ['manager', 'Patron'],
        ]
          .map(
            ([role, label]) => `<div class="row" style="align-items:end">
              <div class="field" style="flex:1 1 200px"><label for="pw-${role}">${label} — yeni şifre</label><input type="password" id="pw-${role}" autocomplete="new-password" placeholder="Yeni şifre"></div>
              <button class="btn sm" type="button" data-pw="${role}">${label} şifresini değiştir</button>
            </div>`
          )
          .join('')}
        <p class="hint">Patron şifresini unutursanız: sunucu klasöründeki veri dosyası (data/db.json) silinmeden önce yedek alın; şifre sıfırlama için kurulum gerekir.</p>
      </section>

      <!-- YEDEK -->
      <section class="card">
        <div class="sec-head"><h3>Yedek, geri yükleme ve sıfırlama</h3></div>
        <div class="row" style="align-items:center">
          <a class="btn" href="/api/manager/backup" download>Yedek al (.json dosyası)</a>
          <div style="flex:2 1 260px">
            <label class="label" for="restore-file">Yedekten geri yükle</label>
            <input type="file" id="restore-file" accept="application/json,.json">
          </div>
        </div>
        <p class="hint">Yedek dosyası bütün odaları, kayıtları, hesapları ve ayarları içerir. Geri yükleme mevcut verinin üzerine yazar.</p>
        <hr style="border:none;border-top:1px solid var(--line);margin:14px 0">
        <div class="row">
          <button class="btn" type="button" id="wipe-bookings">Bütün kayıtları sil (odalar ve ayarlar kalır)</button>
          <button class="btn danger" type="button" id="wipe-all">Her şeyi sıfırla — kurulum sihirbazına dön</button>
        </div>
      </section>
    </div>`;

  bindHotel(s);
  bindRules();
  bindRooms();
  bindExtras();
  bindPasswords();
  bindBackup(d);
}

function roomEditHtml(r) {
  return `<details class="room-edit" data-room="${esc(r.id)}">
    <summary>
      <b>${esc(r.code)} · ${esc(r.name_tr)}</b>
      <span class="small muted">${esc(r.type_tr || '')} · ${r.capacity} kişi · ${fmtMoney(r.basePrice, S.data.settings.currency)}/kişi-gece${r.active === false ? ' · (yayında değil)' : ''}</span>
      <span class="spacer"></span>
    </summary>
    <div class="row" style="margin-top:10px">
      <div class="field" style="flex:0 1 90px"><label>Kod</label><input type="text" data-k="code" value="${esc(r.code)}"></div>
      <div class="field" style="flex:1 1 140px"><label>Ad (TR)</label><input type="text" data-k="name_tr" value="${esc(r.name_tr)}"></div>
      <div class="field" style="flex:1 1 140px"><label>Name (EN)</label><input type="text" data-k="name_en" value="${esc(r.name_en || '')}"></div>
      <div class="field" style="flex:1 1 150px"><label>Tür (TR)</label><input type="text" data-k="type_tr" value="${esc(r.type_tr || '')}"></div>
    </div>
    <div class="row">
      <div class="field" style="flex:1 1 150px"><label>Type (EN)</label><input type="text" data-k="type_en" value="${esc(r.type_en || '')}"></div>
      <div class="field" style="flex:0 1 100px"><label>Kapasite</label><input type="number" data-k="capacity" value="${r.capacity}" min="1" max="12"></div>
      <div class="field" style="flex:0 1 120px"><label>Kişi başı ₺/gece</label><input type="number" data-k="basePrice" value="${r.basePrice}" min="0" step="10"></div>
      <div class="field" style="flex:0 1 80px"><label>Kat</label><input type="number" data-k="floor" value="${r.floor || 1}" min="0" max="30"></div>
      <div class="field" style="flex:0 1 80px"><label>m²</label><input type="number" data-k="size" value="${r.size || 0}" min="0"></div>
    </div>
    <div class="row">
      <div class="field"><label>Yataklar (TR)</label><input type="text" data-k="beds_tr" value="${esc(r.beds_tr || '')}"></div>
      <div class="field"><label>Beds (EN)</label><input type="text" data-k="beds_en" value="${esc(r.beds_en || '')}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Özellikler (TR, virgülle)</label><input type="text" data-k="features_tr" value="${esc((r.features_tr || []).join(', '))}"></div>
      <div class="field"><label>Features (EN, comma separated)</label><input type="text" data-k="features_en" value="${esc((r.features_en || []).join(', '))}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Açıklama (TR)</label><textarea data-k="description_tr">${esc(r.description_tr || '')}</textarea></div>
      <div class="field"><label>Description (EN)</label><textarea data-k="description_en">${esc(r.description_en || '')}</textarea></div>
    </div>
    <div class="row" style="align-items:end">
      <div class="field" style="flex:2 1 240px"><label>Fotoğraf (dosya yolu ya da adres, satır satır)</label><textarea data-k="photos" style="min-height:56px">${esc((r.photos || []).join('\n'))}</textarea></div>
      <div class="field" style="flex:1 1 200px"><label>ya da fotoğraf yükle</label><input type="file" accept="image/*" data-k="photo_file"></div>
    </div>
    <div class="row" style="align-items:center;justify-content:space-between">
      <label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-k="active" ${r.active !== false ? 'checked' : ''}> Tanıtım sitesinde göster</label>
      <div style="display:flex;gap:6px">
        <button class="btn sm danger" type="button" data-room-del="${esc(r.id)}">Odayı sil</button>
        <button class="btn sm primary" type="button" data-room-save="${esc(r.id)}">Odayı kaydet</button>
      </div>
    </div>
  </details>`;
}

function bindHotel(s) {
  const view = S.view;
  view.querySelector('#s-color').addEventListener('input', (e) => {
    applyBrand(document.documentElement, e.target.value);
    const b = document.getElementById('brand');
    if (b && core.hotel) b.innerHTML = brandHtml({ ...core.hotel, color: e.target.value });
  });
  let logoVal = s.logo || '';
  const prev = view.querySelector('#logo-prev');
  const clearBtn = view.querySelector('#s-logo-clear');
  view.querySelector('#s-logo-file').addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 1.5 * 1024 * 1024) return toast('Logo 1,5 MB\u2019tan büyük olamaz.', 'err');
    const fr = new FileReader();
    fr.onload = () => {
      logoVal = String(fr.result);
      prev.innerHTML = `<img src="${logoVal}" alt="logo">`;
      clearBtn.disabled = false;
    };
    fr.readAsDataURL(f);
  });
  clearBtn.addEventListener('click', () => {
    logoVal = '';
    prev.innerHTML = '<span class="small muted">Logo kaldırıldı — kaydedince otel adının ilk harfi kullanılır.</span>';
    clearBtn.disabled = true;
  });

  view.querySelector('#save-hotel').addEventListener('click', async () => {
    const payload = {
      hotelName: view.querySelector('#s-name').value.trim(),
      color: view.querySelector('#s-color').value,
      tagline_tr: view.querySelector('#s-tag-tr').value.trim(),
      tagline_en: view.querySelector('#s-tag-en').value.trim(),
      description_tr: view.querySelector('#s-desc-tr').value.trim(),
      description_en: view.querySelector('#s-desc-en').value.trim(),
      phone: view.querySelector('#s-phone').value.trim(),
      email: view.querySelector('#s-email').value.trim(),
      address: view.querySelector('#s-address').value.trim(),
      currency: view.querySelector('#s-cur').value.trim() || '₺',
      logo: logoVal,
      siteEnabled: view.querySelector('#s-site').checked,
    };
    if (!payload.hotelName) return toast('Otel adı boş olamaz.', 'err');
    try {
      await api('PUT', '/api/manager/settings', payload);
      toast('Otel bilgileri kaydedildi', 'ok');
      await load();
    } catch (e) {
      toast(e.message, 'err');
    }
  });
}

function bindRules() {
  const view = S.view;
  view.querySelector('#save-rules').addEventListener('click', async () => {
    const num = (id) => Number(view.querySelector(id).value);
    const payload = {
      checkInTime: view.querySelector('#r-in').value || '14:00',
      checkOutTime: view.querySelector('#r-out').value || '11:00',
      weekendUplift: num('#r-wu'),
      weekendNights: [...view.querySelectorAll('[data-day]:checked')].map((c) => Number(c.dataset.day)),
      childFreeUnder: num('#r-cf'),
      childHalfUntil: num('#r-ch'),
      longStayNights: num('#r-ln'),
      longStayDiscount: num('#r-ld'),
      cancelFreeDays: num('#r-cd'),
      cancelFeeNights: num('#r-cn'),
    };
    try {
      await api('PUT', '/api/manager/settings', payload);
      toast('Kurallar kaydedildi', 'ok');
      await load();
    } catch (e) {
      toast(e.message, 'err');
    }
  });
}

function readRoomFrom(details) {
  const get = (k) => details.querySelector(`[data-k="${k}"]`);
  const lines = (v) =>
    String(v || '')
      .split(/[\n,]+/)
      .map((x) => x.trim())
      .filter(Boolean);
  return {
    code: get('code').value.trim(),
    name_tr: get('name_tr').value.trim(),
    name_en: get('name_en').value.trim(),
    type_tr: get('type_tr').value.trim(),
    type_en: get('type_en').value.trim(),
    capacity: Number(get('capacity').value) || 2,
    basePrice: Number(get('basePrice').value),
    floor: Number(get('floor').value) || 1,
    size: Number(get('size').value) || 0,
    beds_tr: get('beds_tr').value.trim(),
    beds_en: get('beds_en').value.trim(),
    features_tr: lines(get('features_tr').value),
    features_en: lines(get('features_en').value),
    description_tr: get('description_tr').value.trim(),
    description_en: get('description_en').value.trim(),
    photos: lines(get('photos').value),
    active: get('active').checked,
  };
}

function bindRooms() {
  const view = S.view;
  view.querySelectorAll('[data-room-save]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const details = btn.closest('.room-edit');
      const payload = readRoomFrom(details);
      if (!payload.name_tr) return toast('Oda adı boş olamaz.', 'err');
      if (!Number.isFinite(payload.basePrice) || payload.basePrice < 0) return toast('Fiyat geçersiz.', 'err');
      try {
        await api('PATCH', `/api/manager/rooms/${btn.dataset.roomSave}`, payload);
        toast('Oda kaydedildi', 'ok');
        await load();
      } catch (e) {
        toast(e.message, 'err');
      }
    })
  );
  view.querySelectorAll('[data-room-del]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const details = btn.closest('.room-edit');
      const name = details.querySelector('summary b').textContent;
      confirmModal({
        title: 'Odayı sil',
        text: `${name} odası silinecek. Açık kaydı olan oda silinemez.`,
        okLabel: 'Sil',
        danger: true,
        onOk: async () => {
          try {
            await api('DELETE', `/api/manager/rooms/${btn.dataset.roomDel}`);
            toast('Oda silindi');
            closeModal();
            await load();
          } catch (e) {
            toast(e.message, 'err');
          }
        },
      });
    })
  );
  view.querySelectorAll('.room-edit input[type=file]').forEach((inp) =>
    inp.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (f.size > 600 * 1024) return toast('Fotoğraf 600 KB\u2019tan büyük olamaz; dosya yolunu yazabilirsiniz.', 'err');
      const fr = new FileReader();
      fr.onload = () => {
        const ta = inp.closest('.room-edit').querySelector('[data-k="photos"]');
        ta.value = String(fr.result);
        toast('Fotoğraf yüklendi — kaydetmeyi unutmayın.');
      };
      fr.readAsDataURL(f);
    })
  );

  view.querySelector('#add-room')?.addEventListener('click', () => {
    const m = openModal(`
      <div class="modal-head"><h3>Yeni oda</h3><button class="x-btn" data-close aria-label="Kapat">×</button></div>
      <form id="new-room-form">
        <div class="row">
          <div class="field" style="flex:0 1 90px"><label>Kod</label><input type="text" id="nr-code" value="${101 + S.data.rooms.length}" maxlength="12"></div>
          <div class="field"><label>Ad (TR) *</label><input type="text" id="nr-name" required></div>
          <div class="field"><label>Name (EN)</label><input type="text" id="nr-name-en"></div>
        </div>
        <div class="row">
          <div class="field"><label>Tür (TR)</label><input type="text" id="nr-type" value="Çift Kişilik Oda"></div>
          <div class="field"><label>Kapasite</label><input type="number" id="nr-cap" value="2" min="1" max="12"></div>
          <div class="field"><label>Kişi başı fiyat (₺/gece) *</label><input type="number" id="nr-price" min="0" step="10" required></div>
          <div class="field" style="flex:0 1 80px"><label>Kat</label><input type="number" id="nr-floor" value="1" min="0"></div>
        </div>
        <div class="modal-foot">
          <button class="btn ghost" type="button" data-close>Vazgeç</button>
          <button class="btn primary" type="submit">Odayı ekle</button>
        </div>
      </form>`);
    m.querySelector('#new-room-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        code: m.querySelector('#nr-code').value.trim(),
        name_tr: m.querySelector('#nr-name').value.trim(),
        name_en: m.querySelector('#nr-name-en').value.trim(),
        type_tr: m.querySelector('#nr-type').value.trim(),
        type_en: m.querySelector('#nr-type').value.trim(),
        capacity: Number(m.querySelector('#nr-cap').value) || 2,
        basePrice: Number(m.querySelector('#nr-price').value),
        floor: Number(m.querySelector('#nr-floor').value) || 1,
      };
      try {
        await api('POST', '/api/manager/rooms', payload);
        toast('Oda eklendi', 'ok');
        closeModal();
        await load();
      } catch (err) {
        toast(err.message, 'err');
      }
    });
  });

  view.querySelector('#load-sample')?.addEventListener('click', () => {
    confirmModal({
      title: 'Örnek oteli yükle',
      text: '6 oda, örnek ekstralar ve örnek kayıtlar yüklenecek. Otelinizin adı korunur. İstediğiniz zaman “Her şeyi sıfırla” ile temizleyebilirsiniz.',
      okLabel: 'Yükle',
      onOk: async () => {
        try {
          await api('POST', '/api/manager/sample');
          toast('Örnek otel yüklendi', 'ok');
          closeModal();
          await load();
        } catch (e) {
          toast(e.message, 'err');
        }
      },
    });
  });
}

function readExtras() {
  const view = S.view;
  const out = [];
  view.querySelectorAll('#extras-list [data-ex]').forEach((row) => {
    const get = (k) => row.querySelector(`[data-k="${k}"]`).value;
    const name = get('name_tr').trim();
    if (!name) return;
    out.push({
      id: S.data.extras?.[Number(row.dataset.ex)]?.id,
      name_tr: name,
      name_en: get('name_en').trim(),
      price: Number(get('price')) || 0,
      unit: get('unit'),
    });
  });
  return out;
}

function bindExtras() {
  const view = S.view;
  view.querySelector('#add-extra')?.addEventListener('click', () => {
    S.data.extras = readExtras();
    S.data.extras.push({ name_tr: '', name_en: '', price: 0, unit: 'adet' });
    render();
  });
  view.querySelectorAll('[data-ex-del]').forEach((btn) =>
    btn.addEventListener('click', () => {
      S.data.extras = readExtras();
      S.data.extras.splice(Number(btn.dataset.exDel), 1);
      render();
    })
  );
  view.querySelector('#save-extras')?.addEventListener('click', async () => {
    try {
      await api('PUT', '/api/manager/settings', { extras: readExtras() });
      toast('Ekstralar kaydedildi', 'ok');
      await load();
    } catch (e) {
      toast(e.message, 'err');
    }
  });
}

function bindPasswords() {
  S.view.querySelectorAll('[data-pw]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const role = btn.dataset.pw;
      const inp = S.view.querySelector(`#pw-${role}`);
      const pw = inp.value;
      if (pw.length < 4) return toast('Şifre en az 4 karakter olmalı.', 'err');
      try {
        await api('PUT', '/api/manager/staff', { role, password: pw });
        inp.value = '';
        toast('Şifre değiştirildi', 'ok');
      } catch (e) {
        toast(e.message, 'err');
      }
    })
  );
}

function bindBackup(d) {
  const view = S.view;
  view.querySelector('#restore-file').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return toast('Dosya okunamadı; geçerli bir Konak yedeği değil.', 'err');
    }
    const data = parsed.data && parsed.app === 'konak' ? parsed.data : null;
    if (!data || !Array.isArray(data.rooms) || !Array.isArray(data.bookings)) return toast('Bu dosya bir Konak yedeği değil.', 'err');
    e.target.value = '';
    confirmModal({
      title: 'Yedeği geri yükle',
      text: `Yedekte ${data.rooms.length} oda, ${data.bookings.length} kayıt var (alınma: ${String(parsed.exportedAt || '').slice(0, 10)}).\n\nMevcut verilerin tamamı bu yedekle değiştirilecek. Emin misiniz?`,
      okLabel: 'Geri yükle',
      danger: true,
      onOk: async () => {
        try {
          const res = await api('POST', '/api/manager/restore', { data });
          toast(`Yedek geri yüklendi: ${res.rooms} oda, ${res.bookings} kayıt`, 'ok');
          closeModal();
          await load();
        } catch (err) {
          toast(err.message, 'err');
        }
      },
    });
  });

  view.querySelector('#wipe-bookings').addEventListener('click', () => {
    confirmModal({
      title: 'Bütün kayıtları sil',
      text: 'Bütün rezervasyonlar, hesaplar, ödemeler ve temizlik durumları silinir. Odalar, ayarlar ve şifreler kalır. Bu işlem geri alınamaz.',
      okLabel: 'Kayıtları sil',
      danger: true,
      onOk: async () => {
        try {
          await api('POST', '/api/manager/wipe', { target: 'bookings' });
          toast('Bütün kayıtlar silindi', 'ok');
          closeModal();
          await load();
        } catch (e) {
          toast(e.message, 'err');
        }
      },
    });
  });

  view.querySelector('#wipe-all').addEventListener('click', () => {
    confirmModal({
      title: 'Her şeyi sıfırla',
      text: 'Odalar, kayıtlar, ayarlar ve şifreler dahil her şey silinir; program ilk kurulum sihirbazına döner.\n\nÖnce yedek almanız önerilir. Bu işlem geri alınamaz.',
      okLabel: 'Her şeyi sıfırla',
      danger: true,
      onOk: async () => {
        try {
          const res = await api('POST', '/api/manager/wipe', { target: 'all' });
          if (res.setupCompleted === false) location.href = '/kurulum';
        } catch (e) {
          toast(e.message, 'err');
        }
      },
    });
  });
}
