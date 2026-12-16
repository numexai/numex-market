// Köşe Fırın — DOM arayüzü: ürün kartı, sepet çekmecesi, saat seçimi, sipariş onayı
import { formatPrice, pickupSlots, buildOrder } from './cart.js';

const $ = (id) => document.getElementById(id);

const EMPTY_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 40c0-11 9.8-20 22-20s22 9 22 20c0 3-2.5 5-6 5H16c-3.5 0-6-2-6-5z"/><path d="M24 28c2.5-2 5.5-3 8-3M32 25l3 7M22 33l4 5M42 33l-4 5"/></svg>`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createUI({ products, cart, onAdd, onOrder, onCloseProduct, onCartOpen, onCartClose }) {
  const el = {
    cartBtn: $('cart-btn'), count: $('cart-count'),
    hint: $('hint'),
    card: $('product-card'), pBadge: $('product-badge'), pName: $('product-name'),
    pDesc: $('product-desc'), pPrice: $('product-price'), pAdd: $('product-add'), pClose: $('product-close'),
    scrim: $('scrim'), drawer: $('cart-drawer'), body: $('cart-body'), foot: $('cart-foot'),
    drawerClose: $('cart-close'), toast: $('toast')
  };

  let selectedSlot = null;
  let slots = [];
  let currentOrder = null;
  let currentProduct = null;
  let toastTimer = 0;
  let addTimer = 0;

  // ---------------------------------------------------------------- bildirim
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('is-show'), 2600);
  }

  // ---------------------------------------------------------------- sepet rozeti
  function refreshBadge(bump = false) {
    const n = cart.count();
    el.count.textContent = String(n);
    el.count.hidden = n === 0;
    if (bump) {
      el.cartBtn.classList.remove('bump');
      void el.cartBtn.offsetWidth;
      el.cartBtn.classList.add('bump');
    }
  }

  // ---------------------------------------------------------------- ürün kartı
  function showProduct(prod) {
    currentProduct = prod;
    el.pBadge.textContent = prod.badge || 'Taş fırından';
    el.pName.textContent = prod.name;
    el.pDesc.textContent = prod.desc;
    el.pPrice.textContent = formatPrice(prod.price);
    el.pAdd.textContent = 'Sepete ekle';
    el.pAdd.classList.remove('is-done');
    el.pAdd.disabled = false;
    clearTimeout(addTimer);
    el.card.hidden = false;
    // giriş animasyonunu her açılışta yenile
    el.card.style.animation = 'none';
    void el.card.offsetWidth;
    el.card.style.animation = '';
  }
  function hideProduct() {
    el.card.hidden = true;
    currentProduct = null;
    clearTimeout(addTimer);
  }
  const isProductOpen = () => !el.card.hidden;

  el.pAdd.addEventListener('click', () => {
    if (!currentProduct) return;
    const p = currentProduct;
    onAdd?.(p);
    refreshBadge(true);
    el.pAdd.classList.add('is-done');
    el.pAdd.textContent = 'Sepete eklendi ✓';
    el.pAdd.disabled = true;
    clearTimeout(addTimer);
    addTimer = setTimeout(() => {
      if (currentProduct === p) {
        el.pAdd.classList.remove('is-done');
        el.pAdd.textContent = 'Sepete ekle';
        el.pAdd.disabled = false;
      }
    }, 1100);
    toast(`${p.name} sepete eklendi`);
  });
  el.pClose.addEventListener('click', () => onCloseProduct?.());

  // ---------------------------------------------------------------- sepet çekmecesi
  function refreshSlots() {
    slots = pickupSlots(new Date());
    if (!selectedSlot || !slots.some((s) => s.value === selectedSlot)) {
      selectedSlot = slots.length ? slots[0].value : null;
    }
  }

  function openCart() {
    if (isProductOpen()) onCloseProduct?.();
    currentOrder = null;
    refreshSlots();
    renderCart();
    el.scrim.hidden = false;
    el.drawer.classList.add('is-open');
    el.drawer.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => el.scrim.classList.add('is-open'));
    onCartOpen?.();
  }

  function closeCart() {
    el.drawer.classList.remove('is-open');
    el.drawer.setAttribute('aria-hidden', 'true');
    el.scrim.classList.remove('is-open');
    setTimeout(() => {
      if (!el.drawer.classList.contains('is-open')) el.scrim.hidden = true;
    }, 340);
    onCartClose?.();
  }

  function isCartOpen() {
    return el.drawer.classList.contains('is-open');
  }

  function lineHTML(l) {
    return `<div class="cart-line" data-id="${esc(l.id)}">
      <div>
        <div class="cart-line-name">${esc(l.name)}</div>
        <div class="cart-line-unit">${formatPrice(l.price)} / adet</div>
      </div>
      <div class="cart-line-total">${formatPrice(l.lineTotal)}</div>
      <div class="cart-line-controls">
        <div class="qty">
          <button type="button" data-act="dec" aria-label="${esc(l.name)} azalt">−</button>
          <span class="qty-val">${l.qty}</span>
          <button type="button" data-act="inc" aria-label="${esc(l.name)} artır">+</button>
        </div>
        <button type="button" class="link-btn" data-act="remove">Kaldır</button>
      </div>
    </div>`;
  }

  el.body.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const line = btn.closest('.cart-line');
    if (!line) return;
    const id = line.dataset.id;
    const act = btn.dataset.act;
    if (act === 'inc') cart.setQty(id, cart.qty(id) + 1);
    else if (act === 'dec') cart.setQty(id, cart.qty(id) - 1);
    else if (act === 'remove') cart.remove(id);
    refreshBadge(act === 'inc');
    renderCart();
  });

  function renderCart() {
    if (currentOrder) { renderOrder(currentOrder); return; }
    const lines = cart.lines(products);
    if (!lines.length) {
      el.body.innerHTML = `<div class="empty">
        ${EMPTY_SVG}
        <h3>Sepetin şimdilik boş</h3>
        <p>Raflardaki ekmek, simit ve poğaçalardan seç; fırından sıcak sıcak gelip al.</p>
        <button type="button" class="btn btn-ghost" id="empty-browse">Raflara bak</button>
      </div>`;
      el.foot.innerHTML = '';
      const b = el.body.querySelector('#empty-browse');
      if (b) b.addEventListener('click', () => closeCart());
      return;
    }
    el.body.innerHTML = lines.map(lineHTML).join('');
    const total = cart.total(products);
    el.foot.innerHTML = `
      <div class="cart-total-row"><span>Toplam</span><span class="total-val" id="cart-total">${formatPrice(total)}</span></div>
      <div>
        <span class="pickup-label" id="pickup-label">Gelip alacağım saat</span>
        <div class="slots" role="group" aria-labelledby="pickup-label">
          ${slots.map((s) => `<button type="button" class="slot" data-slot="${esc(s.value)}" aria-pressed="${s.value === selectedSlot}">${esc(s.label)}</button>`).join('')}
        </div>
      </div>
      <button type="button" class="btn btn-primary btn-block" id="order-submit">Gelip alacağım · ${formatPrice(total)}</button>
    `;
    el.foot.querySelectorAll('.slot').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedSlot = btn.dataset.slot;
        el.foot.querySelectorAll('.slot').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      });
    });
    el.foot.querySelector('#order-submit').addEventListener('click', () => {
      const slot = slots.find((s) => s.value === selectedSlot) || slots[0];
      const order = buildOrder(cart, products, slot);
      if (!order) return;
      currentOrder = order;
      cart.clear();
      refreshBadge();
      renderCart();
      onOrder?.(order);
    });
    const sel = el.foot.querySelector('.slot[aria-pressed="true"]');
    if (sel) requestAnimationFrame(() => sel.scrollIntoView({ inline: 'center', block: 'nearest' }));
  }

  function renderOrder(order) {
    el.body.innerHTML = `<div class="order-view">
      <div class="order-check"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
      <p class="eyebrow">Siparişin alındı</p>
      <h3>Afiyet olsun!</h3>
      <p class="order-lead"><b>${esc(order.pickup.label)}</b> için hazır olacak. Sıcak sıcak, tezgâhta bekliyor olacağız.</p>
      <dl class="order-facts">
        <div><dt>Sipariş kodu</dt><dd class="order-code">${esc(order.code)}</dd></div>
        <div><dt>Gelip alma saati</dt><dd>${esc(order.pickup.label)}</dd></div>
        <div><dt>Toplam</dt><dd>${formatPrice(order.total)}</dd></div>
      </dl>
      <ul class="order-items">
        ${order.items.map((i) => `<li><span>${i.qty} × ${esc(i.name)}</span><span>${formatPrice(i.lineTotal)}</span></li>`).join('')}
      </ul>
      <p class="order-note">Ödemeyi gelirken kasadan yaparsınız. Köşe Fırın — mahalle fırını.</p>
      <button type="button" class="btn btn-primary btn-block" id="order-done">Tamam</button>
    </div>`;
    el.foot.innerHTML = '';
    el.body.scrollTop = 0;
    el.body.querySelector('#order-done').addEventListener('click', () => {
      currentOrder = null;
      closeCart();
      refreshBadge();
    });
  }

  el.cartBtn.addEventListener('click', openCart);
  el.drawerClose.addEventListener('click', closeCart);
  el.scrim.addEventListener('click', closeCart);

  // ---------------------------------------------------------------- ipucu
  function hideHint() {
    el.hint.classList.add('is-hidden');
  }
  function setHint(text) {
    const t = $('hint-text');
    if (t) t.textContent = text;
  }

  refreshBadge();

  return {
    toast, refreshBadge, hideHint, setHint,
    showProduct, hideProduct, isProductOpen,
    openCart, closeCart, isCartOpen,
    refreshSlotsForTest: () => slots
  };
}
