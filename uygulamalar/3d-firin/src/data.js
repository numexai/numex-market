// Köşe Fırın — ürün kataloğu
export const PRODUCTS = [
  {
    id: 'koy-ekmegi',
    name: 'Köy Ekmeği',
    desc: 'Odun ateşinde, taş fırında mayalanan hamur. Kalın kabuk, yumuşak iç.',
    price: 50,
    unit: 'adet',
    model: 'koy',
    badge: 'Taş fırından'
  },
  {
    id: 'somun',
    name: 'Somun Ekmek',
    desc: 'Her sabah ilk fırından çıkan, altın kabuklu klasik somun.',
    price: 40,
    unit: 'adet',
    model: 'somun',
    badge: 'Sabahın ilki'
  },
  {
    id: 'simit',
    name: 'Simit',
    desc: 'Bol susamlı, çıtır kabuklu; çayın yanına sabahın simidi.',
    price: 20,
    unit: 'adet',
    model: 'simit',
    badge: 'Çıtır çıtır'
  },
  {
    id: 'peynirli-pogaca',
    name: 'Peynirli Poğaça',
    desc: 'Yumuşacık hamur, bol beyaz peynirli iç; fırından yeni çıktı.',
    price: 30,
    unit: 'adet',
    model: 'pogaca',
    badge: 'Sıcak'
  },
  {
    id: 'zeytinli-pogaca',
    name: 'Zeytinli Poğaça',
    desc: 'El açması hamur, siyah zeytinli iç; iştah açan kokusuyla.',
    price: 30,
    unit: 'adet',
    model: 'pogaca',
    badge: 'Sıcak'
  }
];

export function getProduct(id) {
  return PRODUCTS.find((p) => p.id === id) || null;
}
