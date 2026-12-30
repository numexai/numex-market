// Konak — ilk açılış kurulum sihirbazı
import { api, esc, toast, applyBrand, fmtMoney } from './util.js';

const STEP_NAMES = ['Otel bilgileri', 'Odalar', 'Kurallar', 'Şifreler', 'Başlangıç'];

const state = {
  step: 0,
  hotel: { hotelName: '', tagline_tr: 'Eski bir taş konağın sıcaklığı, bugünün sadeliği', tagline_en: 'The warmth of an old stone mansion, today\u2019s simplicity', phone: '', email: '', address: '', logo: '', color: '#8a4b2a' },
  rooms: [{ code: '101', name_tr: '', name_en: '', type_tr: 'Çift Kişilik Oda', capacity: 2, basePrice: '', floor: 1 }],
  rules: { checkInTime: '14:00', checkOutTime: '11:00', weekendUplift: 20, weekendNights: [5, 6], childFreeUnder: 6, childHalfUntil: 12, longStayNights: 7, longStayDiscount: 10, cancelFreeDays: 3, cancelFeeNights: 1 },
  passwords: { reception: '', housekeeping: '', manager: '' },
  sample: true,
};

const $step = document.getElementById('step');
const $steps = document.getElementById('steps');

function renderSteps() {
  $steps.innerHTML = STEP_NAMES.map((n, i) => `<span class="${i === state.step ? 'on' : i < state.step ? 'done' : ''}">${i + 1}. ${esc(n)}</span>`).join('');
}

function foot(prevLabel = 'Geri', nextLabel = 'Devam et') {
  return `<div class="modal-foot" style="justify-content:space-between">
    <button class="btn ghost" type="button" id="btn-prev" ${state.step === 0 ? 'disabled' : ''}>${prevLabel}</button>
    <button class="btn primary" type="button" id="btn-next">${nextLabel}</button>
  </div>`;
}

const DAYS = [
  [1, 'Pazartesi'], [2, 'Salı'], [3, 'Çarşamba'], [4, 'Perşembe'], [5, 'Cuma'], [6, 'Cumartesi'], [0, 'Pazar'],
];

function render() {
  renderSteps();
  applyBrand(document.documentElement, state.hotel.color);
  if (state.step === 0) renderIntro();
  else if (state.step === 1) renderRooms();
  else if (state.step === 2) renderRules();
  else if (state.step === 3) renderPasswords();
  else renderStart();
}

