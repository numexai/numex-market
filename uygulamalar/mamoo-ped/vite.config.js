import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Göreli taban: site bir alt dizine (ör. /mamoo/) ya da özel alan adına yayınlandığında
  // mutlak /assets/... yolları 404 dönüp sayfayı tamamen beyaz bırakmasın.
  base: './',
  plugins: [react()],
  server: { port: 5183, strictPort: true },
})
