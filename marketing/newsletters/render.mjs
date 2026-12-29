// Renders the page's sample newsletters with the app's own theme code.
// Run from the repository root: node marketing/newsletters/render.mjs, and again with --es.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import react from '@vitejs/plugin-react'
import sharp from 'sharp'
import { createServer } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const spanish = process.argv.includes('--es')
const t = (en, es) => spanish ? es : en
const out = path.join(root, 'marketing/assets', spanish ? 'es' : '', 'newsletters')

// The same letter in each style. The Marigold bakery also appears on the forms page.
const croissants = {
  photo: 'marketing/assets/pastries.webp',
  kicker: t('Marigold Bakery', 'Panadería Marigold'),
  headline: t('Almond croissants, this Saturday', 'Cruasanes de almendra, este sábado'),
  intro: t('You asked, so they’re back. The first tray comes out of the oven at nine.', 'Los pediste y aquí están. La primera bandeja sale del horno a las nueve.'),
  stories: [
    [t('Get there early', 'Ven temprano'), t('We’re baking sixty. Last time they were gone by eleven.', 'Haremos sesenta. La última vez se acabaron antes de las once.')],
    [t('Or let us save you a box', 'O te guardamos una caja'), t('Tell us by Friday and it’ll be waiting with your name on it.', 'Avísanos antes del viernes y te esperará con tu nombre.')],
  ],
  closing: t('See you Saturday.', 'Nos vemos el sábado.'),
  action: t('Save me a box', 'Guárdame una caja'),
}
const styles = ['crumb', 'clementine', 'sundae', 'gazette', 'sprout', 'stride']

// One newsletter for each of five shops, in the opening. English uses the app's own samples.
const wall = {
  sundae: {
    kicker: 'En la heladería', headline: 'Que sea doble',
    intro: 'Llevamos toda la semana probando dos sabores nuevos. Lo mejor es pedirlos juntos, en un cono recién hecho.',
    stories: [['Arándano', 'Cocinamos arándanos de la zona con un toque de limón y los mezclamos con la crema.'], ['Miel crujiente', 'Trocitos de panal con sal en cada bola de helado de vainilla.']],
    closing: 'Los dos llegan al mostrador el sábado.', action: 'Ver los sabores',
  },
  sprout: {
    kicker: 'Jardín interior', headline: 'Hojas nuevas en la tienda',
    intro: 'Esta mañana llegaron los ficus. Elige un rincón de tu casa y te ayudamos a encontrar la planta.',
    stories: [['Para la ventana', 'Las más pequeñas vienen en macetas de barro con plato a juego.'], ['Para un rincón vacío', 'Las más altas tienen hojas anchas y brillantes, y puedes elegir la cesta.']],
    closing: 'Hacemos entregas los sábados.', action: 'Buscar una planta',
  },
  slice: {
    kicker: 'Viernes al horno', headline: 'Recién salida del horno',
    intro: 'La masa ha reposado dos días. Esta noche pasa noventa segundos en el horno de leña.',
    stories: [['La clásica', 'Tomate, mozzarella y un puñado de albahaca de las macetas de la cocina.'], ['La atrevida', 'Champiñones asados, provolone ahumado y miel picante justo antes de cortarla.']],
    closing: 'Las primeras salen a las cinco.', action: 'Pedir para llevar',
  },
  petal: {
    kicker: 'El puesto de flores', headline: 'Hola, amapolas',
    intro: 'Ya llegaron las primeras amapolas doradas. Las atamos en ramos sueltos con un poco de hinojo silvestre.',
    stories: [['En el puesto', 'Pasa por el mercado del sábado y llévate un ramo con los capullos aún cerrados.'], ['En casa', 'Corta los tallos, usa un jarrón alto y míralas abrirse durante el desayuno.']],
    closing: 'Regala un poco de sol.', action: 'Pedir un ramo',
  },
  fetch: {
    kicker: 'Noticias de la manada', headline: 'Buenos perros, largos paseos',
    intro: 'Nuestro grupo de los domingos ya tiene diecinueve perros. Siempre hay sitio para uno más.',
    stories: [['La ruta de la semana', 'Seguiremos el río hasta el viejo molino. Es llana, con sombra y muchos charcos.'], ['Hora de cachorros', 'Los menores de un año se conocen en el cercado antes del paseo.']],
    closing: 'Nos vemos en la entrada a las nueve.', action: 'Unirme al paseo',
  },
}

const vite = await createServer({
  configFile: false, plugins: [react()], root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true }, resolve: { alias: { '@shared': path.join(root, 'shared') } },
})
const browser = await chromium.launch()
try {
  const { newsletterLayouts } = await vite.ssrLoadModule('/shared/newsletterLayouts.ts')
  const { coverPlaceholder } = await vite.ssrLoadModule('/shared/newsletterPhoto.tsx')
  const { themeSamples } = await vite.ssrLoadModule('/client/src/components/newsletter/editor-v2/themeSamples.ts')
  fs.mkdirSync(out, { recursive: true })

  async function render(theme, letter, name, scale) {
    const { kicker, headline, intro, stories, closing, action } = letter
    const photo = letter.photo ?? `client/public/images/newsletter-themes/${theme}.webp`
    const cover = 'data:image/webp;base64,' + fs.readFileSync(path.join(root, photo)).toString('base64')
    const html = renderToStaticMarkup(h(newsletterLayouts[theme].Layout, { letter: {
      theme, kicker, headline, intro, closing, sections: stories.map(([heading, text]) => ({ heading, text })),
      photos: [coverPlaceholder(cover)], action: { label: action, href: '#' },
    } }))
    const page = await browser.newPage({ viewport: { width: 600, height: 100 }, deviceScaleFactor: scale })
    await page.setContent(`<style>body{margin:0}</style>${html}`)
    await page.evaluate(() => Promise.all([...document.images].map(image => image.decode())))
    const { width, height } = await sharp(await page.screenshot({ fullPage: true })).webp({ quality: 82 }).toFile(path.join(out, name + '.webp'))
    await page.close()
    console.log(name, width, height)
  }

  for (const theme of styles) await render(theme, croissants, 'style-' + theme, 1.6)
  for (const theme of Object.keys(wall)) await render(theme, spanish ? wall[theme] : themeSamples[theme], 'shop-' + theme, 1)
} finally {
  await browser.close()
  await vite.close()
}
