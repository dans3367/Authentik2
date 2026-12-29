import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/newsletters/'
const errors = []
const watchdog = setTimeout(() => {
  console.error('Checks did not finish within 60 seconds')
  process.exit(1)
}, 60_000)
const browser = await chromium.launch()

async function open(width, path = './') {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  page.setDefaultTimeout(6000)
  await page.goto(new URL(path, url).href)
  await page.locator('#body h3').waitFor({ state: 'attached' })
  return page
}

async function checkLayout(width, path) {
  const page = await open(width, path)
  await page.evaluate(() => {
    for (const image of document.images) image.loading = 'eager'
    return Promise.all([document.fonts.ready, ...[...document.images].map(image => image.decode())])
  })
  const stats = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect()
    const terms = document.createRange()
    terms.selectNodeContents(document.querySelector('.terms'))
    const [text, zippy, rack] = [terms.getBoundingClientRect(), box('.zippy'), box('.rack')]
    const headline = document.querySelector('#headline')
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      headline: Math.round(box('#headline').height / parseFloat(getComputedStyle(headline).lineHeight)),
      terms: text.right <= zippy.left || text.bottom <= zippy.top,
      // Every newsletter runs past the bottom of the rack.
      rack: [...document.querySelectorAll('.rack img')].every(image => image.getBoundingClientRect().bottom >= rack.bottom),
      targets: [...document.querySelectorAll('main button')].every(target => target.getBoundingClientRect().height >= 44),
    }
  })
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/newsletters${path ? '-es' : ''}-${width}.png`, fullPage: true })
  assert.deepEqual(stats, { overflow: 0, headline: 2, terms: true, rack: true, targets: true }, `Layout at ${width} ${path || ''}`)
}

async function checkDemos(width) {
  const page = await open(width)
  const [body, subject] = [page.locator('#body'), page.locator('#subject')]
  const edit = name => page.locator('#edits').getByRole('button', { name })
  const first = await body.innerText()
  await edit('Shorten').click()
  assert((await body.innerText()).length < first.length)
  await edit('Make warmer').click()
  assert.match(await body.innerText(), /We missed them too/)
  assert.equal(await edit('Shorten').getAttribute('aria-pressed'), 'false')
  await edit('New subject').click()
  assert.equal(await subject.innerText(), 'Sixty croissants. Saturday at nine.')
  assert.match(await body.innerText(), /We missed them too/)
  await edit('Make warmer').click()
  assert.equal(await body.innerText(), first)

  for (const theme of ['clementine', 'sundae', 'gazette', 'sprout', 'stride', 'crumb']) {
    await page.locator(`[data-theme=${theme}]`).click()
    assert.equal(await page.locator('#looks [aria-pressed=true]').count(), 1)
    assert.match(await page.locator('#look').getAttribute('src'), new RegExp('style-' + theme))
    assert.match((await page.locator('#look').getAttribute('alt')).toLowerCase(), new RegExp(theme))
  }

  for (const [index, size] of [[0, 214], [2, 36], [1, 82]]) {
    await page.locator('#groups button').nth(index).click()
    assert.equal(await page.locator('#reach').innerText(), String(size))
    assert.equal(await page.locator('#crowd .in').count(), size)
  }
  assert.equal(await page.locator('#crowd i').count(), 214)
}

async function checkSpanish() {
  const page = await open(1440, '../es/newsletters/')
  assert.match(await page.locator('#body').innerText(), /Vuelven los cruasanes/)
  await page.locator('[data-theme=sundae]').click()
  assert.match(await page.locator('#look').getAttribute('src'), /\/es\/newsletters\/style-sundae/)
}

async function checkNavigation(width) {
  const page = await open(width)
  const link = page.locator('nav a', { hasText: 'Newsletters' })
  for (const path of ['../', '../birthdays/', '../celebrations/', '../dentists/', '../forms/', '../promos/', '../real-estate/', '../restaurants/', '../salons/', '../schools/', '../support/', '../universities/', './']) {
    await page.goto(new URL(path, url).href)
    if (width <= 960) await page.locator('.menu').click()
    await page.locator('nav summary', { hasText: 'Products' }).click()
    assert(await link.isVisible())
    if (path === './') assert.equal(await link.getAttribute('aria-current'), 'page')
    else {
      await link.click()
      await page.locator('#body h3').waitFor()
    }
  }
  await page.goto(new URL('../', url).href)
  await page.locator('footer a', { hasText: 'Newsletters' }).click()
  await page.locator('#body h3').waitFor()
}

try {
  await Promise.all([
    ...[1536, 1280, 1024, 961, 768, 701, 640, 430, 390, 320].map(width => checkLayout(width)),
    ...[1280, 961, 768, 390, 320].map(width => checkLayout(width, '../es/newsletters/')),
    checkDemos(1440),
    checkDemos(390),
    checkSpanish(),
    checkNavigation(1440),
    checkNavigation(390),
  ])
  assert.deepEqual(errors, [])
  console.log('Newsletter page checks passed')
} finally {
  clearTimeout(watchdog)
  await browser.close()
}
