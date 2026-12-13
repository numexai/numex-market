# -*- coding: utf-8 -*-
"""Kullanıcının verdiği kristal kelebek PNG'lerini web için hazırlar.
Görseller zaten saydam arka planlı; sadece ölçeklenir ve WebP'ye çevrilir.
Ana kelebek için 1280 px, paneller için 640 px sürüm üretilir.
Ayrıca siyah/beyaz zemin üzerinde bir kontrol görüntüsü yazar.
"""
import os

from PIL import Image

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KAYNAK = os.path.join(KOK, ".numex", "ekler")
HEDEF = os.path.join(KOK, "assets", "img", "kelebek")
KONTROL = os.path.join(KOK, "_arac", "kontrol")

DOSYALAR = [
    ("Fütüristik Kristal Kelebek-3 (1).png", "kristal-futuristik"),
    ("Kristal Zümrüt Kelebek-2.png", "kristal-zumrut"),
    ("Kehribar Cam Kelebek-4 (1).png", "kehribar"),
    ("Işıltılı Vitray Kelebek-1.png", "vitray-lila"),
    ("Kristal Cam Kelebek-5.png", "kristal-cam"),
]


def olcekle(im, genislik):
    oran = genislik / float(im.size[0])
    return im.resize((genislik, int(round(im.size[1] * oran))), Image.LANCZOS)


def main():
    os.makedirs(HEDEF, exist_ok=True)
    os.makedirs(KONTROL, exist_ok=True)
    kucukler = []
    for kaynak_ad, cikis_ad in DOSYALAR:
        yol = os.path.join(KAYNAK, kaynak_ad)
        if not os.path.exists(yol):
            print("YOK:", kaynak_ad)
            continue
        im = Image.open(yol).convert("RGBA")
        buyuk = olcekle(im, 1280)
        buyuk.save(os.path.join(HEDEF, cikis_ad + ".webp"), "WEBP", quality=91, method=6)
        kucuk = olcekle(im, 640)
        kucuk.save(os.path.join(HEDEF, "p-" + cikis_ad + ".webp"), "WEBP", quality=88, method=6)
        kucukler.append(kucuk)
        print("%-22s %s -> %dx%d ve %dx%d" % (cikis_ad, im.size, buyuk.size[0], buyuk.size[1],
                                             kucuk.size[0], kucuk.size[1]))

    # kontrol: aynı kelebekler üstte siyah, altta beyaz zeminde
    hucre = 300
    satir_h = int(hucre * 1024 / 1536)
    tuval = Image.new("RGB", (hucre * len(kucukler), satir_h * 2 + 12), (255, 255, 255))
    for i, k in enumerate(kucukler):
        kural = k.resize((hucre, satir_h), Image.LANCZOS)
        siyah = Image.new("RGBA", kural.size, (4, 4, 5, 255))
        siyah.alpha_composite(kural)
        tuval.paste(siyah.convert("RGB"), (i * hucre, 0))
        tuval.paste(kural, (i * hucre, satir_h + 12), kural)
    tuval.save(os.path.join(KONTROL, "kelebek-zeminler.png"))
    print("kontrol -> _arac/kontrol/kelebek-zeminler.png")


if __name__ == "__main__":
    main()
