import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { Eyes, Plate, Pack, Magnetic } from './Bits'
import { scrollToId } from '../lib/bus'

export default function Hero() {
  const root = useRef(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Hareket azaltma tercihi ya da otomatik önizleme/ekran görüntüsü aracı: giriş animasyonunu
      // hiç çalıştırma. Aksi hâlde sayfa ilk ~2 sn boş kare veriyor ve önizleme beyaz görünüyordu.
      const statik =
        window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.webdriver === true
      if (statik) return

      const tl = gsap.timeline({ delay: 0.05 })
      tl.from('.hero__drop', {
        yPercent: -220,
        rotation: -12,
        opacity: 0,
        duration: 0.8,
        ease: 'bounce.out',
        stagger: 0.06,
      })
        .from('.hero__eyes .eye', { scale: 0, opacity: 0, duration: 0.5, ease: 'back.out(2.2)', stagger: 0.06 }, '-=0.55')
        .from('.hero__tagline', { y: 20, opacity: 0, duration: 0.45, ease: 'power2.out' }, '-=0.5')
        .from('.hero__cta > *', { y: 18, opacity: 0, duration: 0.4, ease: 'power2.out', stagger: 0.06 }, '-=0.38')
        .from('.hero__foot', { opacity: 0, duration: 0.4 }, '-=0.3')
        .from('.hero__pack', { x: -90, y: 60, rotation: -22, opacity: 0, duration: 0.7, ease: 'power3.out' }, '-=0.75')
        .from('.hero__plate', { scale: 0.6, rotation: -24, opacity: 0, duration: 0.65, ease: 'back.out(1.7)' }, '-=0.65')
    }, root)

    return () => ctx.revert()
  }, [])

  // Paket ve tabak imleçle birlikte yumuşakça sürüklenir
  useEffect(() => {
    const el = root.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const pack = el.querySelector('.hero__pack')
    const plate = el.querySelector('.hero__plate')
    const bowl = el.querySelector('.hero__bowl-turn')
    const px = gsap.quickTo(pack, 'x', { duration: 1.1, ease: 'power2' })
    const py = gsap.quickTo(pack, 'y', { duration: 1.1, ease: 'power2' })
    const bx = gsap.quickTo(plate, 'x', { duration: 1.4, ease: 'power2' })
    const by = gsap.quickTo(plate, 'y', { duration: 1.4, ease: 'power2' })

    const move = (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1
      const ny = (e.clientY / window.innerHeight) * 2 - 1
      px(nx * 20)
      py(ny * 16)
      bx(nx * -28)
      by(ny * -20)
    }
    window.addEventListener('pointermove', move, { passive: true })
    const spin = gsap.to(bowl, { rotation: 360, duration: 26, repeat: -1, ease: 'none' })
    return () => {
      window.removeEventListener('pointermove', move)
      spin.kill()
    }
  }, [])

  return (
    <section className="panel hero" ref={root} id="ust">
      <div className="hero__inner">
        <h1 className="hero__word" aria-label="MAMOO">
          <span className="hero__drop">M</span>
          <span className="hero__drop">A</span>
          <span className="hero__drop hero__drop--t">M</span>
          <span className="hero__eyes">
            <Eyes />
          </span>
        </h1>

        <p className="hero__tagline">İyi burunların hakkı taze mama.</p>

        <div className="hero__cta">
          <Magnetic className="btn btn--ink" onClick={() => scrollToId('plan')}>
            Planımı oluştur <i className="arr">→</i>
          </Magnetic>
          <Magnetic className="btn btn--ghost" onClick={() => scrollToId('tarifler')}>
            Tariflere bak
          </Magnetic>
        </div>

        <p className="hero__foot">Yavaş pişmiş · köpeğine göre porsiyon · iki haftada bir teslim</p>

        <div className="hero__pack">
          <Pack title="DANA ZİYAFETİ" />
        </div>

        <div className="hero__plate">
          <div className="hero__bowl-turn">
            <Plate size={176} />
          </div>
          <span className="hero__plate-tag">Günde iki kase</span>
        </div>
      </div>
    </section>
  )
}