function renderIntro() {
  const h = state.hotel;
  $step.innerHTML = `
    <h2>Hoş geldiniz</h2>
    <p class="muted">Önce otelinizin adını ve nasıl görüneceğini yazın. Bu bilgiler tanıtım sitenizde ve bütün ekranlarda görünür.</p>
    <div class="row">
      <div class="field" style="flex:2 1 260px"><label for="h-name">Otel adı *</label><input type="text" id="h-name" value="${esc(h.hotelName)}" placeholder="Örn. Taş Konak Pansiyon" maxlength="80"></div>
      <div class="field" style="flex:0 1 130px"><label for="h-color">Ana renk</label><input type="color" id="h-color" value="${esc(h.color)}"></div>
    </div>
    <div class="row">
      <div class="field"><label for="h-tag">Slogan (Türkçe)</label><input type="text" id="h-tag" value="${esc(h.tagline_tr)}" maxlength="140"></div>
      <div class="field"><label for="h-tag-en">Slogan (İngilizce)</label><input type="text" id="h-tag-en" value="${esc(h.tagline_en)}" maxlength="140"></div>
    </div>
    <div class="row">
      <div class="field"><label for="h-phone">Telefon</label><input type="tel" id="h-phone" value="${esc(h.phone)}" placeholder="Örn. 0 (XXX) XXX XX XX"></div>
      <div class="field"><label for="h-email">E-posta</label><input type="email" id="h-email" value="${esc(h.email)}"></div>
    </div>
    <div class="field"><label for="h-addr">Adres</label><input type="text" id="h-addr" value="${esc(h.address)}" maxlength="200"></div>
    <div class="field"><label for="h-logo">Logo (isteğe bağlı)</label>
      <div class="logo-preview"><span id="logo-prev">${h.logo ? `<img src="${esc(h.logo)}" alt="logo">` : '<span class="mono" style="width:48px;height:48px;border-radius:12px;background:var(--brand);color:#fff;display:grid;place-items:center;font-family:var(--serif);font-size:22px">' + esc((h.hotelName || 'K')[0]) + '</span>'}</span>
      <input type="file" id="h-logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" style="max-width:280px"></div>
      <span class="hint">Logo yoksa otel adının ilk harfi kullanılır.</span>
    </div>
    <div class="card pad-sm" style="background:var(--brand-soft);border-color:var(--brand-line)">
      <div class="small muted">Önizleme</div>
      <div style="display:flex;align-items:center;gap:10px;margin-top:6px">
        <span id="prev-mark" class="mono" style="width:38px;height:38px;border-radius:10px;background:var(--brand);color:#fff;display:grid;place-items:center;font-family:var(--serif);font-size:20px">${esc((h.hotelName || 'K')[0])}</span>
        <b style="font-family:var(--serif);font-size:20px" id="prev-name">${esc(h.hotelName || 'Otel adı')}</b>
      </div>
    </div>
    ${foot('Geri', 'Odalar')}`;

  const sync = () => {
    state.hotel.hotelName = document.getElementById('h-name').value.trim();
    state.hotel.tagline_tr = document.getElementById('h-tag').value.trim();
    state.hotel.tagline_en = document.getElementById('h-tag-en').value.trim();
    state.hotel.phone = document.getElementById('h-phone').value.trim();
    state.hotel.email = document.getElementById('h-email').value.trim();
    state.hotel.address = document.getElementById('h-addr').value.trim();
    document.getElementById('prev-name').textContent = state.hotel.hotelName || 'Otel adı';
    const mark = document.getElementById('prev-mark');
    mark.textContent = (state.hotel.hotelName || 'K')[0].toLocaleUpperCase('tr-TR');
  };
  $step.querySelectorAll('input[type=text],input[type=tel],input[type=email]').forEach((i) => i.addEventListener('input', sync));
  document.getElementById('h-color').addEventListener('input', (e) => {
    state.hotel.color = e.target.value;
    applyBrand(document.documentElement, state.hotel.color);
  });
  document.getElementById('h-logo').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) return toast('Logo 1,5 MB\u2019tan büyük olamaz.', 'err');
    const fr = new FileReader();
    fr.onload = () => {
      state.hotel.logo = String(fr.result);
      document.getElementById('logo-prev').innerHTML = `<img src="${state.hotel.logo}" alt="logo" style="height:52px">`;
    };
    fr.readAsDataURL(file);
  });
  bindFoot(() => validateIntro(), () => next());
}

function validateIntro() {
  const name = document.getElementById('h-name').value.trim();
  if (!name) {
    toast('Otel adını yazın.', 'err');
    return false;
  }
  return true;
}

