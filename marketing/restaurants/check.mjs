import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/restaurants/'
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
  await page.locator('#tip h3').waitFor({ state: 'attached' })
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
    const [notice, zippy] = [box('.scene .notice'), box('.zippy')]
    const headline = document.querySelector('#headline')
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      headline: box('#headline').height <= 2 * parseFloat(getComputedStyle(headline).lineHeight) + 1,
      notice: notice.left >= 0 && notice.right <= zippy.left + zippy.width * .3,
      targets: [...document.querySelectorAll('main button, main .choices span, main select')].every(target => target.getBoundingClientRect().height >= 44),
    }
  })
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/restaurants${path ? '-es' : ''}-${width}.png`, fullPage: true })
  assert.deepEqual(stats, { overflow: 0, headline: true, notice: true, targets: true }, `Layout at ${width} ${path || ''}`)
}

async function checkTopics(width) {
  const page = await open(width)
  for (const name of ['season', 'drinks', 'chef', 'cook']) {
    const option = page.locator(`button[aria-controls="${name}-letter"]`)
    await option.click()
    assert.equal(await page.locator('.topics [aria-pressed=true]').count(), 1)
    assert.equal(await option.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('.inbox article:visible').getAttribute('id'), `${name}-letter`)
  }
}

async function checkTip() {
  const page = await open(1440)
  const disabled = (name, value) => page.locator(`[name=${name}] option[value="${value}"]`).evaluate(option => option.disabled)
  const tip = page.locator('#tip')
  assert.match(await tip.innerText(), /Fridays fill up first.*on a Tuesday[^]*before 6:00[^]*Book a week ahead/)
  assert(await disabled('quiet', '5'))
  await page.locator('[name=busy]').selectOption('6')
  await page.locator('[name=quiet]').selectOption('0')
  assert(await disabled('busy', '0'))
  assert(!await disabled('quiet', '5'))
  await page.locator('#nights .choices label', { hasText: 'After 8:30' }).click()
  await page.locator('#nights .choices label', { hasText: '2 weeks' }).click()
  assert.match(await tip.innerText(), /Saturdays fill up first.*on a Sunday[^]*after 8:30[^]*Book two weeks ahead/)

  await page.locator('#copy').click()
  await page.locator('.copy [role=status]', { hasText: 'Text copied' }).waitFor()
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^The best time to book\n\nSaturdays/)

  const spanish = await open(1440, '../es/restaurants/')
  assert.match(await spanish.locator('#tip').innerText(), /Los viernes son.*ven un martes/)
  await spanish.locator('[name=busy]').selectOption('6')
  assert.match(await spanish.locator('#tip').innerText(), /Los sábados son/)
}

async function checkNavigation(width) {
  const page = await open(width)
  const link = page.locator('nav a', { hasText: 'Restaurants' })
  for (const path of ['../', '../birthdays/', '../celebrations/', '../forms/', '../promos/', '../real-estate/', '../support/', './']) {
    await page.goto(new URL(path, url).href)
    if (width <= 960) await page.locator('.menu').click()
    await page.locator('nav summary', { hasText: 'Who it’s for' }).click()
    assert(await link.isVisible())
    if (path === './') assert.equal(await link.getAttribute('aria-current'), 'page')
    else {
      await link.click()
      await page.locator('#tip h3').waitFor()
    }
  }
  await page.goto(new URL('../', url).href)
  await page.locator('footer a', { hasText: 'Restaurants' }).click()
  await page.locator('#tip h3').waitFor()
}

try {
  await Promise.all([
    ...[1536, 1280, 1024, 961, 901, 768, 701, 430, 390, 320].map(width => checkLayout(width)),
    ...[1280, 961, 768, 390, 320].map(width => checkLayout(width, '../es/restaurants/')),
    checkTopics(1440),
    checkTopics(390),
    checkTip(),
    checkNavigation(1440),
    checkNavigation(390),
  ])
  assert.deepEqual(errors, [])
  console.log('Restaurant page checks passed')
} finally {
  clearTimeout(watchdog)
  await browser.close()
}
