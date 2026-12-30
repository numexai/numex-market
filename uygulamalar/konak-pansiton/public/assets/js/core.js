// Konak — görünümler arası ortak bağlam: aktif rol, otel bilgisi, modal
import { esc, toast, applyBrand, brandHtml, monogram } from './util.js';

export const core = {
  role: null,
  hotel: null, // publicSettings (hotelName, color, logo, currency, ...)
  today: null,
  reloader: null, // aktif görünümün veri tazeleme fonksiyonu
  modalEl: null,
  modalOnClose: null,

  async reload() {
    if (typeof this.reloader === 'function') {
      try {
        await this.reloader();
      } catch (e) {
        console.error(e);
      }
    }
  },

  /** Görünüm yeni veri çekince otel bilgisini kabuğa işler (ad, logo, renk). */
  setHotel(settings) {
    if (!settings) return;
    this.hotel = { ...(this.hotel || {}), ...settings };
    this.applyBrand();
  },

  applyBrand() {
    const h = this.hotel || {};
    applyBrand(document.documentElement, h.color);
    const b = document.getElementById('brand');
    if (b) b.innerHTML = brandHtml(h);
    document.title = `${h.hotelName || 'Konak'} — Konak`;
  },
};

export function openModal(html, { wide = false, onClose = null } = {}) {
  closeModal();
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  back.addEventListener('mousedown', (e) => {
    if (e.target === back) closeModal();
  });
  document.body.appendChild(back);
  document.body.style.overflow = 'hidden';
  core.modalEl = back.querySelector('.modal');
  core.modalOnClose = onClose;
  back.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal()));
  return core.modalEl;
}

export function closeModal() {
  document.querySelectorAll('.modal-back').forEach((m) => m.remove());
  document.body.style.overflow = '';
  core.modalEl = null;
  const fn = core.modalOnClose;
  core.modalOnClose = null;
  if (fn) {
    try {
      fn();
    } catch {}
  }
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && core.modalEl) closeModal();
});

/** Onay penceresi */
export function confirmModal({ title, text, okLabel = 'Onayla', danger = false, onOk }) {
  const m = openModal(`
    <div class="modal-head"><h3>${esc(title)}</h3><button class="x-btn" data-close aria-label="Kapat">×</button></div>
    <div class="muted" style="white-space:pre-line">${esc(text)}</div>
    <div class="modal-foot">
      <button class="btn ghost" data-close>Vazgeç</button>
      <button class="btn ${danger ? 'danger' : 'primary'}" id="cf-ok">${esc(okLabel)}</button>
    </div>`);
  m.querySelector('#cf-ok').addEventListener('click', async () => {
    const b = m.querySelector('#cf-ok');
    b.disabled = true;
    try {
      await onOk();
    } finally {
      b.disabled = false;
    }
  });
  return m;
}

/** Küçük bildirim balonu (toast) */
export { toast, esc, monogram };
