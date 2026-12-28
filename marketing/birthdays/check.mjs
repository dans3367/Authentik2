import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/birthdays/'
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
  await page.locator('#greeting:not(:empty)').waitFor()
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
    const [photo, notice] = ['.photo', '.booked'].map(box)
    // The hand and phone end 68% of the way across the wide photo.
    const scale = Math.max(photo.width / 2048, photo.height / 1152)
    const phone = photo.left + photo.width / 2 + (.68 - .5) * 2048 * scale
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      zippy: ['h1', '.pitch > p', '.actions', '.terms'].every(clear),
      headline: Math.round(box('h1').height / parseFloat(getComputedStyle(document.querySelector('h1')).lineHeight)) === 2,
      phone: !notice.width || phone < notice.left,
    }
  })
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/birthdays-${width}.png`, fullPage: true })
  assert.deepEqual(stats, { overflow: 0, zippy: true, headline: true, phone: true }, `Layout at ${width}`)
}

async function checkMaker(width) {
  const page = await open(width)
  const greeting = page.locator('#greeting')
  const when = page.locator('#when')
  const [name, birthday] = [page.locator('[name=customer]'), page.locator('[name=birthday]')]

  assert.equal(await greeting.innerText(), 'Happy Birthday, Mia!')
  assert.equal(await when.innerText(), 'Sends Tuesday, March 9, 2027')
  await name.fill('<b>Leo</b>')
  assert.equal(await greeting.innerText(), 'Happy Birthday, <b>Leo</b>!')
  await name.fill('  ')
  assert.equal(await greeting.innerText(), 'Happy Birthday!')

  // Today still counts, and yesterday waits for next year.
  for (const [date, sends] of [['1990-03-01', 'Monday, March 1, 2027'], ['1990-02-28', 'Monday, February 28, 2028']]) {
    await birthday.fill(date)
    assert.equal(await when.innerText(), `Sends ${sends}`)
  }
  await birthday.fill('')
  assert.match(await when.innerText(), /Add a birthday/)

  await page.locator('[name=message]').fill('See you soon')
  assert.equal(await page.locator('#message').innerText(), 'See you soon')
  const covers = new Set()
  for (const design of ['Confetti', 'Balloons', 'Classic']) {
    await page.locator('.designs label', { hasText: design }).click()
    covers.add(await page.locator('#cover').getAttribute('src'))
  }
  assert.equal(covers.size, 3)
  await page.locator('.switch').click()
  assert(await page.locator('#offer').isHidden())
  await name.press('Enter')
  assert.equal(page.url(), url)
}

async function checkIdeas(width) {
  const page = await open(width)
  for (const name of ['discount', 'extra', 'wish', 'free']) {
    const option = page.locator(`button[aria-controls="${name}-note"]`)
    await option.click()
    assert.equal(await option.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('#invitation div:visible').getAttribute('id'), `${name}-note`)
  }
}

async function checkMenu(width) {
  const page = await open(width)
  const link = page.locator('nav a', { hasText: 'Birthdays' })
  for (const path of ['../', '../celebrations/', '../forms/', '../promos/', '../real-estate/', '../support/', './']) {
    await page.goto(new URL(path, url).href)
    if (width <= 960) await page.locator('.menu').click()
    await page.locator('nav summary', { hasText: 'Products' }).click()
    assert(await link.isVisible())
    if (path === './') assert.equal(await link.getAttribute('aria-current'), 'page')
    else {
      await link.click()
      await page.waitForURL(url)
    }
  }
  await page.goto(new URL('../', url).href)
  await page.locator('footer a', { hasText: 'Birthdays' }).click()
  await page.waitForURL(url)
}

try {
  await Promise.all([
    ...[1536, 1280, 1101, 1024, 961, 861, 768, 701, 430, 390, 320].map(checkLayout),
    checkMaker(1440),
    checkMaker(390),
    checkIdeas(1440),
    checkIdeas(390),
    checkMenu(1440),
    checkMenu(390),
  ])
  assert.deepEqual(errors, [])
  console.log('Birthdays page checks passed')
} finally {
  clearTimeout(watchdog)
  await browser.close()
}
