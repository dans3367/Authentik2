// Saves the sample promos to marketing/assets/promos. Run it on a Mac, for its fonts.
// Needs the running dev server: node marketing/promos/samples/render.mjs
// Name a look, such as burger, to render only that one.
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import sharp from 'sharp'

const url = process.env.PAGE_URL || 'http://localhost:5176/promos/samples/'
const spanish = process.argv.includes('--es')
const assets = fileURLToPath(new URL('../../assets/' + (spanish ? 'es/' : '') + 'promos/', import.meta.url))
const looks = ['burger', 'headphones', 'cactus', 'cake', 'sunglasses', 'guitar']
const only = process.argv.slice(2).find(arg => arg !== '--es')
const sizes = { landscape: [1500, 1000], square: [1080, 1080], portrait: [1000, 1500] }

const browser = await chromium.launch()
try {
  for (const look of looks) {
    if (only && only !== look) continue
    for (const [format, [width, height]] of Object.entries(sizes)) {
      const page = await browser.newPage({ viewport: { width, height } })
      await page.goto(`${url}?look=${look}&format=${format}${spanish ? '&es' : ''}`)
      await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(image => image.decode())]))
      await sharp(await page.screenshot()).webp({ quality: 84 }).toFile(`${assets}${look}-${format}.webp`)
      await page.close()
    }
  }
} finally {
  await browser.close()
}
