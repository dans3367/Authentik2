import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/promos/'
const errors = []
const watchdog = setTimeout(() => {
  console.error('Checks did not finish within 60 seconds')
  process.exit(1)
}, 60_000)
const browser = await chromium.launch()

async function open(width, reducedMotion = 'reduce') {
  const page = await browser.newPage({ reducedMotion, viewport: { width, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  page.setDefaultTimeout(6000)
  await page.goto(url)
  await page.locator('#result [data-view=promo]').waitFor()
  return page
}

async function checkLayout(width) {
  const page = await open(width)
  await page.evaluate(() => {
    for (const image of document.images) image.loading = 'eager'
    return Promise.all([document.fonts.ready, ...[...document.images].map(image => image.decode())])
  })
  const stats = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect()
    const terms = document.createRange()
    terms.selectNodeContents(document.querySelector('.terms'))
    const [text, zippy] = [terms.getBoundingClientRect(), box('.zippy')]
    const heights = [...document.querySelectorAll('.wall img')].map(image => image.getBoundingClientRect().height)
    const rows = innerWidth > 700 ? [heights] : [heights.slice(0, 2), heights.slice(2)]
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      bar: box('.signin').height < 60 && (!box('.bar nav').width || box('.bar nav').right <= box('.account').left),
      terms: text.right <= zippy.left || text.bottom <= zippy.top,
      level: rows.every(row => Math.max(...row) - Math.min(...row) < 1),
    }
  })
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/promos-${width}.png`, fullPage: true })
  assert.deepEqual(stats, { overflow: 0, bar: true, terms: true, level: true }, `Layout at ${width}`)
}

async function checkDemo(width) {
  const page = await open(width)
  const result = page.locator('#result')
  const briefs = new Set()
  for (const shop of await page.locator('#shops button').all()) {
    await shop.click()
    assert.equal(await shop.getAttribute('aria-pressed'), 'true')
    briefs.add(await page.locator('#brief').innerText())
    for (const [format, ratio] of [['landscape', 1.5], ['square', 1], ['portrait', 2 / 3]]) {
      await page.locator(`[data-format=${format}]`).click()
      await page.locator(`#result img[src*="-${format}"]`).waitFor()
      // Re-selecting the current format can replace its image after waitFor.
      // Measure both boxes together from the stable stage.
      const size = await result.evaluate(container => {
        const image = container.querySelector('img')
        const [picture, stage] = [image.getBoundingClientRect(), container.getBoundingClientRect()]
        return { ratio: picture.width / picture.height, file: image.naturalWidth / image.naturalHeight, fits: picture.height <= stage.height + 1 && picture.width <= stage.width + 1 }
      })
      assert(Math.abs(size.ratio - ratio) < .01 && Math.abs(size.file - ratio) < .01 && size.fits, `${format} at ${width}: ${JSON.stringify(size)}`)
    }
    await page.getByRole('button', { name: 'Their photo' }).click()
    await page.locator('#result img[src*="-photo"]').waitFor()
  }
  assert.equal(briefs.size, 6)
}

// With motion, a shop's photo shows before its promo, and the last click wins.
async function checkOrder() {
  const page = await open(1440, 'no-preference')
  await page.getByRole('button', { name: 'Bakery' }).click()
  await page.locator('#result img[src*="cake-photo"]').waitFor()
  await page.getByRole('button', { name: 'Eyewear' }).click()
  await page.locator('#result img[src*="sunglasses-landscape"]').waitFor()
  await page.waitForTimeout(1200)
  assert.match(await page.locator('#result img').getAttribute('src'), /sunglasses-landscape/)
}

async function checkEmail() {
  const page = await open(1440)
  const subjects = new Set()
  for (const item of await page.locator('#library button').all()) {
    await item.click()
    assert.equal(await page.locator('#library [aria-pressed=true]').count(), 1)
    assert.equal(await page.locator('#email img').getAttribute('src'), await item.locator('img').getAttribute('src'))
    subjects.add(await page.locator('#email h3').innerText())
  }
  assert.equal(subjects.size, 6)
}

async function checkMenu(width) {
  const page = await open(width)
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  const follow = async name => {
    if (width <= 960) await menu.click()
    await page.locator('nav summary', { hasText: 'Products' }).click()
    await page.locator('nav a', { hasText: name }).click()
  }
  assert.equal((await page.locator('nav [aria-current]').textContent()).trim(), 'Promos')
  await follow('Forms')
  await page.locator('#shop-form form').waitFor()
  await follow('Promos')
  await page.locator('#result img').waitFor()
  await follow('Birthdays')
  await page.locator('#maker').waitFor()
  await follow('Promos')
  await page.locator('#result img').waitFor()
}

try {
  await Promise.all([
    ...[1536, 1280, 1201, 1101, 1024, 961, 768, 701, 430, 390, 320].map(checkLayout),
    checkDemo(1440),
    checkDemo(390),
    checkOrder(),
    checkEmail(),
    checkMenu(1440),
    checkMenu(390),
  ])
  assert.deepEqual(errors, [])
  console.log('Promos page checks passed')
} finally {
  clearTimeout(watchdog)
  await browser.close()
}
