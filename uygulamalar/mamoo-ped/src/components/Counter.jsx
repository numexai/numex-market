import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { DogFace } from './Bits'

export default function Counter() {
  const root = useRef(null)
  const [val, setVal] = useState(0)

  useEffect(() => {
    const obj = { v: 0 }
    const tw = gsap.to(obj, {
      v: 300,
      ease: 'power2.out',
      duration: 2.4,
      onUpdate: () => setVal(obj.v),
      scrollTrigger: { trigger: root.current, start: 'top 74%', once: true },
    })
    return () => tw.kill()
  }, [])

  return (
    <section className="count" ref={root}>
      <div className="count__block">
        <div className="count__left">
          <p className="kicker kicker--kept">Kokladıkça büyüyor</p>
          <p className="count__num">
            {Math.round(val)}
            <span>MİLYON</span>
          </p>
          <p className="count__label">kase servis edildi · 2021’den beri</p>
        </div>
        <div className="count__right">
          <DogFace className="count__dog" />
          <p className="count__quote">“Burnum bunu bir yerden tanıyor.”</p>
        </div>
      </div>
    </section>
  )
}
