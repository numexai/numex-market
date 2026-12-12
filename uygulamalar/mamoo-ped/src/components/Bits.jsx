import { Fragment, useEffect, useRef } from 'react'
import gsap from 'gsap'

/* ── Gözler: fareyi izler (pupil, --mx / --my değişkenleriyle) ─────────── */
export function Eyes({ className = '' }) {
  return (
    <span className={`eyes ${className}`} aria-hidden="true">
      <i className="eye">
        <b className="pupil" />
      </i>
      <i className="eye">
        <b className="pupil" />
      </i>
    </span>
  )
}

/* ── Çizilmiş köpek yüzü ───────────────────────────────────────────────── */
export function DogFace({ className = '', mood = 'up' }) {
  return (
    <svg className={`dog ${className}`} viewBox="0 0 220 170" aria-hidden="true">
      <ellipse cx="110" cy="150" rx="66" ry="18" fill="#1A1311" opacity=".12" />
      <path
        d="M60 44c-24 4-34 26-30 48 3 17 12 26 24 22 10-3 12-16 8-30-3-11-6-24-2-40Z"
        fill="#FFFBF2"
        stroke="#1A1311"
        strokeWidth="4"
      />
      <path
        d="M160 44c24 4 34 26 30 48-3 17-12 26-24 22-10-3-12-16-8-30 3-11 6-24 2-40Z"
        fill="#FFFBF2"
        stroke="#1A1311"
        strokeWidth="4"
      />
      <circle cx="110" cy="86" r="58" fill="#FFFBF2" stroke="#1A1311" strokeWidth="4" />
      <ellipse cx="110" cy="116" rx="34" ry="27" fill="#FFFBF2" stroke="#1A1311" strokeWidth="4" />
      <ellipse cx="110" cy="102" rx="13" ry="10" fill="#1A1311" />
      <path d="M110 112v9M99 124c4 5 18 5 22 0" stroke="#1A1311" strokeWidth="4" fill="none" strokeLinecap="round" />
      <g className={`pupil-group ${mood}`}>
        <circle cx="88" cy="70" r="13" fill="#FFFBF2" stroke="#1A1311" strokeWidth="4" />
        <circle cx="132" cy="70" r="13" fill="#FFFBF2" stroke="#1A1311" strokeWidth="4" />
        <circle className="pupil-svg" cx="88" cy="70" r="6" fill="#1A1311" />
        <circle className="pupil-svg" cx="132" cy="70" r="6" fill="#1A1311" />
      </g>
      <path d="M74 48c6-6 14-8 22-6M146 48c-6-6-14-8-22-6" stroke="#1A1311" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/* ── Tabak: krem çerçeve + mama ────────────────────────────────────────── */
export function Plate({ className = '', size = 200 }) {
  return (
    <svg className={`plate ${className}`} viewBox="0 0 200 200" width={size} height={size} aria-hidden="true">
      <circle cx="100" cy="100" r="94" fill="#FFFBF2" stroke="#1A1311" strokeWidth="5" />
      <circle cx="100" cy="100" r="60" fill="#8A5A31" stroke="#1A1311" strokeWidth="4" />
      <circle cx="80" cy="86" r="5.5" fill="#59C36A" />
      <circle cx="112" cy="78" r="5" fill="#FF4B1F" />
      <circle cx="96" cy="104" r="5.5" fill="#FFD23F" />
      <circle cx="120" cy="110" r="5" fill="#59C36A" />
      <circle cx="86" cy="120" r="5" fill="#FFD23F" />
      <circle cx="106" cy="128" r="4.5" fill="#FF4B1F" />
    </svg>
  )
}

/* ── Mama paketi ───────────────────────────────────────────────────────── */
export function Pack({ className = '', title = 'DANA ZİYAFETİ', color = '#FF4B1F' }) {
  return (
    <div className={`pack ${className}`} style={{ '--pack': color }}>
      <div className="pack__body">
        <div className="pack__brand">
          MAM
          <Eyes className="eyes--tiny" />
        </div>
        <div className="pack__name">{title}</div>
        <div className="pack__meta">Yavaş pişmiş · 400 g</div>
      </div>
      <div className="pack__seal">
        <Eyes className="eyes--seal" />
      </div>
    </div>
  )
}

/* ── Manyetik buton: imlece doğru yumuşakça çekilir ───────────────────── */
export function Magnetic({ children, className = 'btn', href, onClick, type, ...rest }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3' })
    const move = (e) => {
      const r = el.getBoundingClientRect()
      xTo((e.clientX - (r.left + r.width / 2)) * 0.16)
      yTo((e.clientY - (r.top + r.height / 2)) * 0.24)
    }
    const leave = () => {
      xTo(0)
      yTo(0)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
      gsap.killTweensOf(el)
    }
  }, [])

  const Tag = href ? 'a' : 'button'
  return (
    <Tag
      ref={ref}
      className={className}
      href={href}
      type={href ? undefined : type || 'button'}
      onClick={onClick}
      {...rest}
    >
      {children}
    </Tag>
  )
}

/* ── Kelime kelime açılan metin ────────────────────────────────────────── */
export function Reveal({ text, as: Tag = 'p', className = '', stagger = 0.018 }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const words = el.querySelectorAll('.w > span')
    const statik =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.webdriver === true
    if (statik) {
      gsap.set(words, { yPercent: 0, opacity: 1 })
      return
    }
    const tw = gsap.from(words, {
      yPercent: 118,
      opacity: 0,
      duration: 0.85,
      ease: 'power3.out',
      stagger,
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    })
    return () => {
      tw.scrollTrigger && tw.scrollTrigger.kill()
      tw.kill()
    }
  }, [text, stagger])

  return (
    <Tag ref={ref} className={className}>
      {text.split(' ').map((w, i, arr) => (
        <Fragment key={i}>
          <span className="w">
            <span>{w}</span>
          </span>
          {i < arr.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </Tag>
  )
}

/* ── Şerit / bant hareketi: kaydırma hızıyla hızlanır, yön değiştirir ──── */
export function useMarquee(ref, { speed = 0.6, boost = 0.55 } = {}) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const inner = el.querySelector('[data-track]')
    if (!inner) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let pos = 0
    let half = inner.scrollWidth / 2
    const measure = () => {
      half = inner.scrollWidth / 2
    }
    measure()
    const onResize = () => measure()
    window.addEventListener('resize', onResize)

    const tick = () => {
      const vel = window.__bus ? window.__bus.vel : 0
      const dir = vel < -1.2 ? -1 : 1
      pos -= (speed + Math.min(Math.abs(vel) * boost, 22)) * dir * 0.9
      if (half > 0) {
        if (pos <= -half) pos += half
        if (pos > 0) pos -= half
      }
      inner.style.transform = `translate3d(${pos.toFixed(2)}px,0,0)`
    }
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      window.removeEventListener('resize', onResize)
    }
  }, [ref, speed, boost])
}
