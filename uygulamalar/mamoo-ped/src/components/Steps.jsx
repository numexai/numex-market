import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { DogFace, Plate, Pack, Reveal } from './Bits'

const CARDS = [
  {
    step: '01',
    title: 'Burun profili',
    text: 'Köpeğinin kilosunu, yaşını ve hoşuna giden tatları söyle. Gerisini biz tartarız.',
    tone: 'cream',
    art: 'dog',
  },
  {
    step: '02',
    title: 'Porsiyon mutfakta',
    text: 'Mutfakta yavaş pişirilir, gramına kadar porsiyonlanır, tek servislik paketlere girer.',
    tone: 'lilac',
    art: 'plate',
  },
  {
    step: '03',
    title: 'Kapında kutu',
    text: 'Her iki haftada bir kapında. Dondurucuya at, günü gelince çıkar, kaseye boşalt.',
    tone: 'yolk',
    art: 'pack',
  },
]

export default function Steps() {
  const root = useRef(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray('.stack__card')
      cards.forEach((card, i) => {
        if (i === cards.length - 1) return
        gsap.to(card, {
          rotate: i % 2 ? 2.4 : -2.6,
          scale: 0.94,
          y: -14,
          ease: 'none',
          scrollTrigger: {
            trigger: cards[i + 1],
            start: 'top 88%',
            end: 'top 22%',
            scrub: true,
          },
        })
      })
    }, root)
    return () => ctx.revert()
  }, [])

  const art = (kind) => {
    if (kind === 'dog') return <DogFace className="stack__dog" />
    if (kind === 'plate') return <Plate size={170} />
    return <Pack className="stack__pack" title="TAVUK & BALKABAĞI" color="#2340E8" />
  }

  return (
    <section className="steps" id="nasil" ref={root}>
      <div className="steps__head">
        <p className="kicker">Nasıl işliyor</p>
        <Reveal as="h2" className="h2" text="Üç adım, bir kase." />
        <p className="steps__sub">Abonelik budur: konuşuruz, pişiririz, kapına bırakırız.</p>
      </div>

      <div className="stack">
        {CARDS.map((c) => (
          <article className={`stack__card stack__card--${c.tone}`} key={c.step}>
            <div className="stack__col">
              <span className="stack__step">{c.step}</span>
              <h3 className="stack__title">{c.title}</h3>
              <p className="stack__text">{c.text}</p>
            </div>
            <div className="stack__art">{art(c.art)}</div>
          </article>
        ))}
      </div>
    </section>
  )
}
