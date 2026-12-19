import { URUNLER, paraYaz, urunleriSuz, sepetHesabi } from "./products.js";

const SEPET_ANAHTARI = "murekkep-sepet-v1";
const $ = (secici) => document.querySelector(secici);

const durum = {
  kategori: "Tümü",
  arama: "",
  sepet: sepetOku(),
  acikUrun: null,
};

function sepetOku() {
  try {
    const ham = localStorage.getItem(SEPET_ANAHTARI);
    const veri = ham ? JSON.parse(ham) : [];
    return Array.isArray(veri) ? veri.filter((k) => k && typeof k.id === "string" && Number.isInteger(k.adet) && k.adet > 0) : [];
  } catch {
    return [];
  }
}

function sepetYaz() {
  try {
    localStorage.setItem(SEPET_ANAHTARI, JSON.stringify(durum.sepet));
  } catch {
    /* depolama kapalıysa sepet yalnız bu oturumda yaşar */
  }
}

/* ---------- ÜRÜN LİSTESİ ---------- */
function kartCiz(urun) {
  const kart = document.createElement("article");
  kart.className = "kart";

  const fotoDugme = document.createElement("button");
  fotoDugme.type = "button";
  fotoDugme.className = "kart-foto";
  fotoDugme.setAttribute("aria-label", `${urun.ad} ürününü büyüt`);
  const img = document.createElement("img");
  img.src = urun.gorsel;
  img.alt = urun.ad;
  img.loading = "lazy";
  fotoDugme.append(img);
  if (urun.etiket) {
    const rozet = document.createElement("span");
    rozet.className = "rozet";
    rozet.textContent = urun.etiket;
    fotoDugme.append(rozet);
  }
  fotoDugme.addEventListener("click", () => pencereAc(urun.id));

  const govde = document.createElement("div");
  govde.className = "kart-govde";
  govde.innerHTML = `
    <span class="kart-kategori"></span>
    <h3 class="kart-ad"></h3>
    <p class="kart-kisa"></p>
  `;
  govde.querySelector(".kart-kategori").textContent = urun.kategori;
  govde.querySelector(".kart-ad").textContent = urun.ad;
  govde.querySelector(".kart-kisa").textContent = urun.kisa;

  const alt = document.createElement("div");
  alt.className = "kart-alt";
  const fiyat = document.createElement("span");
  fiyat.className = "fiyat";
  fiyat.textContent = paraYaz(urun.fiyat);
  const ekle = document.createElement("button");
  ekle.type = "button";
  ekle.className = "ekle-dugme";
  ekle.textContent = "Sepete ekle";
  ekle.addEventListener("click", () => {
    sepeteEkle(urun.id);
    ekle.textContent = "Eklendi";
    ekle.classList.add("eklendi");
    setTimeout(() => {
      ekle.textContent = "Sepete ekle";
      ekle.classList.remove("eklendi");
    }, 1200);
  });
  alt.append(fiyat, ekle);

  govde.append(alt);
  kart.append(fotoDugme, govde);
  return kart;
}

function listeyiCiz() {
  const izgara = $("#urunIzgara");
  const bosDurum = $("#bosDurum");
  const sonuc = urunleriSuz(URUNLER, { kategori: durum.kategori, arama: durum.arama });

  izgara.replaceChildren(...sonuc.map(kartCiz));
  bosDurum.hidden = sonuc.length > 0;

  const bilgi = $("#sonucBilgi");
  if (durum.arama.trim()) {
    bilgi.textContent = `"${durum.arama.trim()}" için ${sonuc.length} ürün`;
  } else if (durum.kategori !== "Tümü") {
    bilgi.textContent = `${durum.kategori} · ${sonuc.length} ürün`;
  } else {
    bilgi.textContent = `${sonuc.length} ürün`;
  }
}

/* ---------- SEPET ---------- */
function sepeteEkle(id, adet = 1) {
  const mevcut = durum.sepet.find((k) => k.id === id);
  if (mevcut) mevcut.adet += adet;
  else durum.sepet.push({ id, adet });
  sepetYaz();
  sepetCiz();
}

