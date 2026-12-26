'use strict';

// Yerel tarih yardımcıları (YYYY-MM-DD ve ISO damgası)

function iki(n) { return String(n).padStart(2, '0'); }

function gunMetni(d = new Date()) {
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
}

function simdiMetni(d = new Date()) {
  return `${gunMetni(d)}T${iki(d.getHours())}:${iki(d.getMinutes())}:${iki(d.getSeconds())}`;
}

function gunCoz(gun) {
  const [y, a, g] = String(gun).slice(0, 10).split('-').map(Number);
  return new Date(y, a - 1, g);
}

function gunEkle(gun, sayi) {
  const d = gunCoz(gun);
  d.setDate(d.getDate() + sayi);
  return gunMetni(d);
}

function gunFarki(hedefGun, bugunGun) {
  const ms = gunCoz(hedefGun).getTime() - gunCoz(bugunGun).getTime();
  return Math.round(ms / 86400000);
}

function ayEkle(gun, ay) {
  const d = gunCoz(gun);
  const hedefAy = d.getMonth() + ay;
  const yeni = new Date(d.getFullYear(), hedefAy, 1);
  const sonGun = new Date(yeni.getFullYear(), yeni.getMonth() + 1, 0).getDate();
  yeni.setDate(Math.min(d.getDate(), sonGun));
  return gunMetni(yeni);
}

function saatMetni(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${iki(d.getHours())}:${iki(d.getMinutes())}`;
}

module.exports = { gunMetni, simdiMetni, gunCoz, gunEkle, gunFarki, ayEkle, saatMetni, iki };
