import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/v2/real-estate/'
const errors = []
const watchdog = setTimeout(() => {
  console.error('Checks did not finish within 60 seconds')
  process.exit(1)
}, 60_000)
const browser = await chromium.launch()

async function open(width) {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  page.setDefaultTimeout(6000)
  await page.clock.setFixedTime(new Date('2027-03-01T12:00:00'))
  await page.goto(url)
  await page.locator('#street li').first().waitFor()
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
    const range = document.createRange()
    range.selectNodeContents(document.querySelector('.terms'))
    const [terms, zippy] = [range.getBoundingClientRect(), box('.zippy')]
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      terms: terms.right <= zippy.left || terms.bottom <= zippy.top,
      delivery: box('.delivery').height < 24,
      headline: box('#headline').height <= 2 * parseFloat(getComputedStyle(document.querySelector('#headline')).lineHeight) + 1,
      // Text wider than its house would run into the next year.
      street: [...document.querySelectorAll('#street li > div')].every(year => year.scrollWidth <= year.clientWidth),
      footer: [...document.querySelectorAll('footer a')].every(link => link.getClientRects().length === 1),
    }
  })
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/real-estate-${width}.png`, fullPage: true })
  assert.deepEqual(stats, { overflow: 0, terms: true, delivery: true, headline: true, street: true, footer: true }, `Layout at ${width}`)
}

async function checkYears() {
  const page = await open(1440)
  const closing = page.locator('[name=closing]')
  const next = page.locator('#next')
  const count = state => page.locator(`#street .${state}`).count()

  // 2024 closing: the anniversaries in 2025 and 2026 have passed.
  assert.match(await next.innerText(), /June 14, 2027.*10 chances/)
  assert.deepEqual([await count('past'), await count('next')], [2, 1])

  await closing.fill('2024-02-29')
  assert.match(await next.innerText(), /February 29, 2028/)
  await closing.fill('2026-03-01') // An anniversary today has gone; the next is a year away.
  assert.match(await next.innerText(), /March 1, 2028/)
  await closing.fill('2027-03-01')
  assert.match(await next.innerText(), /March 1, 2028.*12 chances/)
  await closing.fill('2016-03-01')
  assert.match(await next.innerText(), /March 1, 2028.*the year the typical owner sells/)
  assert.equal(await page.locator('#street li').count(), 12)
  await closing.fill('2001-01-01')
  assert.match(await next.innerText(), /last 11 years/)
  assert.equal(await page.locator('#street li').count(), 0)
  await closing.fill('2024-06-14')
  assert.equal(await page.locator('#street li').count(), 12)

  await page.locator('[name=first]').fill('<b>Ana</b>')
  assert.match(await page.locator('#letter h3').innerText(), /<b>Ana<\/b>!/)
}

async function checkReasons(width) {
  const page = await open(width)
  for (const name of ['lease', 'move', 'referral', 'value']) {
    const option = page.locator(`button[aria-controls="${name}-note"]`)
    await option.click()
    assert.equal(await option.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('#invitation div:visible').getAttribute('id'), `${name}-note`)
  }
}

async function checkEstimate() {
  const page = await open(1440)
  const amount = page.locator('#amount strong')
  assert.equal(await amount.innerText(), '$10,000')
  assert.match(await page.locator('#moves').innerText(), /120 past clients.*about 10 of them/)
  await page.locator('#calculator .choices label', { hasText: '3' }).click()
  assert.equal(await amount.innerText(), '$30,000')
  await page.locator('[name=price]').fill('650000')
  await page.locator('[name=rate]').fill('3')
  assert.equal(await amount.innerText(), '$58,500')
  await page.locator('[name=rate]').fill('')
  assert.equal(await amount.innerText(), '–')
}

async function checkIndustries(width) {
  const page = await open(width)
  const industries = page.locator('nav summary', { hasText: 'Industries' })
  const link = page.locator('nav a', { hasText: 'Real estate' })
  for (const path of ['../', '../forms/', '../promos/', './']) {
    await page.goto(new URL(path, url).href)
    if (width <= 960) await page.locator('.menu').click()
    assert(await link.isHidden())
    await industries.click()
    assert(await link.isVisible())
    if (path === './') {
      assert.equal(await link.getAttribute('aria-current'), 'page')
      await page.keyboard.press('Escape')
      assert(await link.isHidden())
      assert(await industries.evaluate(summary => summary === document.activeElement))
    } else {
      await link.click()
      await page.locator('#street li').first().waitFor()
    }
  }
}

async function checkLinks() {
  const page = await open(1440)
  await page.goto(new URL('../', url).href)
  await page.locator('footer a', { hasText: 'Real estate' }).click()
  await page.locator('#street li').first().waitFor()
  await page.locator('nav summary', { hasText: 'Products' }).click()
  await page.locator('nav a', { hasText: 'Birthdays' }).click()
  await page.locator('#birthdays[aria-selected=true]').waitFor()
}

try {
  await Promise.all([
    ...[1536, 1280, 1024, 961, 768, 701, 430, 390, 320].map(checkLayout),
    checkYears(),
    checkReasons(1440),
    checkReasons(390),
    checkEstimate(),
    checkIndustries(1440),
    checkIndustries(390),
    checkLinks(),
  ])
  assert.deepEqual(errors, [])
  console.log('Real estate page checks passed')
} finally {
  clearTimeout(watchdog)
  await browser.close()
}
