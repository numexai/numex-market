import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { Eyes } from './Bits'
import { scrollToId } from '../lib/bus'

const COLORS = ['#FF4B1F', '#2340E8', '#FF8EC0', '#B8A4FF', '#FFD23F', '#1A1311', '#FFFBF2']

export default function Footer() {
  const canvas = useRef(null)

  useEffect(() => {
    const cv = canvas.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0
    let h = 0
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let balls = []
    const pointer = { x: -999, y: -999, active: false }

    const resize = () => {
      const r = cv.getBoundingClientRect()
      w = r.width
      h = r.height
      cv.width = w * dpr
      cv.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.max(14, Math.min(34, Math.round(w / 46)))
      balls = Array.from({ length: count }, (_, i) => {
        const rad = 14 + Math.random() * 30
        return {
          x: Math.random() * w,
          y: Math.random() * -h,
          vx: (Math.random() - 0.5) * 1.2,
          vy: Math.random() * 1.5,
          r: rad,
          c: COLORS[i % COLORS.length],
          ring: Math.random() > 0.72,
        }
      })
    }
    resize()
    const onResize = () => resize()
    window.addEventListener('resize', onResize)

    const onMove = (e) => {
      const r = cv.getBoundingClientRect()
      pointer.x = e.clientX - r.left
      pointer.y = e.clientY - r.top
      pointer.active = true
    }
    const onLeave = () => {
      pointer.active = false
      pointer.x = -999
      pointer.y = -999
    }
    cv.addEventListener('pointermove', onMove)
    cv.addEventListener('pointerleave', onLeave)

    const step = () => {
      ctx.clearRect(0, 0, w, h)
      const n = balls.length
      for (let i = 0; i < n; i++) {
        const b = balls[i]
        if (!reduce) {
          b.vy += 0.28
          b.vx *= 0.995
          b.x += b.vx
          b.y += b.vy

          if (b.y + b.r > h) {
            b.y = h - b.r
            b.vy *= -0.55
            b.vx *= 0.92
          }
          if (b.x - b.r < 0) {
            b.x = b.r
            b.vx = Math.abs(b.vx) * 0.7
          }
          if (b.x + b.r > w) {
            b.x = w - b.r
            b.vx = -Math.abs(b.vx) * 0.7
          }
          if (b.y - b.r < -h) {
            b.y = -b.r
            b.vy = Math.abs(b.vy) * 0.5
          }

          // İmleçten kaçış (kullanıcı topları itebilir)
          if (pointer.active) {
            const dx = b.x - pointer.x
            const dy = b.y - pointer.y
            const d = Math.hypot(dx, dy)
            if (d < b.r + 70 && d > 0.1) {
              const f = (1 - d / (b.r + 70)) * 6.5
              b.vx += (dx / d) * f
              b.vy += (dy / d) * f
            }
          }

          for (let j = i + 1; j < n; j++) {
            const o = balls[j]
            const dx = o.x - b.x
            const dy = o.y - b.y
            const min = b.r + o.r
            const dist = Math.hypot(dx, dy) || 0.01
            if (dist < min) {
              const nx = dx / dist
              const ny = dy / dist
              const push = (min - dist) / 2
              b.x -= nx * push
              b.y -= ny * push
              o.x += nx * push
              o.y += ny * push
              const rel = (o.vx - b.vx) * nx + (o.vy - b.vy) * ny
              if (rel < 0) {
                const imp = rel * 0.55
                b.vx += nx * imp
                b.vy += ny * imp
                o.vx -= nx * imp
                o.vy -= ny * imp
              }
            }
          }
        }

        ctx.beginPath()
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
        if (b.ring) {
          ctx.fillStyle = '#FFFBF2'
          ctx.fill()
          ctx.lineWidth = 3
          ctx.strokeStyle = '#1A1311'
          ctx.stroke()
        } else {
          ctx.fillStyle = b.c
          ctx.fill()
        }
      }
    }

    gsap.ticker.add(step)
    return () => {
      gsap.ticker.remove(step)
      window.removeEventListener('resize', onResize)
      cv.removeEventListener('pointermove', onMove)
      cv.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <footer className="foot" id="iletisim">
      <canvas className="foot__canvas" ref={canvas} />
      <div className="foot__inner">
        <div className="foot__top">
          <p className="foot__email">MERHABA@MAMOO.EXAMPLE</p>
          <div className="foot__links">
            <button onClick={() => scrollToId('tarifler')}>Tarifler</button>
            <button onClick={() => scrollToId('plan')}>Planlar</button>
            <button onClick={() => scrollToId('sss')}>Yardım</button>
            <button onClick={() => scrollToId('yorumlar')}>Kulüp</button>
            <button onClick={() => scrollToId('ust')} className="foot__top-btn">
              Başa dön ↑
            </button>
          </div>
          <div className="foot__tags">
            <span>Günlük</span>
            <span>Tarifler</span>
            <span>Bülten</span>
          </div>
        </div>

        <div className="foot__word" role="img" aria-label="MAMOO">
          <span aria-hidden="true">M</span>
          <span aria-hidden="true">A</span>
          <span aria-hidden="true">M</span>
          <span className="foot__eyes" aria-hidden="true">
            <Eyes />
          </span>
        </div>

        <div className="foot__bottom">
          <p>© 2026 MAMOO GIDA A.Ş.</p>
          <p>İstanbul · Gizlilik · Şartlar</p>
          <p className="foot__hint">Topları it · burun serbest</p>
        </div>
      </div>
    </footer>
  )
}
