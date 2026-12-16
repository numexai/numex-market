// Köşe Fırın — sepet ve sipariş mantığı (DOM'suz, test edilebilir)

export const CURRENCY = '₺';
export const MAX_QTY = 20;
export const PICKUP = { open: 7, close: 19, step: 15, lead: 20 };

export function formatPrice(n) {
  const v = Math.round(Number(n) * 100) / 100;
  const s = Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',');
  return `${s} ${CURRENCY}`;
}

export function createCart(storage = null, key = 'kose-firin:cart') {
  const items = new Map();

  // Kayıtlı sepeti geri yükle
  if (storage) {
    try {
      const raw = storage.getItem(key);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          for (const it of arr) {
            const q = Math.floor(Number(it && it.qty));
            if (it && typeof it.id === 'string' && q > 0) items.set(it.id, Math.min(MAX_QTY, q));
          }
        }
      }
    } catch { /* bozuk kayıt: boş sepetle başla */ }
  }

  const save = () => {
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify([...items].map(([id, qty]) => ({ id, qty }))));
    } catch { /* depolama kapalı olabilir */ }
  };

  return {
    add(id, qty = 1) {
      const q = Math.floor(qty);
      if (!id || q <= 0) return;
      items.set(id, Math.min(MAX_QTY, (items.get(id) || 0) + q));
      save();
    },
    setQty(id, qty) {
      const q = Math.floor(qty);
      if (q <= 0) items.delete(id);
      else items.set(id, Math.min(MAX_QTY, q));
      save();
    },
    remove(id) { items.delete(id); save(); },
    clear() { items.clear(); save(); },
    qty(id) { return items.get(id) || 0; },
    count() {
      let n = 0;
      for (const q of items.values()) n += q;
      return n;
    },
    lines(products) {
      const out = [];
      for (const [id, qty] of items) {
        const p = products.find((x) => x.id === id);
        if (!p) continue;
        out.push({ id, name: p.name, price: p.price, qty, lineTotal: p.price * qty });
      }
      return out;
    },
    total(products) {
      let t = 0;
      for (const [id, qty] of items) {
        const p = products.find((x) => x.id === id);
        if (p) t += p.price * qty;
      }
      return t;
    }
  };
}

const pad2 = (n) => String(n).padStart(2, '0');

/** Yerel saat etiketi: "07:15" */
export function formatTime(date) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** value: yerel ISO benzeri "YYYY-MM-DDTHH:MM" (saat dilimi karışmasın diye elle) */
export function slotValue(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/**
 * Gelip alma saatleri: bugün açılış-kapanış arası, en az `lead` dakika sonrasından
 * başlayarak `step` dakikada bir. Bugünün kalanı azsa yarının saatleri "Yarın 07:00" etiketiyle eklenir.
 */
export function pickupSlots(now = new Date(), opts = {}) {
  const { open, close, step, lead } = { ...PICKUP, ...opts };
  const out = [];
  const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const earliest = now.getTime() + lead * 60000;

  const pushDay = (dayStart, dayOffset) => {
    for (let m = open * 60; m + step <= close * 60; m += step) {
      const t = new Date(dayStart.getTime() + m * 60000);
      if (t.getTime() < earliest) continue;
      const hm = formatTime(t);
      out.push({
        value: slotValue(t),
        label: dayOffset === 0 ? hm : `Yarın ${hm}`,
        time: hm,
        dayOffset
      });
    }
  };

  pushDay(day0, 0);
  if (out.length < 8) {
    pushDay(new Date(day0.getFullYear(), day0.getMonth(), day0.getDate() + 1), 1);
  }
  return out;
}

/** Sipariş kodu: KF-XXXX */
export function makeOrderCode(seed = Math.random()) {
  const n = Math.floor(((seed % 1) + 1) % 1 * 9000) + 1000;
  return `KF-${n}`;
}

/** Sepet + saati siparişe çevirir; sepet boş ya da saat yoksa null. */
export function buildOrder(cart, products, slot, now = new Date()) {
  const lines = cart.lines(products);
  if (!lines.length || !slot || !slot.value) return null;
  const total = lines.reduce((s, l) => s + l.lineTotal, 0);
  return {
    code: makeOrderCode(),
    createdAt: now.toISOString(),
    pickup: { value: slot.value, label: slot.label },
    items: lines.map(({ id, name, price, qty, lineTotal }) => ({ id, name, price, qty, lineTotal })),
    total
  };
}
