import { useRef } from 'react'
import { Eyes, useMarquee } from './Bits'

const CHIPS = [
  { text: 'TAZE', color: 'pink' },
  { text: 'MAMOO AL', color: 'lilac', eyes: true },
  { text: 'GERÇEK ET', color: 'cream' },
  { text: 'YAVAŞ PİŞİRİM', color: 'yolk' },
  { text: 'İYİ BURUN', color: 'tomato', eyes: true },
  { text: 'GRAMA GÖRE', color: 'cobalt' },
]

export default function Band() {
  const ref = useRef(null)
  useMarquee(ref, { speed: 0.75, boost: 0.6 })

  const row = (key) => (
    <div className="band__row" key={key}>
      {CHIPS.map((c, i) => (
        <span className={`band__chip band__chip--${c.color}`} key={`${key}-${i}`}>
          {c.eyes && <Eyes className="eyes--chip" />}
          {c.text}
        </span>
      ))}
      <span className="band__chip band__chip--cream">MAMOO</span>
    </div>
  )

  return (
    <div className="band" ref={ref}>
      <div className="band__track" data-track>
        {row('a')}
        {row('b')}
      </div>
    </div>
  )
}