function renderRooms() {
  $step.innerHTML = `
    <h2>Odalarınız</h2>
    <p class="muted">Her oda için kısa bir ad, kapasite ve <b>kişi başı gecelik</b> fiyat yazın. Fiyatları sonra Ayarlar’dan değiştirebilirsiniz.</p>
    <div id="rooms"></div>
    <button class="btn" type="button" id="add-room">+ Oda ekle</button>
    <p class="hint" style="margin-top:10px">Örnek otelle denemek isterseniz bu adımı boş geçip son adımda “Örnek otelle dene”yi seçebilirsiniz.</p>
    ${foot('Geri', 'Kurallar')}`;

  const draw = () => {
    const box = document.getElementById('rooms');
    box.innerHTML = state.rooms
      .map(
        (r, i) => `<div class="room-row" data-i="${i}">
        <div class="field"><label>Kod</label><input type="text" data-k="code" value="${esc(r.code)}" maxlength="12" placeholder="101"></div>
        <div class="field"><label>Oda adı *</label><input type="text" data-k="name_tr" value="${esc(r.name_tr)}" maxlength="60" placeholder="Örn. Zeytin"></div>
        <div class="field"><label>Oda türü</label><input type="text" data-k="type_tr" value="${esc(r.type_tr)}" maxlength="80"></div>
        <div class="field"><label>Kapasite</label><input type="number" data-k="capacity" value="${r.capacity}" min="1" max="12"></div>
        <div class="field"><label>Kişi başı ₺/gece *</label><input type="number" data-k="basePrice" value="${r.basePrice}" min="0" step="10" placeholder="1200"></div>
        <button class="btn ghost rm-del" type="button" title="Odayı sil" data-del="${i}" ${state.rooms.length <= 1 ? 'disabled' : ''}>✕</button>
      </div>`
      )
      .join('');
    box.querySelectorAll('input').forEach((inp) =>
      inp.addEventListener('input', () => {
        const i = Number(inp.closest('.room-row').dataset.i);
        const k = inp.dataset.k;
        state.rooms[i][k] = k === 'capacity' || k === 'basePrice' ? inp.value === '' ? '' : Number(inp.value) : inp.value;
      })
    );
    box.querySelectorAll('[data-del]').forEach((b) =>
      b.addEventListener('click', () => {
        state.rooms.splice(Number(b.dataset.del), 1);
        draw();
      })
    );
  };
  draw();
  document.getElementById('add-room').addEventListener('click', () => {
    const n = state.rooms.length + 1;
    state.rooms.push({ code: String(100 + n), name_tr: '', name_en: '', type_tr: 'Çift Kişilik Oda', capacity: 2, basePrice: '', floor: 1 });
    draw();
  });
  bindFoot(() => true, () => {
    if (!state.sample) {
      const valid = state.rooms.filter((r) => String(r.name_tr || '').trim() && Number(r.basePrice) >= 0 && r.basePrice !== '');
      if (!valid.length) {
        toast('En az bir oda için ad ve fiyat yazın (ya da son adımda örnek oteli seçin).', 'err');
        return false;
      }
      state.rooms = valid;
    // NUMEX-DÜZELTME (2026-12-30): Odalar adımında "Devam" doğrulama yapıyor ama next() çağırmıyordu; sihirbaz ilerlemiyordu.
    }
    next();
    return false;
  });
}

