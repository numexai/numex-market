/* Ödeme Takvimi — çevrimdışı servis çalışanı
   Uygulama kabuğunu önbelleğe alır; internet olmadan da açılır. */

var CACHE_ADI = "odeme-takvimi-v1";
var DOSYALAR = [
  "./",
  "./index.html",
  "./style.css",
  "./uygulama.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-180.png"
];

self.addEventListener("install", function (olay) {
  self.skipWaiting();
  olay.waitUntil(
    caches.open(CACHE_ADI).then(function (onbellek) {
      return onbellek.addAll(DOSYALAR).catch(function () {
        // Tek tek eklemeyi dene: biri hata verse de kurulum dursun
        return Promise.all(DOSYALAR.map(function (yol) {
          return onbellek.add(yol).catch(function () { return null; });
        }));
      });
    })
  );
});

self.addEventListener("activate", function (olay) {
  olay.waitUntil(
    caches.keys().then(function (adlar) {
      return Promise.all(adlar.map(function (ad) {
        if (ad !== CACHE_ADI) return caches.delete(ad);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (olay) {
  var istek = olay.request;
  if (istek.method !== "GET") return;

  olay.respondWith(
    caches.match(istek, { ignoreSearch: true }).then(function (onbellekCevap) {
      if (onbellekCevap) return onbellekCevap;
      return fetch(istek).then(function (agCevap) {
        if (agCevap && agCevap.status === 200 && agCevap.type === "basic") {
          var kopya = agCevap.clone();
          caches.open(CACHE_ADI).then(function (onbellek) { onbellek.put(istek, kopya); });
        }
        return agCevap;
      }).catch(function () {
        // Gezinme isteği ve çevrimdışı: uygulama kabuğunu ver
        if (istek.mode === "navigate") return caches.match("./index.html");
        return new Response("", { status: 504, statusText: "Çevrimdışı" });
      });
    })
  );
});
