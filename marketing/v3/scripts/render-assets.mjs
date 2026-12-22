// Renders the app's real newsletter themes to images, and its Lucide icons to a sprite.
// Run from the repository root: node marketing/v3/scripts/render-assets.mjs
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as lucide from 'lucide-react'
import react from '@vitejs/plugin-react'
import { createServer } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const out = path.join(root, 'marketing/v3/assets')
const themes = ['glow', 'petal', 'haven', 'smile', 'still', 'roast', 'slice', 'cadence']
const icons = {
  mail: 'Mail', cake: 'Cake', calendar: 'CalendarDays', gift: 'Gift', arrow: 'ArrowRight', menu: 'Menu', close: 'X',
  check: 'Check', tag: 'Tag',
}

const symbols = Object.entries(icons).map(([id, name]) => {
  const svg = renderToStaticMarkup(h(lucide[name], { strokeWidth: 2 }))
  return `<symbol id="${id}" viewBox="0 0 24 24">${svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</symbol>`
})
fs.writeFileSync(path.join(out, 'icons.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${symbols.join('')}</svg>\n`)

const vite = await createServer({
  configFile: false, plugins: [react()], root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true }, resolve: { alias: { '@shared': path.join(root, 'shared') } },
})
const browser = await chromium.launch()
try {
  const { newsletterLayouts } = await vite.ssrLoadModule('/shared/newsletterLayouts.ts')
  const { coverPlaceholder } = await vite.ssrLoadModule('/shared/newsletterPhoto.tsx')
  const { themeSamples } = await vite.ssrLoadModule('/client/src/components/newsletter/editor-v2/themeSamples.ts')
  const page = await browser.newPage({ viewport: { width: 600, height: 100 }, deviceScaleFactor: 2 })
  for (const theme of themes) {
    const { kicker, headline, intro, stories, closing, action } = themeSamples[theme]
    const cover = fs.readFileSync(path.join(root, `client/public/images/newsletter-themes/${theme}.webp`)).toString('base64')
    const html = renderToStaticMarkup(h(newsletterLayouts[theme].Layout, { letter: {
      theme, kicker, headline, intro, closing, sections: stories.map(([heading, text]) => ({ heading, text })),
      photos: [coverPlaceholder('data:image/webp;base64,' + cover)], action: { label: action, href: '#' },
    } }))
    await page.setContent(`<style>body{margin:0}</style>${html}`)
    await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
    const png = path.join(out, `themes/${theme}.png`)
    await page.screenshot({ path: png, fullPage: true })
    execFileSync('cwebp', ['-quiet', '-q', '82', png, '-o', png.replace('.png', '.webp')])
    fs.rmSync(png)
    console.log(theme, newsletterLayouts[theme].label, '|', themeSamples[theme].industry)
  }
} finally {
  await browser.close()
  await vite.close()
}
