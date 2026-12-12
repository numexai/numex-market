// Paylaşılan küçük durum: kaydırma hızı ve konumu, yumuşak kaydırma yardımcıları.
export const bus = { vel: 0, y: 0, max: 1 }

export function scrollToId(id) {
  const el = document.getElementById(id)
  if (!el) return
  if (window.__lenis) window.__lenis.scrollTo(el, { offset: -60, duration: 1.1 })
  else el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export const reduceMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