function renderRules() {
  const r = state.rules;
  $step.innerHTML = `
    <h2>Otel kuralları</h2>
    <p class="muted">Bu oranlar bütün fiyat hesaplarına uygulanır; sonra Ayarlar’dan değiştirebilirsiniz.</p>
    <div class="row">
      <div class="field"><label for="r-in">Giriş saati</label><input type="time" id="r-in" value="${esc(r.checkInTime)}"></div>
      <div class="field"><label for="r-out">Çıkış saati</label><input type="time" id="r-out" value="${esc(r.checkOutTime)}"></div>
    </div>
    <div class="row">
      <div class="field"><label for="r-wu">Hafta sonu zammı (%)</label><input type="number" id="r-wu" value="${r.weekendUplift}" min="0" max="200"></div>
      <div class="field" style="flex:2 1 320px"><label>Hafta sonu geceleri (zam uygulanan geceler)</label>
        <div class="checks">${DAYS.map(([v, l]) => `<label><input type="checkbox" data-day="${v}" ${r.weekendNights.includes(v) ? 'checked' : ''}>${l}</label>`).join('')}</div>
      </div>
    </div>
    <div class="row">
      <div class="field"><label for="r-cf">Bu yaşın altındaki çocuk ücretsiz</label><input type="number" id="r-cf" value="${r.childFreeUnder}" min="0" max="17"></div>
      <div class="field"><label for="r-ch">Bu yaşa kadar (dahil) yarı ücret</label><input type="number" id="r-ch" value="${r.childHalfUntil}" min="0" max="17"></div>
    </div>
    <div class="row">
      <div class="field"><label for="r-ln">Uzun konaklama kaç geceden başlar</label><input type="number" id="r-ln" value="${r.longStayNights}" min="1" max="60"></div>
      <div class="field"><label for="r-ld">Uzun konaklama indirimi (%)</label><input type="number" id="r-ld" value="${r.longStayDiscount}" min="0" max="90"></div>
    </div>
    <div class="row">
      <div class="field"><label for="r-cd">Ücretsiz iptal kaç gün öncesine kadar</label><input type="number" id="r-cd" value="${r.cancelFreeDays}" min="0" max="60"></div>
      <div class="field"><label for="r-cn">Son gün iptalinde kaç gecelik ücret alınır</label><input type="number" id="r-cn" value="${r.cancelFeeNights}" min="1" max="10"></div>
    </div>
    <p class="hint">Varsayılanlar: giriş 14.00, çıkış 11.00; Cuma ve Cumartesi geceleri %20 zamlı; 6 yaşından küçük ücretsiz, 6–12 yaş yarı ücret; 7 gece ve üstüne %10 indirim; girişe 3 günden az kala iptalde 1 gecelik ücret.</p>
    ${foot('Geri', 'Şifreler')}`;
  bindFoot(() => {
    const val = (id) => Number(document.getElementById(id).value);
    const nr = {
      checkInTime: document.getElementById('r-in').value || '14:00',
      checkOutTime: document.getElementById('r-out').value || '11:00',
      weekendUplift: val('r-wu'),
      weekendNights: [...$step.querySelectorAll('[data-day]:checked')].map((c) => Number(c.dataset.day)),
      childFreeUnder: val('r-cf'),
      childHalfUntil: val('r-ch'),
      longStayNights: val('r-ln'),
      longStayDiscount: val('r-ld'),
      cancelFreeDays: val('r-cd'),
      cancelFeeNights: val('r-cn'),
    };
    if (nr.childHalfUntil < nr.childFreeUnder) {
      toast('Yarı ücret yaş sınırı, ücretsiz sınırından küçük olamaz.', 'err');
      return false;
    }
    if (!(nr.weekendUplift >= 0 && nr.weekendUplift <= 200)) {
      toast('Hafta sonu zammı 0–200 arasında olmalı.', 'err');
      return false;
    }
    state.rules = nr;
    // NUMEX-DÜZELTME (2026-12-30): Kurallar adımında "Devam" bir sonraki adıma geçmiyordu.
    next();
    return false;
  });
}

function renderPasswords() {
  $step.innerHTML = `
    <h2>Giriş şifreleri</h2>
    <p class="muted">Üç ayrı ekran, üç ayrı şifre. Herkes yalnız kendi ekranını görür. Şifreler en az 4 karakter olmalı; sonra Ayarlar’dan değiştirebilirsiniz.</p>
    <div class="row">
      <div class="field"><label for="p-rec">Resepsiyon şifresi *</label><input type="password" id="p-rec" value="${esc(state.passwords.reception)}" autocomplete="new-password"></div>
      <div class="field"><label for="p-hk">Kat görevlisi şifresi *</label><input type="password" id="p-hk" value="${esc(state.passwords.housekeeping)}" autocomplete="new-password"></div>
      <div class="field"><label for="p-mng">Patron (sahibi) şifresi *</label><input type="password" id="p-mng" value="${esc(state.passwords.manager)}" autocomplete="new-password"></div>
    </div>
    <p class="hint">Bu şifreleri bir yere yazın. Kurulumdan sonra girişte hangi ekranı seçtiğinize göre ilgili şifreyi kullanacaksınız: /panel</p>
    ${foot('Geri', 'Başlangıç')}`;
  bindFoot(() => {
    state.passwords = {
      reception: document.getElementById('p-rec').value,
      housekeeping: document.getElementById('p-hk').value,
      manager: document.getElementById('p-mng').value,
    };
    for (const [k, v] of Object.entries(state.passwords)) {
      if (String(v).length < 4) {
        toast(`${k === 'reception' ? 'Resepsiyon' : k === 'housekeeping' ? 'Kat görevlisi' : 'Patron'} şifresi en az 4 karakter olmalı.`, 'err');
        return false;
      }
    }
    // NUMEX-DÜZELTME (2026-12-30): Şifreler adımında "Devam" bir sonraki adıma geçmiyordu.
    next();
    return false;
  });
}

