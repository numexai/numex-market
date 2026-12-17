// Ödeme altyapısı.
// - "test" sağlayıcısı bu kurulumda varsayılan ve tamamen çalışır: gerçek tahsilat YAPMAZ,
//   kart numarasını Luhn ile doğrular, belirli test kartlarıyla başarılı/başarısız senaryoları üretir.
// - "iyzico" ve "stripe" adaptörleri gerçek sağlayıcı için arayüz noktasıdır; ortam değişkenleri
//   tanımlı değilse açıkça "yapılandırılmadı" hatası döner — sahte başarı üretmez.
import { luhnGecerliMi, sonKullanmaGecerliMi } from './validation.js';

export function odemeSaglayiciSec(env = process.env) {
  const istenen = (env.MIRA_ODEME_SAGLAYICI || 'test').toLowerCase();
  if (istenen === 'test') return { kod: 'test', etiket: 'Test ödeme (gerçek tahsilat yapılmaz)' };
  if (istenen === 'iyzico' || istenen === 'stripe') return { kod: istenen, etiket: istenen + ' (canlı)' };
  return { kod: 'test', etiket: 'Test ödeme (gerçek tahsilat yapılmaz)' };
}

export function saglayiciHazirMi(saglayici, env = process.env) {
  if (saglayici === 'test') return true;
  if (saglayici === 'iyzico') return !!(env.MIRA_IYZICO_API_KEY && env.MIRA_IYZICO_SECRET);
  if (saglayici === 'stripe') return !!(env.MIRA_STRIPE_SECRET_KEY);
  return false;
}

// Test sağlayıcısının kart kuralları (README'de de yazılı):
//  4242 4242 4242 4242 → onay
//  4000 0000 0000 0002 → yetersiz bakiye (red)
//  4000 0000 0000 0069 → son kullanma hatası (red)
//  4000 0000 0000 0119 → işlem reddi (red)
const TEST_KARTLARI = {
  '4000000000000002': { basarili: false, kod: 'YETERSIZ_BAKIYE', mesaj: 'Yetersiz bakiye (test kartı).' },
  '4000000000000069': { basarili: false, kod: 'SON_KULLANMA_HATASI', mesaj: 'Kartın son kullanma tarihi geçersiz (test kartı).' },
  '4000000000000119': { basarili: false, kod: 'ISLEM_REDDI', mesaj: 'İşlem banka tarafından reddedildi (test kartı).' },
};

export async function odemeAl({ saglayici, tutar, kart, siparisKodu, env = process.env, simdi = new Date() }) {
  if (saglayici === 'test') {
    if (!luhnGecerliMi(kart.numara)) return { basarili: false, kod: 'GECERSIZ_KART', mesaj: 'Kart numarası geçersiz.' };
    if (!sonKullanmaGecerliMi(kart.ay, kart.yil, simdi)) return { basarili: false, kod: 'SON_KULLANMA_HATASI', mesaj: 'Son kullanma tarihi geçersiz.' };
    const ozel = TEST_KARTLARI[kart.numara];
    if (ozel) return { basarili: false, kod: ozel.kod, mesaj: ozel.mesaj };
    // onaylı test kartı: kart numarasının son 4 hanesi + sipariş kodundan türetilmiş referans
    const ref = 'TEST-' + siparisKodu + '-' + kart.numara.slice(-4);
    return { basarili: true, kod: 'ONAY', mesaj: 'Test ödemesi onaylandı.', referans: ref, saglayici: 'test' };
  }
  if (!saglayiciHazirMi(saglayici, env)) {
    return { basarili: false, kod: 'SAGLAYICI_YOK', mesaj: `${saglayici} sağlayıcısı için ortam değişkenleri tanımlı değil.` };
  }
  // Gerçek sağlayıcı adaptörü bu sürümde devreye alınmadı; sahte onay üretmek yerine açıkça bildiriyoruz.
  return {
    basarili: false,
    kod: 'SAGLAYICI_ETKIN_DEGIL',
    mesaj: `${saglayici} adaptörü bu kurulumda etkin değil. MIRA_ODEME_SAGLAYICI=test ile test akışını kullanın.`,
  };
}
