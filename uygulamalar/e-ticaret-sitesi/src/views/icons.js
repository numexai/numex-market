// Satır içi SVG simgeler — tek kaynak, tutarlı çizgi kalınlığı (1.5).
const YOL = {
  ara: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/>',
  kalp: '<path d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.9c0 5.4-7.5 10-7.5 10Z"/>',
  sepet:
    '<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8Z"/><path d="M8.5 8V6.4a3.5 3.5 0 0 1 7 0V8"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  kapat: '<path d="M6 6l12 12M18 6 6 18"/>',
  tik: '<path d="M5 12.5 10 17.5 19.5 7"/>',
  kargo: '<path d="M3 7h11v10H3z"/><path d="M14 10h4l3 3v4h-7z"/><circle cx="7.5" cy="18" r="1.8"/><circle cx="17.5" cy="18" r="1.8"/>',
  kilit: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  iade: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 5v4.5h4.5"/>',
  bilgi: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".6" fill="currentColor"/>',
  ok: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  kalkan: '<path d="M12 3.5 19 6v6c0 4.4-3 7.6-7 8.7-4-1.1-7-4.3-7-8.7V6Z"/><path d="M9 12.2l2.2 2.2L15.2 10"/>',
  teslim: '<path d="M12 21s6.5-5.6 6.5-11A6.5 6.5 0 0 0 5.5 10c0 5.4 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
  yildiz: '<path d="M12 4l2.3 5 5.4.7-4 3.7 1 5.4L12 16.2 7.3 18.8l1-5.4-4-3.7 5.4-.7Z"/>',
  cizgi: '<path d="M4 12h16"/>',
  ay: '<path d="M19.5 14.5A7.7 7.7 0 0 1 9.5 4.5a7.7 7.7 0 1 0 10 10Z"/>',
};

export function ikon(ad, boyut = 20) {
  const govde = YOL[ad];
  if (!govde) return '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${boyut}" height="${boyut}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${govde}</svg>`;
}
