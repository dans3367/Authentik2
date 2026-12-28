import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/schools/'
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
    const [notice, zippy] = [box('.scene .notice'), box('.zippy')]
    const headline = document.querySelector('#headline')
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      headline: box('#headline').height <= 2 * parseFloat(getComputedStyle(headline).lineHeight) + 1,
      notice: notice.left >= 0 && notice.right <= zippy.left + zippy.width * .3,
      months: [...document.querySelectorAll('.months button')].every(button => button.scrollWidth <= button.clientWidth),
      targets: [...document.querySelectorAll('main button, main .choices span, main select')].every(target => target.getBoundingClientRect().height >= 44),
    }
  })
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/schools${path ? '-es' : ''}-${width}.png`, fullPage: true })
  assert.deepEqual(stats, { overflow: 0, headline: true, notice: true, months: true, targets: true }, `Layout at ${width} ${path || ''}`)
}

async function checkMonths(width) {
  const page = await open(width)
  for (const name of ['october', 'december', 'february', 'april', 'june', 'august']) {
    const option = page.locator(`button[aria-controls="${name}-letter"]`)
    await option.click()
    assert.equal(await page.locator('.months [aria-pressed=true]').count(), 1)
    assert.equal(await option.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('.inbox article:visible').getAttribute('id'), `${name}-letter`)
  }
}

async function checkNote() {
  const page = await open(1440)
  const disabled = (name, value) => page.locator(`[name=${name}] option[value="${value}"]`).evaluate(option => option.disabled)
  const note = page.locator('#note')
  const letter = page.locator('.draft .letter')
  assert.match(await note.innerText(), /Evening times fill up first.*come before school[^]*15 minutes[^]*by Friday/)
  assert(await disabled('open', '2'))
  await page.locator('[name=busy]').selectOption('1')
  await page.locator('[name=open]').selectOption('2')
  assert(await disabled('busy', '2'))
  assert(!await disabled('open', '0'))
  await page.locator('#slots .choices label', { hasText: '20 minutes' }).click()
  await page.locator('#slots .choices label', { hasText: 'Wednesday' }).click()
  assert.match(await note.innerText(), /Times right after school fill up first.*come in the evening[^]*20 minutes[^]*by Wednesday/)

  // The family's language changes the newsletter, not the page.
  await page.locator('#reads label', { hasText: 'Español' }).click()
  assert.equal(await letter.getAttribute('lang'), 'es')
  assert.match(await note.innerText(), /justo después de clases.*por la noche[^]*20 minutos[^]*miércoles/)
  assert.equal(await page.locator('#choose').innerText(), 'Elegir una hora')
  await page.locator('#copy').click()
  await page.locator('.copy [role=status]', { hasText: 'Text copied' }).waitFor()
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^El mejor momento para hablar con el maestro\n\nLos horarios/)

  const spanish = await open(1440, '../es/schools/')
  assert.match(await spanish.locator('#note').innerText(), /Los horarios de la noche son.*antes de clases/)
  await spanish.locator('#reads label', { hasText: 'English' }).click()
  assert.equal(await spanish.locator('.draft .letter').getAttribute('lang'), 'en')
  assert.match(await spanish.locator('#note').innerText(), /Evening times fill up first/)
}

async function checkNavigation(width) {
  const page = await open(width)
  const link = page.locator('nav a', { hasText: 'Schools' })
  for (const path of ['../', '../birthdays/', '../celebrations/', '../forms/', '../promos/', '../real-estate/', '../restaurants/', '../support/', './']) {
    await page.goto(new URL(path, url).href)
    if (width <= 960) await page.locator('.menu').click()
    await page.locator('nav summary', { hasText: 'Who it’s for' }).click()
    assert(await link.isVisible())
    if (path === './') {
      assert.equal(await link.getAttribute('aria-current'), 'page')
      assert.equal(await page.locator('nav [aria-current]').count(), 1)
    } else {
      await link.click()
      await page.locator('#note h3').waitFor()
    }
  }
  await page.goto(new URL('../', url).href)
  await page.locator('footer a', { hasText: 'Schools' }).click()
  await page.locator('#note h3').waitFor()
}

try {
  await Promise.all([
    ...[1536, 1280, 1024, 961, 901, 768, 701, 430, 390, 320].map(width => checkLayout(width)),
    ...[1280, 961, 768, 390, 320].map(width => checkLayout(width, '../es/schools/')),
    checkMonths(1440),
    checkMonths(390),
    checkNote(),
    checkNavigation(1440),
    checkNavigation(390),
  ])
  assert.deepEqual(errors, [])
  console.log('School page checks passed')
} finally {
  clearTimeout(watchdog)
  await browser.close()
}
