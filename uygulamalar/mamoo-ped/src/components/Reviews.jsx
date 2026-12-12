import { useRef, useState } from 'react'
import gsap from 'gsap'
import { Eyes, Reveal } from './Bits'

const DATA = [
  {
    quote: 'Kutuyu açtığımız an mutfak kokusu sardı. İki haftada bir gelen kutu, evin en heyecanlı günü oldu.',
    name: 'Elif & Pıtır',
    meta: 'Beşiktaş · 2 yıldır abone',
    tone: 'yolk',
  },
  {
    quote: 'Porsiyonlar tam geldi, tabakta tek lokma kalmıyor. Veterinerimiz de kilo grafiğine bayıldı.',
    name: 'Mert & Zeytin',
    meta: 'İzmir · 8 aydır abone',
    tone: 'cream',
  },
  {
    quote: 'Atlama ve duraklatma o kadar kolay ki tatilde bile planı düşünmüyorum. Kutular kapıda bekliyor.',
    name: 'Selin & Fıstık',
    meta: 'Ankara · 14 aydır abone',
    tone: 'lilac',
  },
]

export default function Reviews() {
  const [stack, setStack] = useState(DATA)
  const [thrown, setThrown] = useState(0)
  const cardRefs = useRef([])
  const drag = useRef({ x: 0, y: 0, active: false, sx: 0, sy: 0 })

  const throwTop = (dir = 1) => {
    const el = cardRefs.current[0]
    if (!el) return
    gsap.to(el, {
      x: dir * 560,
      y: -60,
      rotate: dir * 26,
      opacity: 0,
      duration: 0.7,
      ease: 'power3.in',
      onComplete: () => {
        setStack((s) => (s.length > 1 ? s.slice(1) : DATA))
        setThrown((t) => t + 1)
      },
    })
  }

  const onDown = (e) => {
    drag.current = { x: 0, y: 0, active: true, sx: e.clientX, sy: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e) => {
    if (!drag.current.active) return
    const dx = e.clientX - drag.current.sx
    const dy = e.clientY - drag.current.sy
    drag.current.x = dx
    drag.current.y = dy
    gsap.set(e.currentTarget, { x: dx, y: dy, rotate: dx * 0.05 })
  }
  const onUp = (e) => {
    if (!drag.current.active) return
    drag.current.active = false
    const far = Math.abs(drag.current.x) > 90
    if (far) throwTop(drag.current.x > 0 ? 1 : -1)
    else gsap.to(e.currentTarget, { x: 0, y: 0, rotate: 0, duration: 0.6, ease: 'elastic.out(1,0.55)' })
  }

  return (
    <section className="reviews" id="yorumlar">
      <div className="reviews__head">
        <p className="kicker">Kulüpten</p>
        <Reveal as="h2" className="h2" text="Burnu iyi olanlar ne diyor?" />
        <p className="reviews__tip">Kartı yana fırlat → sıradaki yorum</p>
      </div>

      <div className="reviews__stack">
        {stack
          .slice(0, 3)
          .map((r, i) => (
            <article
              key={`${r.name}-${i}-${thrown}`}
              className={`review review--${r.tone}`}
              ref={(el) => (cardRefs.current[i] = el)}
              style={{ zIndex: 10 - i, transform: `translateY(${i * 14}px) scale(${1 - i * 0.028})` }}
              onPointerDown={i === 0 ? onDown : undefined}
              onPointerMove={i === 0 ? onMove : undefined}
              onPointerUp={i === 0 ? onUp : undefined}
            >
              <Eyes className="eyes--review" />
              <p className="review__quote">“{r.quote}”</p>
              <p className="review__name">{r.name}</p>
              <p className="review__meta">{r.meta}</p>
            </article>
          ))}
      </div>

      <div className="reviews__ctrl">
        <button className="circle-btn" onClick={() => throwTop(-1)} aria-label="Önceki yorumu fırlat">
          ←
        </button>
        <span>{((thrown % DATA.length) + 1).toString().padStart(2, '0')} / {DATA.length.toString().padStart(2, '0')}</span>
        <button className="circle-btn" onClick={() => throwTop(1)} aria-label="Sonraki yorumu fırlat">
          →
        </button>
      </div>
    </section>
  )
}
