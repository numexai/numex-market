import { useEffect } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { bus } from './lib/bus'
import Nav from './components/Nav'
import Hero from './components/Hero'
import Band from './components/Band'
import Ticker from './components/Ticker'
import Steps from './components/Steps'
import Counter from './components/Counter'
import Recipes from './components/Recipes'
import Reviews from './components/Reviews'
import Quiz from './components/Quiz'
import Dinner from './components/Dinner'
import Faq from './components/Faq'
import Footer from './components/Footer'

gsap.registerPlugin(ScrollTrigger)

export default function App() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.documentElement.classList.toggle('is-reduce', reduce)

    let lenis = null
    if (!reduce) {
      lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: true })
      window.__lenis = lenis
      lenis.on('scroll', ScrollTrigger.update)
      const raf = (t) => lenis.raf(t * 1000)
      gsap.ticker.add(raf)
      gsap.ticker.lagSmoothing(0)
    }

    // İmleç konumu: göz bebekleri ve kart sürüklenmeleri bunu okur
    let tx = 0
    let ty = 0
    let x = 0
    let y = 0
    const onMove = (e) => {
      tx = (e.clientX / window.innerWidth) * 2 - 1
      ty = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    let lastY = window.scrollY
    const tick = () => {
      x += (tx - x) * 0.14
      y += (ty - y) * 0.14
      const s = document.documentElement.style
      s.setProperty('--mx', x.toFixed(3))
      s.setProperty('--my', y.toFixed(3))

      const now = window.scrollY
      bus.vel += (now - lastY - bus.vel) * 0.22
      bus.y = now
      lastY = now
      if (Math.abs(bus.vel) < 0.02) bus.vel = 0
      window.__bus = bus
    }
    gsap.ticker.add(tick)

    const onLoad = () => ScrollTrigger.refresh()
    window.addEventListener('load', onLoad)
    const t = setTimeout(() => ScrollTrigger.refresh(), 900)

    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('load', onLoad)
      gsap.ticker.remove(tick)
      clearTimeout(t)
      if (lenis) lenis.destroy()
      window.__lenis = null
    }
  }, [])

  return (
    <div className="frame">
      <Nav />
      <main className="frame__main">
        <Hero />
        <Band />
        <Ticker items={['YAVAŞ PİŞİRİM', 'GERÇEK ET', 'GRAMA GÖRE PORSİYON', 'İKİ HAFTADA BİR TESLİMAT', 'KATKI MADDESİ YOK']} />
        <Steps />
        <Counter />
        <Recipes />
        <Reviews />
        <Quiz />
        <Dinner />
        <Ticker items={['İYİ BURUNLARIN HAKKI TAZE MAMA', 'KUTU KAPIDA', 'KASE DOLU', 'KUYRUK SERBEST']} />
        <Faq />
      </main>
      <Footer />
    </div>
  )
}
