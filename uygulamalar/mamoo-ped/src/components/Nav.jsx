import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { Eyes, Magnetic } from './Bits'
import { scrollToId } from '../lib/bus'

const MENU = [
  {
    title: 'Mağaza',
    links: [
      { label: 'Tarifler', id: 'tarifler' },
      { label: 'Planlar', id: 'plan' },
      { label: 'Köpeğine hediye kutusu', id: 'plan' },
    ],
  },
  {
    title: 'Yardım',
    links: [
      { label: 'Sıkça sorulanlar', id: 'sss' },
      { label: 'Teslimat', id: 'sss' },
      { label: 'İletişim', id: 'iletisim' },
    ],
  },
  {
    title: 'Kulüp',
    links: [
      { label: 'Uygulama', id: 'uygulama' },
      { label: 'Bir arkadaşı davet et', id: 'iletisim' },
      { label: 'Veteriner notları', id: 'sss' },
    ],
  },
]

export default function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const overlay = useRef(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 70)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const el = overlay.current
    if (!el) return
    if (open) {
      window.__lenis && window.__lenis.stop()
      document.body.classList.add('menu-open')
      gsap.set(el, { display: 'grid' })
      gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.7, ease: 'power4.inOut' })
      gsap.fromTo(
        el.querySelectorAll('.menu__item'),
        { yPercent: 120, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.7, ease: 'power3.out', stagger: 0.045, delay: 0.18 }
      )
    } else {
      document.body.classList.remove('menu-open')
      window.__lenis && window.__lenis.start()
      gsap.to(el, {
        clipPath: 'inset(0 0 100% 0)',
        duration: 0.5,
        ease: 'power3.inOut',
        onComplete: () => gsap.set(el, { display: 'none' }),
      })
    }
  }, [open])

  const go = (id) => {
    setOpen(false)
    setTimeout(() => scrollToId(id), 260)
  }

  return (
    <>
      <header className={`nav ${scrolled ? 'is-float' : ''} ${open ? 'is-open' : ''}`}>
        <button className="nav__logo" onClick={() => setOpen((v) => !v)} aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'} aria-expanded={open}>
          <Eyes />
        </button>
        <button className="nav__menu" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <span className={`burger ${open ? 'is-x' : ''}`}>
            <i />
            <i />
          </span>
          {open ? 'Kapat' : 'Menü'}
        </button>
        <Magnetic className="btn btn--yolk nav__cta" onClick={() => { setOpen(false); setTimeout(() => scrollToId('plan'), 200) }}>
          Planımı oluştur
        </Magnetic>
      </header>

      <div className="menu" ref={overlay} style={{ display: 'none' }} aria-hidden={!open}>
        <div className="menu__top">
          <span className="menu__corner">MAMOO · İYİ BURUNLARIN HAKKI TAZE MAMA</span>
          <span className="menu__hint">Esc ile kapanır</span>
        </div>
        <div className="menu__grid">
          {MENU.map((col) => (
            <div className="menu__col" key={col.title}>
              <p className="menu__title">{col.title}</p>
              {col.links.map((l) => (
                <button className="menu__item" key={l.label} onClick={() => go(l.id)}>
                  <span>{l.label}</span>
                  <i>→</i>
                </button>
              ))}
            </div>
          ))}
          <div className="menu__col menu__col--brand">
            <Eyes className="eyes--huge" />
            <p className="menu__note">Gerçek et, gerçek sebze, gerçek burun zevki. İki haftada bir kapında.</p>
            <Magnetic className="btn btn--yolk" onClick={() => go('plan')}>
              Planımı oluştur
            </Magnetic>
          </div>
        </div>
        <div className="menu__foot">
          <a href="mailto:merhaba@mamoo.example">MERHABA@MAMOO.EXAMPLE</a>
          <span>İstanbul · 2026 MAMOO GIDA A.Ş.</span>
        </div>
      </div>
    </>
  )
}
