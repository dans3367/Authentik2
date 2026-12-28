import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/salons/'
const errors = []
const watchdog = setTimeout(() => {
  console.error('Checks did not finish within 60 seconds')
  process.exit(1)
}, 60_000)
const browser = await chromium.launch()

async function open(width, path = './') {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await context.newPage()
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  page.setDefaultTimeout(6000)
  await page.goto(new URL(path, url).href)
  await page.locator('#note h3').waitFor({ state: 'attached' })
  return page
}

async function checkLayout(width, path) {
  const page = await open(width, path)
  await page.evaluate(() => {
    for (const image of document.images) image.loading = 'eager'
    // Hidden samples have no layout, but their images still have to load.
    return Promise.all([document.fonts.ready, ...[...document.images].map(image => image.decode())])
  })
  const stats = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect()
    const [notice, zippy] = [box('.scene .notice'), box('.scene .zippy')]
    const headline = document.querySelector('#headline')
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      headline: box('#headline').height <= 2 * parseFloat(getComputedStyle(headline).lineHeight) + 1,
      notice: notice.left >= 0 && notice.right <= zippy.left,
      targets: [...document.querySelectorAll('main button:not(.lion), main .choices span, main select')].every(target => target.getBoundingClientRect().height >= 44),
    }
  })
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/salons${path ? '-es' : ''}-${width}.png`, fullPage: true })
  assert.deepEqual(stats, { overflow: 0, headline: true, notice: true, targets: true }, `Layout at ${width} ${path || ''}`)
}

async function checkTopics(width) {
  const page = await open(width)
  for (const name of ['color', 'cut', 'barber', 'beard']) {
    const option = page.locator(`button[aria-controls="${name}-letter"]`)
    await option.click()
    assert.equal(await page.locator('.topics [aria-pressed=true]').count(), 1)
    assert.equal(await option.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('.inbox article:visible').getAttribute('id'), `${name}-letter`)
  }
}

async function checkNote() {
  const page = await open(1440)
  const note = page.locator('#note')
  assert.match(await note.innerText(), /fade growing out[^]*every 3 weeks for fades and short cuts[^]*December fills up early[^]*Tuesday mornings usually have room/)
  await page.locator('[name=service]').selectOption('2')
  await page.locator('[name=quiet]').selectOption('3')
  // A new service brings its own gap, which can still be changed.
  assert.match(await note.innerText(), /roots showing[^]*every 6 weeks for color[^]*Thursday evenings usually/)
  await page.locator('#visit .choices label', { hasText: '8 weeks' }).click()
  await page.locator('#visit .choices label', { hasText: 'Wedding season' }).click()
  assert.match(await note.innerText(), /every 8 weeks for color[^]*Going to a wedding/)

  await page.locator('#copy').click()
  await page.locator('.copy [role=status]', { hasText: 'Text copied' }).waitFor()
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^Are your roots showing\?\n\nWe suggest a visit every 8 weeks/)

  const spanish = await open(1440, '../es/salons/')
  assert.match(await spanish.locator('#note').innerText(), /Para los degradados y los cortes cortos.*cada 3 semanas[^]*los martes por la mañana/)
}

// The scissors have to reach the mane without leaving the picture, and then stop.
async function checkTrim(width) {
  const page = await open(width)
  assert(await page.locator('#beard-letter img').isVisible())
  assert(await page.locator('.lion').isHidden())
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('.art:not([data-active])').waitFor({ state: 'attached' })
  await page.locator('.lion').click()
  const reach = await page.evaluate(() => {
    const shears = document.querySelector('.dpm-shears')
    const [animation] = shears.getAnimations()
    animation.pause()
    animation.currentTime = 4000 * .53
    const box = selector => document.querySelector(selector).getBoundingClientRect()
    const [pivot, mane, scene] = ['.dpm-shears circle', '.dpm-quiff', '.lion'].map(box)
    animation.play()
    return Math.abs(pivot.left - mane.right) < mane.width / 2 && pivot.top > scene.top && pivot.bottom < mane.bottom
  })
  assert(reach, `Scissors at ${width}`)
  await page.locator('.art:not([data-active])').waitFor({ state: 'attached' })
  assert.equal(await page.evaluate(() => document.querySelector('.lion').getAnimations({ subtree: true }).filter(a => a.playState === 'running').length), 0)
}

async function checkNavigation(width) {
  const page = await open(width)
  const link = page.locator('nav a', { hasText: 'Barbers and salons' })
  for (const path of ['../', '../birthdays/', '../celebrations/', '../dentists/', '../forms/', '../promos/', '../real-estate/', '../restaurants/', '../schools/', '../support/', '../universities/', './']) {
    await page.goto(new URL(path, url).href)
    if (width <= 960) await page.locator('.menu').click()
    await page.locator('nav summary', { hasText: 'Who it’s for' }).click()
    assert(await link.isVisible())
    if (path === './') assert.equal(await link.getAttribute('aria-current'), 'page')
    else {
      await link.click()
      await page.locator('#note h3').waitFor()
    }
  }
  await page.goto(new URL('../', url).href)
  await page.locator('footer a', { hasText: 'Barbers and salons' }).click()
  await page.locator('#note h3').waitFor()
}

try {
  await Promise.all([
    ...[1536, 1280, 1024, 961, 901, 768, 701, 640, 430, 390, 320].map(width => checkLayout(width)),
    ...[1280, 961, 768, 390, 320].map(width => checkLayout(width, '../es/salons/')),
    checkTopics(1440),
    checkTopics(390),
    checkNote(),
    checkTrim(1440),
    checkTrim(390),
    checkNavigation(1440),
    checkNavigation(390),
  ])
  assert.deepEqual(errors, [])
  console.log('Salon page checks passed')
} finally {
  clearTimeout(watchdog)
  await browser.close()
}