function adetDegistir(id, fark) {
  const kalem = durum.sepet.find((k) => k.id === id);
  if (!kalem) return;
  kalem.adet += fark;
  if (kalem.adet <= 0) durum.sepet = durum.sepet.filter((k) => k.id !== id);
  sepetYaz();
  sepetCiz();
}

function sepettenSil(id) {
  durum.sepet = durum.sepet.filter((k) => k.id !== id);
  sepetYaz();
  sepetCiz();
}

function sepetCiz() {
  const harita = new Map(URUNLER.map((u) => [u.id, u]));
  const { adet, tutar } = sepetHesabi(durum.sepet, URUNLER);
  $("#sepetSayi").textContent = String(adet);
  $("#sepetTutar").textContent = paraYaz(tutar);

  const liste = $("#sepetListe");
  const altBolum = $("#sepetAlt");

  if (durum.sepet.length === 0) {
    liste.replaceChildren();
    const bos = document.createElement("div");
    bos.className = "sepet-bos";
    bos.innerHTML = `<strong>Sepetiniz henüz boş</strong><p>Beğendiğiniz ürünleri sepete ekleyin, burada sizi beklesin.</p>`;
    const git = document.createElement("button");
    git.type = "button";
    git.className = "dugme dugme-ikincil";
    git.textContent = "Ürünlere göz at";
    git.addEventListener("click", () => {
      sepetKapat();
      document.querySelector("#urunler").scrollIntoView({ behavior: "smooth" });
    });
    bos.append(git);
    liste.append(bos);
    altBolum.hidden = true;
    return;
  }

  altBolum.hidden = false;
  $("#siparisSonuc").hidden = true;

  const satirlar = durum.sepet.map((kalem) => {
    const urun = harita.get(kalem.id);
    if (!urun) return null;
    const satir = document.createElement("div");
    satir.className = "sepet-satir";

    const img = document.createElement("img");
    img.src = urun.gorsel;
    img.alt = "";

    const orta = document.createElement("div");
    const ad = document.createElement("h4");
    ad.textContent = urun.ad;
    const fiyat = document.createElement("span");
    fiyat.className = "satir-fiyat";
    fiyat.textContent = `${paraYaz(urun.fiyat)} / adet`;

    const kutu = document.createElement("div");
    kutu.className = "adet-kutu";
    const eksi = document.createElement("button");
    eksi.type = "button";
    eksi.textContent = "−";
    eksi.setAttribute("aria-label", `${urun.ad} adedini azalt`);
    eksi.addEventListener("click", () => adetDegistir(urun.id, -1));
    const sayi = document.createElement("span");
    sayi.textContent = String(kalem.adet);
    sayi.setAttribute("aria-label", `Adet: ${kalem.adet}`);
    const arti = document.createElement("button");
    arti.type = "button";
    arti.textContent = "+";
    arti.setAttribute("aria-label", `${urun.ad} adedini artır`);
    arti.addEventListener("click", () => adetDegistir(urun.id, 1));
    kutu.append(eksi, sayi, arti);
    orta.append(ad, fiyat, kutu);

    const sag = document.createElement("div");
    sag.className = "satir-sag";
    const toplam = document.createElement("span");
    toplam.className = "satir-toplam";
    toplam.textContent = paraYaz(urun.fiyat * kalem.adet);
    const sil = document.createElement("button");
    sil.type = "button";
    sil.className = "sil-dugme";
    sil.textContent = "Kaldır";
    sil.addEventListener("click", () => sepettenSil(urun.id));
    sag.append(toplam, sil);

    satir.append(img, orta, sag);
    return satir;
  }).filter(Boolean);

  liste.replaceChildren(...satirlar);
}

function sepetAc() {
  $("#perde").hidden = false;
  requestAnimationFrame(() => $("#perde").classList.add("acik"));
  $("#sepet").classList.add("acik");
  $("#sepet").setAttribute("aria-hidden", "false");
  $("#sepetAc").setAttribute("aria-expanded", "true");
  $("#sepetKapat").focus();
  document.body.style.overflow = "hidden";
}

