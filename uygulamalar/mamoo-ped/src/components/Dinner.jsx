import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { Plate, Magnetic, Reveal } from './Bits'

function useCountdown(target) {
  const [left, setLeft] = useState(() => target - Date.now())
  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, target - Date.now())), 1000)
    return () => clearInterval(t)
  }, [target])
  const h = Math.floor(left / 3600000)
  const m = Math.floor((left % 3600000) / 60000)
  const s = Math.floor((left % 60000) / 1000)
  return { h, m, s }
}

export default function Dinner() {
  const phone = useRef(null)
  const tonight = useRef(Date.now() + (2 * 60 + 14) * 60 * 1000 + 34 * 1000)
  const { h, m, s } = useCountdown(tonight.current)

  useEffect(() => {
    const el = phone.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.set(el, { rotateX: 0, rotateY: 0, transformPerspective: 1000 })
    const rx = gsap.quickTo(el, 'rotateX', { duration: 0.9, ease: 'power2' })
    const ry = gsap.quickTo(el, 'rotateY', { duration: 0.9, ease: 'power2' })
    const move = (e) => {
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      ry(((e.clientX - cx) / window.innerWidth) * 22)
      rx((-(e.clientY - cy) / window.innerHeight) * 22)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  return (
    <section className="dinner" id="aksam">
      <div className="panel dinner__grid">
        <div className="dinner__left">
          <p className="kicker kicker--ink">Uygulama</p>
          <Reveal as="h2" className="h2 h2--xl" text="Akşam yemeği, halledildi." />
          <p className="dinner__text">
            Porsiyonlar, teslimat ve kase serisi tek yerde. Atla, değiştir ya da iki dokunuşla duraklat.
          </p>
          <div className="dinner__btns">
            <Magnetic className="btn btn--ink">Uygulamayı al</Magnetic>
            <Magnetic className="btn btn--ghost">Web’de aç</Magnetic>
          </div>
          <ul className="dinner__list">
            <li><i /> Bugünün menüsü 18.00’de kilitlenir</li>
            <li><i /> Atlanan kutu bir sonraki haftaya kayar</li>
            <li><i /> Köpeğin kilosu değişirse porsiyon da değişir</li>
          </ul>
        </div>

        <div className="dinner__phoneWrap">
          <div className="phone" ref={phone}>
            <div className="phone__notch" />
            <div className="phone__screen">
              <p className="phone__label">Bu gece</p>
              <p className="phone__timer">
                {h} SA {String(m).padStart(2, '0')} DK
                <span className="phone__sec">{String(s).padStart(2, '0')} SN</span>
              </p>
              <div className="phone__plate">
                <Plate size={168} />
              </div>
              <div className="phone__row">
                <span className="chip chip--plain">Kase serisi</span>
                <span className="chip chip--yolk">12 gün</span>
              </div>
              <button className="phone__cta">Yendi olarak işaretle</button>
              <p className="phone__hint">Servis 1 / 2 · 145 g</p>
            </div>
          </div>

          <span className="float float--1">
            <i className="float__dot" /> Akşam yemeği 10 dk içinde
          </span>
          <span className="float float--2">Kutu Salı 18.00–21.00</span>
          <span className="float float--3">12 günlük kase serisi</span>
        </div>
      </div>
    </section>
  )
}
