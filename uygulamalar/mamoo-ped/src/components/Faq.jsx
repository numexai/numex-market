import { useRef, useState } from 'react'
import { Reveal } from './Bits'

const ITEMS = [
  {
    q: 'Mama gerçekten her gün taze mi?',
    a: 'Mutfakta yavaş pişirilir, porsiyonlanır ve dondurulur. Kutu kapına geldiğinde dondurucuya atarsın; her sabah bir paket çıkarırsın. Çözüldükten sonra 3 gün buzdolabında durur.',
  },
  {
    q: 'Köpeğim seçici, yemezse ne olur?',
    a: 'İlk kutu bizden. Beğenmezse kalan paketleri iade alırız, ücret yazmayız. Planını iki dokunuşla değiştirebilir ya da duraklatabilirsin.',
  },
  {
    q: 'Teslimat nereye, ne zaman geliyor?',
    a: 'İstanbul, Ankara, İzmir ve 12 ilde iki haftada bir teslim ediyoruz. Kurye kutu kapına gelmeden 30 dakika önce bildirim gönderir.',
  },
  {
    q: 'Porsiyonu kim hesaplıyor?',
    a: 'Veteriner hekimlerle kurduğumuz model; kilo, yaş, aktivite ve kısırlaştırma durumuna göre günlük gramı hesaplar. Kilo değişirse plan da değişir.',
  },
  {
    q: 'İçinde tahıl, katkı, koruyucu var mı?',
    a: 'Hayır. Et, sebze, tahıl ve yağ; hepsi mutfakta pişer. Etiketinde okunmayan tek kelime yok.',
  },
]

export default function Faq() {
  const [open, setOpen] = useState(0)
  const listRef = useRef(null)

  return (
    <section className="faq" id="sss">
      <div className="faq__head">
        <p className="kicker">Sıkça sorulanlar</p>
        <Reveal as="h2" className="h2" text="Merak eden burunlar için." />
      </div>
      <div className="faq__list" ref={listRef}>
        {ITEMS.map((it, i) => {
          const isOpen = open === i
          return (
            <div className={`faq__item ${isOpen ? 'is-open' : ''}`} key={it.q}>
              <button className="faq__q" onClick={() => setOpen(isOpen ? -1 : i)} aria-expanded={isOpen}>
                <span>{it.q}</span>
                <i className="faq__sign">{isOpen ? '–' : '+'}</i>
              </button>
              <div className="faq__aWrap" style={{ gridTemplateRows: isOpen ? '1fr' : '0fr' }}>
                <div className="faq__a">
                  <p>{it.a}</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
