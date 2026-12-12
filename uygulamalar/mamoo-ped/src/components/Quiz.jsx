import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { DogFace, Magnetic, Reveal } from './Bits'

const Q = [
  {
    q: 'Köpeğin ne kadar?',
    opts: [
      { label: 'Minik (0–10 kg)', add: 0 },
      { label: 'Orta (10–25 kg)', add: 140 },
      { label: 'İri (25 kg +)', add: 290 },
    ],
  },
  {
    q: 'Kaç yaşında?',
    opts: [
      { label: 'Yavru', add: 40 },
      { label: 'Yetişkin', add: 0 },
      { label: 'Kıdemli', add: 60 },
    ],
  },
  {
    q: 'Günde kaç öğün?',
    opts: [
      { label: 'Tek öğün', add: -80 },
      { label: 'İki öğün', add: 0 },
      { label: 'Üç öğün', add: 110 },
    ],
  },
]

const BASE = 649

export default function Quiz() {
  const [step, setStep] = useState(0)
  const [picks, setPicks] = useState([])
  const [price, setPrice] = useState(BASE)
  const priceRef = useRef(null)
  const badgeRef = useRef(null)
  const done = step >= Q.length

  const target = BASE + picks.reduce((a, p) => a + (p ? p.add : 0), 0)

  useEffect(() => {
    if (!done) return
    const obj = { v: price }
    const tw = gsap.to(obj, {
      v: target,
      duration: 1.1,
      ease: 'power3.out',
      onUpdate: () => setPrice(Math.round(obj.v)),
    })
    gsap.fromTo(priceRef.current, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'power3.out' })
    gsap.to(badgeRef.current, { rotate: 6, duration: 0.4, repeat: -1, yoyo: true, ease: 'sine.inOut' })
    return () => tw.kill()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, target])

  const pick = (o) => {
    const next = [...picks]
    next[step] = o
    setPicks(next)
    if (step + 1 === Q.length) setStep(Q.length)
    else setStep(step + 1)
  }

  const restart = () => {
    setPicks([])
    setStep(0)
    setPrice(BASE)
  }

  const mood = step === 0 ? 'up' : step === 1 ? 'side' : 'up'

  return (
    <section className="quiz" id="plan">
      <div className="panel quiz__panel">
        <div className="quiz__left">
          <p className="kicker">Plan kur</p>
          <Reveal as="h2" className="h2" text="Üç soru, köpeğine göre bir plan." />
          <p className="quiz__sub">
            Fiyat kutunun içeriğine göre yuvarlanır: porsiyon, gün ve teslimat sıklığı.
          </p>
          <div className="quiz__dogWrap">
            <DogFace className="quiz__dog" mood={mood} />
            <span className="quiz__bubble">
              {done ? 'Burnuma yattı bu.' : step === 0 ? 'Beni tartmayın, gururum var.' : 'Devam, devam.'}
            </span>
          </div>
        </div>

        <div className="quiz__card">
          {!done ? (
            <>
              <div className="quiz__bar">
                {Q.map((_, i) => (
                  <span key={i} className={i <= step ? 'on' : ''} />
                ))}
                <em>
                  {step + 1} / {Q.length}
                </em>
              </div>
              <h3 className="quiz__q">{Q[step].q}</h3>
              <div className="quiz__opts">
                {Q[step].opts.map((o) => (
                  <button key={o.label} className="quiz__opt" onClick={() => pick(o)}>
                    <span>{o.label}</span>
                    <i>→</i>
                  </button>
                ))}
              </div>
              {step > 0 && (
                <button className="quiz__back" onClick={() => setStep(step - 1)}>
                  ← Geri
                </button>
              )}
            </>
          ) : (
            <div className="quiz__result">
              <span className="quiz__badge" ref={badgeRef}>
                Hazır
              </span>
              <p className="quiz__resLabel">Senin planın · iki haftada bir</p>
              <p className="quiz__price" ref={priceRef}>
                {price.toLocaleString('tr-TR')} ₺<span>/ ay</span>
              </p>
              <ul className="quiz__sum">
                {picks.map((p, i) => (
                  <li key={i}>{p.label}</li>
                ))}
              </ul>
              <Magnetic className="btn btn--ink quiz__go">Planı başlat</Magnetic>
              <button className="quiz__back" onClick={restart}>
                ← Baştan dene
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