function renderStart() {
  const cur = '₺';
  $step.innerHTML = `
    <h2>Son adım</h2>
    <p class="muted">Nasıl başlamak istersiniz?</p>
    <div class="choice-cards">
      <button type="button" class="choice-card ${state.sample ? 'sel' : ''}" data-sample="1">
        <b>Örnek otelle dene</b>
        <span>6 odalı örnek bir konak, örnek kayıtlar ve misafirlerle programı dener, sonra tek düğmeyle hepsini silersiniz. Oda listeniz kaydedilmez.</span>
      </button>
      <button type="button" class="choice-card ${!state.sample ? 'sel' : ''}" data-sample="0">
        <b>Kendi odalarımla başla</b>
        <span>Yazdığınız ${state.rooms.length} oda, kurallar ve otel bilgileriyle boş bir defterle başlarsınız: ${state.rooms.map((r) => esc(r.code + ' ' + (r.name_tr || '—'))).join(', ')}</span>
      </button>
    </div>
    <div class="card pad-sm" style="margin-top:14px;background:var(--surface-2)">
      <div class="small muted" style="margin-bottom:4px">Özet</div>
      <div class="small"><b>Otel:</b> ${esc(state.hotel.hotelName || '—')}</div>
      <div class="small"><b>Odalar:</b> ${state.sample ? 'Örnek otelin 6 odası' : state.rooms.length + ' oda'}</div>
      <div class="small"><b>Kurallar:</b> giriş ${esc(state.rules.checkInTime)} · çıkış ${esc(state.rules.checkOutTime)} · hafta sonu +%${state.rules.weekendUplift} · ${state.rules.childFreeUnder} yaş altı ücretsiz · ${state.rules.longStayNights}+ gece −%${state.rules.longStayDiscount} · iptal ${state.rules.cancelFreeDays} gün</div>
      <div class="small"><b>Örnek oda fiyatı:</b> ${state.sample ? 'örnek otelden' : state.rooms[0] && state.rooms[0].basePrice !== '' ? fmtMoney(Number(state.rooms[0].basePrice), cur) + ' kişi başı / gece' : '—'}</div>
    </div>
    ${foot('Geri', 'Kurulumu tamamla')}`;

  $step.querySelectorAll('[data-sample]').forEach((b) =>
    b.addEventListener('click', () => {
      state.sample = b.dataset.sample === '1';
      render();
    })
  );

  bindFoot(() => true, async () => {
    if (!state.sample) {
      const valid = state.rooms.filter((r) => String(r.name_tr || '').trim() && r.basePrice !== '' && Number(r.basePrice) >= 0);
      if (!valid.length) {
        toast('Oda listesi boş. Ya oda ekleyin ya da örnek oteli seçin.', 'err');
        return false;
      }
    }
    const btn = document.getElementById('btn-next');
    btn.disabled = true;
    btn.textContent = 'Kuruluyor…';
    try {
      await api('POST', '/api/setup', { hotel: state.hotel, rooms: state.rooms, rules: state.rules, passwords: state.passwords, sample: state.sample });
      location.href = '/panel';
    } catch (err) {
      toast(err.message, 'err');
      btn.disabled = false;
      btn.textContent = 'Kurulumu tamamla';
    }
    return false;
  });
}

let validator = () => true;
function bindFoot(validate, onNext) {
  // NUMEX-DÜZELTME (2026-12-30): Kurallar ve Şifreler adımları bindFoot'u tek fonksiyonla çağırıyordu; onNext undefined kalıp "onNext is not a function" hatası veriyordu. Tek argüman verilince onu ilerleme fonksiyonu sayacak şekilde düzeltildi.
  if (typeof onNext !== 'function') {
    onNext = validate;
    validate = () => true;
  }
  validator = validate;
  document.getElementById('btn-prev').addEventListener('click', () => {
    if (state.step > 0) {
      state.step--;
      render();
    }
  });
  document.getElementById('btn-next').addEventListener('click', () => {
    const ok = onNext();
    if (ok === false) return;
  });
}
function next() {
  state.step++;
  render();
}

async function init() {
  try {
    const st = await api('GET', '/api/setup/status');
    if (st.completed) {
      location.href = '/panel';
      return;
    }
  } catch {}
  render();
}

init();
