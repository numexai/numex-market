// Google Fonts CSS'ini kendi sunucumuza alır: woff2 dosyalarını indirir,
// url() yollarını yerelleştirir. Yalnız latin + latin-ext (Türkçe için şart).
import fs from 'node:fs'
import path from 'node:path'

const dir = path.join('src', 'fonts')
const css = fs.readFileSync(path.join(dir, 'gf.css'), 'utf8')
const blocks = css.split('@font-face').slice(1)
const out = []
let n = 0

for (const raw of blocks) {
  const b = raw.split('}')[0] + '}'
  const fam = /font-family: '([^']+)'/.exec(b)?.[1]
  const weight = /font-weight: (\d+)/.exec(b)?.[1]
  const url = /url\((https:[^)]+)\)/.exec(b)?.[1]
  const uni = /unicode-range: ([^;]+);/.exec(b)?.[1] || ''
  if (!fam || !url) continue
  // latin-ext ve latin dışındaki altkümeleri at (kiril, yunan, vietnam...)
  const isLatin = /U\+0100/.test(uni) || /U\+FFFD|U\+0000-00FF/.test(uni)
  if (!isLatin) continue

  const file = `${fam.toLowerCase().replace(/ /g, '-')}-${weight}-${n++}.woff2`
  out.push(
    `@font-face{font-family:'${fam}';font-style:normal;font-weight:${weight};font-display:swap;` +
      `src:url('./${file}') format('woff2');unicode-range:${uni};}`
  )
  fs.writeFileSync(path.join(dir, file), Buffer.from(await (await fetch(url)).arrayBuffer()))
  console.log('indirildi', file)
}

fs.writeFileSync(path.join(dir, 'fonts.css'), out.join('\n') + '\n')
fs.unlinkSync(path.join(dir, 'gf.css'))
console.log('toplam', out.length, 'yüz dosyası')
