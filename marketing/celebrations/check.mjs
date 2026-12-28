import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/celebrations/'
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
  await page.locator('#cards li').first().waitFor()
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
    const text = selector => {
      const range = document.createRange()
      range.selectNodeContents(document.querySelector(selector))
      return range.getBoundingClientRect()
    }
    const zippy = box('.zippy')
    const clear = selector => {
      const { right, bottom } = text(selector)
      return right <= zippy.left || bottom <= zippy.top
    }
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      zippy: ['h1', '.pitch > p', '.actions', '.terms'].every(clear),
      headline: Math.round(box('h1').height / parseFloat(getComputedStyle(document.querySelector('h1')).lineHeight)) === 2,
    }
  })
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/celebrations-${width}.png`, fullPage: true })
  assert.deepEqual(stats, { overflow: 0, zippy: true, headline: true }, `Layout at ${width}`)
}

async function checkYear(width) {
  const page = await open(width)
  const names = () => page.locator('.pick strong').allInnerTexts()
  const summary = page.locator('#summary')
  const when = page.locator('#when')
  const chip = name => page.locator('#suggestions button', { hasText: name })

  // From March 1, the year starts with St. Patrick's Day and ends with next Valentine's Day.
  assert.deepEqual(await names(), ['St. Patrick’s Day', 'Easter', 'Independence Day', 'New Year’s Day', 'Valentine’s Day'])
  assert.match(await summary.innerText(), /5 cards on.*St\. Patrick’s Day, March 17/)
  assert.match(await when.innerText(), /Wednesday, March 17, 2027/)

  await page.locator('.switch').first().click()
  assert.match(await summary.innerText(), /4 cards on.*Easter, March 28/)
  assert.match(await when.innerText(), /won’t be sent/)

  // Holidays that move each year
  for (const [name, date] of [['Mother’s Day', 'Sunday, May 9'], ['Father’s Day', 'Sunday, June 20'], ['Thanksgiving', 'Thursday, November 25'], ['Christmas', 'Saturday, December 25']]) {
    await chip(name).click()
    assert.equal(await chip(name).getAttribute('aria-pressed'), 'true')
    assert.match(await when.innerText(), new RegExp(`${date}, 2027`))
  }
  assert.match(await summary.innerText(), /8 cards on/)
  await chip('Christmas').click()
  assert(!(await names()).includes('Christmas'))
  assert.match(await when.innerText(), /March 28/)

  await page.locator('[name=occasion]').fill('<b>We’re five</b>')
  await page.locator('[name=date]').fill('2027-03-05')
  await page.locator('#event button').click()
  assert.equal((await names())[0], '<b>We’re five</b>')
  assert.equal(await page.locator('#greeting').innerText(), '<b>We’re five</b>')
  assert.match(await summary.innerText(), /Next up is <b>We’re five<\/b>, March 5/)

  for (const toggle of await page.locator('.switch:checked').all().then(all => all.reverse())) await toggle.click()
  assert.match(await summary.innerText(), /No cards on/)
}

async function checkIdeas(width) {
  const page = await open(width)
  for (const name of ['season', 'customer', 'once', 'shop']) {
    const option = page.locator(`button[aria-controls="${name}-note"]`)
    await option.click()
    assert.equal(await option.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('#invitation div:visible').getAttribute('id'), `${name}-note`)
  }
}

async function checkMenu(width) {
  const page = await open(width)
  const link = page.locator('nav a', { hasText: 'Celebrations' })
  for (const path of ['../', '../forms/', '../promos/', '../real-estate/', '../support/', './']) {
    await page.goto(new URL(path, url).href)
    if (width <= 960) await page.locator('.menu').click()
    await page.locator('nav summary', { hasText: 'Products' }).click()
    assert(await link.isVisible())
    assert.equal(await link.evaluate(link => link.previousElementSibling.textContent), 'Birthdays')
    if (path === './') assert.equal(await link.getAttribute('aria-current'), 'page')
    else {
      await link.click()
      await page.locator('#cards li').first().waitFor()
    }
  }
  await page.locator('nav a', { hasText: 'Birthdays' }).click()
  await page.locator('#maker').waitFor()
  await page.locator('footer a', { hasText: 'Celebrations' }).click()
  await page.locator('#cards li').first().waitFor()
}

try {
  await Promise.all([
    ...[1536, 1280, 1024, 961, 861, 768, 701, 430, 390, 320].map(checkLayout),
    checkYear(1440),
    checkYear(390),
    checkIdeas(1440),
    checkIdeas(390),
    checkMenu(1440),
    checkMenu(390),
  ])
  assert.deepEqual(errors, [])
  console.log('Celebrations page checks passed')
} finally {
  clearTimeout(watchdog)
  await browser.close()
}