function sepetKapat() {
  $("#perde").classList.remove("acik");
  $("#sepet").classList.remove("acik");
  $("#sepet").setAttribute("aria-hidden", "true");
  $("#sepetAc").setAttribute("aria-expanded", "false");
  document.body.style.overflow = "";
  setTimeout(() => {
    if (!$("#sepet").classList.contains("acik")) $("#perde").hidden = true;
  }, 220);
  $("#sepetAc").focus();
}

/* ---------- ÜRÜN PENCERESİ ---------- */
function pencereAc(id) {
  const urun = URUNLER.find((u) => u.id === id);
  if (!urun) return;
  durum.acikUrun = id;

  $("#pencereFoto").src = urun.gorsel;
  $("#pencereFoto").alt = urun.ad;
  $("#pencereKategori").textContent = urun.kategori;
  $("#pencereAd").textContent = urun.ad;
  $("#pencereAciklama").textContent = urun.aciklama;
  $("#pencereFiyat").textContent = paraYaz(urun.fiyat);

  const ozellikler = $("#pencereOzellikler");
  ozellikler.replaceChildren(
    ...urun.ozellikler.map((metin) => {
      const li = document.createElement("li");
      li.textContent = metin;
      return li;
    })
  );

  const ekle = $("#pencereEkle");
  ekle.textContent = "Sepete ekle";
  ekle.classList.remove("eklendi");
  ekle.onclick = () => {
    sepeteEkle(urun.id);
    ekle.textContent = "Sepete eklendi";
    ekle.style.background = "var(--yesil)";
    setTimeout(() => {
      ekle.textContent = "Sepete ekle";
      ekle.style.background = "";
    }, 1200);
  };

  const pencere = $("#urunPencere");
  pencere.hidden = false;
  document.body.style.overflow = "hidden";
  $("#pencereKapat").focus();
}

function pencereKapat() {
  $("#urunPencere").hidden = true;
  durum.acikUrun = null;
  if (!$("#sepet").classList.contains("acik")) document.body.style.overflow = "";
}

/* ---------- OLAYLAR ---------- */
function baslat() {
  listeyiCiz();
  sepetCiz();

  $("#kategoriler").addEventListener("click", (olay) => {
    const cip = olay.target.closest(".cip");
    if (!cip) return;
    durum.kategori = cip.dataset.kategori;
    document.querySelectorAll(".cip").forEach((c) => {
      const secili = c === cip;
      c.classList.toggle("secili", secili);
      c.setAttribute("aria-pressed", String(secili));
    });
    listeyiCiz();
  });

  $("#arama").addEventListener("input", (olay) => {
    durum.arama = olay.target.value;
    listeyiCiz();
  });

  $("#filtreSifirla").addEventListener("click", () => {
    durum.kategori = "Tümü";
    durum.arama = "";
    $("#arama").value = "";
    document.querySelectorAll(".cip").forEach((c) => {
      const secili = c.dataset.kategori === "Tümü";
      c.classList.toggle("secili", secili);
      c.setAttribute("aria-pressed", String(secili));
    });
    listeyiCiz();
  });

  $("#sepetAc").addEventListener("click", sepetAc);
  $("#sepetKapat").addEventListener("click", sepetKapat);
  $("#perde").addEventListener("click", sepetKapat);
  $("#pencereKapat").addEventListener("click", pencereKapat);
  $("#urunPencere").addEventListener("click", (olay) => {
    if (olay.target === olay.currentTarget) pencereKapat();
  });

  $("#siparisTamam").addEventListener("click", () => {
    const sonuc = $("#siparisSonuc");
    sonuc.textContent = "Teşekkürler! Bu bir vitrin demosu olduğu için sipariş kaydedilmedi; gerçek sipariş için 0212 555 01 87'yi arayabilirsiniz.";
    sonuc.hidden = false;
  });

  document.addEventListener("keydown", (olay) => {
    if (olay.key !== "Escape") return;
    if (!$("#urunPencere").hidden) pencereKapat();
    else if ($("#sepet").classList.contains("acik")) sepetKapat();
  });
}

baslat();
