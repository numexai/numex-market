import { useRef } from 'react'
import { useMarquee } from './Bits'

export default function Ticker({ items, variant = 'ink' }) {
  const ref = useRef(null)
  useMarquee(ref, { speed: 0.42, boost: 0.5 })

  const block = (key) => (
    <div className="ticker__row" key={key}>
      {items.map((t, i) => (
        <span className="ticker__item" key={`${key}-${i}`}>
          {t}
          <i className="ticker__dot" />
        </span>
      ))}
    </div>
  )

  return (
    <div className={`ticker ticker--${variant}`} ref={ref}>
      <div className="ticker__track" data-track>
        {block('a')}
        {block('b')}
      </div>
    </div>
  )
}
