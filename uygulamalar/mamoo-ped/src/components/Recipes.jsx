import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { Reveal } from './Bits'

const RECIPES = [
  {
    name: 'Dana ziyafeti',
    sub: 'Yavaş pişmiş dana · tatlı patates',
    tone: 'tomato',
    kcal: '145 kcal / servis',
    ing: ['Dana but', 'Tatlı patates', 'Havuç', 'Bira mayası', 'Zeytinyağı'],
  },
  {
    name: 'Tavuk & balkabağı',
    sub: 'Göğüs eti · balkabağı · pirinç',
    tone: 'cobalt',
    kcal: '132 kcal / servis',
    ing: ['Tavuk göğüs', 'Balkabağı', 'Esmer pirinç', 'Ispanak', 'Balık yağı'],
  },
  {
    name: 'Kuzu & bezelye',
    sub: 'Kuzu eti · bezelye · nane',
    tone: 'cream',
    kcal: '158 kcal / servis',
    ing: ['Kuzu eti', 'Bezelye', 'Nane', 'Kabak', 'Yumurta kabuğu'],
  },
  {
    name: 'Somon & yulaf',
    sub: 'Somon · yulaf · yoğurt',
    tone: 'lilac',
    kcal: '149 kcal / servis',
    ing: ['Somon', 'Yulaf', 'Süzme yoğurt', 'Elma', 'Deniz yosunu'],
  },
]

function Card({ r, i }) {
  const ref = useRef(null)
  const [flipped, setFlipped] = useState(false)
  const [straight, setStraight] = useState(false)
  const drag = useRef({ active: false, sx: 0, dx: 0 })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    // NUMEX-DÜZELTME (2026-12-12): Kök neden: kart animasyonu yalnız prefers-reduced-motion'ı kontrol ediyordu; otomatik önizleme/ölçüm tarayıcısında (navigator.webdriver) kartlar opacity:0'da kalıp mağaza önizlemesinde boş görünüyordu. Diğer bölümlerdeki gibi webdriver da atlanıyor.
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      navigator.webdriver === true
    ) {
      gsap.set(el, { rotate: i % 2 ? 3 : -3, opacity: 1, y: 0 })
      return
    }
    gsap.fromTo(
      el,
      { y: 70, opacity: 0, rotate: i % 2 ? 8 : -8 },
      {
        y: 0,
        opacity: 1,
        rotate: straight ? 0 : i % 2 ? 3.2 : -3.2,
        duration: 0.9,
        ease: 'power3.out',
        delay: i * 0.08,
        scrollTrigger: { trigger: el, start: 'top 92%', once: true },
      }
    )
  }, [i, straight])

  const onDown = (e) => {
    if (e.target.closest('.recipe__flip')) return
    drag.current = { active: true, sx: e.clientX, dx: 0 }
    ref.current.setPointerCapture(e.pointerId)
    ref.current.style.zIndex = 30
  }
  const onMove = (e) => {
    if (!drag.current.active) return
    const dx = e.clientX - drag.current.sx
    drag.current.dx = dx
    gsap.set(ref.current, { x: dx, rotate: gsap.utils.clamp(-8, 8, dx * 0.05) })
  }
  const onUp = () => {
    if (!drag.current.active) return
    drag.current.active = false
    ref.current.style.zIndex = ''
    const far = Math.abs(drag.current.dx) > 40
    gsap.to(ref.current, {
      x: 0,
      rotate: far ? 0 : i % 2 ? 3.2 : -3.2,
      duration: 0.55,
      ease: 'elastic.out(1,0.6)',
    })
    if (far) setStraight(true)
  }

  return (
    <article
      className={`recipe recipe--${r.tone} ${flipped ? 'is-flipped' : ''}`}
      ref={ref}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div className="recipe__inner">
        <div className="recipe__face recipe__face--front">
          <span className="recipe__no">0{i + 1}</span>
          <h3 className="recipe__name">{r.name}</h3>
          <p className="recipe__sub">{r.sub}</p>
          <span className="recipe__kcal">{r.kcal}</span>
          <button className="recipe__flip" onClick={() => setFlipped(true)}>
            İçindekiler →
          </button>
        </div>
        <div className="recipe__face recipe__face--back">
          <p className="recipe__backTitle">İçindekiler</p>
          <ul>
            {r.ing.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <button className="recipe__flip" onClick={() => setFlipped(false)}>
            ← Kapat
          </button>
        </div>
      </div>
    </article>
  )
}

export default function Recipes() {
  return (
    <section className="recipes" id="tarifler">
      <div className="recipes__head">
        <div>
          <p className="kicker">Mutfaktan</p>
          <Reveal as="h2" className="h2" text="Dört tarif, sonsuz kuyruk sallama." />
        </div>
        <p className="recipes__tip">Kartı sürükle → düzleşir · dokun → içindekiler</p>
      </div>
      <div className="recipes__row">
        {RECIPES.map((r, i) => (
          <Card r={r} i={i} key={r.name} />
        ))}
      </div>
    </section>
  )
}
