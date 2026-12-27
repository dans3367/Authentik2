import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/v2/'
const errors = []
const watchdog = setTimeout(() => {
  console.error('Checks did not finish within 60 seconds')
  process.exit(1)
}, 60_000)
const browser = await chromium.launch()

async function open() {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (!r.ok() && r.status() >= 400) errors.push(r.url()) })
  page.setDefaultTimeout(4000)
  await page.goto(url)
  return page
}

async function checkLayout(widths) {
  const page = await open()
  // Lazy images below the fold never decode until they load.
  await page.evaluate(() => {
    for (const img of document.images) img.loading = 'eager'
    return document.fonts.ready
  })
  for (const width of widths) {
    await page.setViewportSize({ width, height: width >= 760 ? 1024 : 844 })
    await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())))
    const stats = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect()
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        lines: Math.round(box('h1').height / parseFloat(getComputedStyle(document.querySelector('h1')).lineHeight)),
        tour: Math.round(box('#tour').top),
      }
    })
    console.log(width, stats)
    if (process.env.SCREENSHOTS) await page.screenshot({ path: process.env.SCREENSHOTS + '/' + width + '.png', fullPage: true })
    assert.equal(stats.overflow, 0)
    assert.equal(stats.lines, width > 700 ? 2 : 3)
  }
}

async function checkInteractions(width) {
  const page = await open()
  await page.setViewportSize({ width, height: 900 })
  const small = width <= 960
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  const products = page.locator('nav summary', { hasText: 'Products' })
  const birthdays = page.locator('nav [data-tab=birthdays]')
  const current = name => page.locator('nav [aria-current]', { hasText: name }).waitFor({ state: 'attached' })
  assert.equal(await page.locator('nav [aria-current]').count(), 0)
  assert.equal(await menu.isVisible(), small)
  if (small) {
    await menu.click()
    assert(await page.locator('nav').isVisible())
    await page.keyboard.press('Escape')
    assert(await page.locator('nav').isHidden())
    await menu.click()
  }
  assert(await birthdays.isHidden())
  await products.click()
  assert(await birthdays.isVisible())
  await page.locator('nav summary', { hasText: 'Industries' }).click()
  assert(await birthdays.isHidden())
  await products.click()
  await page.keyboard.press('Escape')
  assert(await birthdays.isHidden())
  assert(await products.evaluate(summary => summary === document.activeElement))
  await products.click()
  await birthdays.click()
  assert(await birthdays.isHidden())
  assert.equal(await page.locator('nav').isVisible(), !small)
  assert.equal(await page.locator('[aria-selected=true]').innerText(), 'Birthdays')
  await current('Birthdays')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('[aria-selected=true]').innerText(), 'Appointments')
  await current('Appointments')
  for (const tab of ['contacts', 'birthdays', 'appointments', 'newsletters']) {
    await page.locator('#' + tab).click()
    assert.equal(await page.locator('#preview').getAttribute('aria-labelledby'), tab)
    const row = page.locator('.example').nth(1)
    await row.click()
    assert.equal(await row.getAttribute('aria-pressed'), 'true')
    assert(await page.locator('#detail h4').isVisible())
  }
  await page.locator('#compose').click()
  await page.locator('#editor input').fill('Test <b>subject</b>')
  await page.locator('textarea').fill('Sample text')
  assert.equal(await page.locator('#detail h4').innerText(), 'Test <b>subject</b>')
  assert.equal(await page.locator('#detail .body').innerText(), 'Sample text')
  await page.locator('#editor .pill').click()
  assert(await page.locator('#editor').isHidden())
  assert.match(await page.locator('.example').first().innerText(), /Test <b>subject<\/b>[^]*Draft/)
  await page.locator('#compose').click()
  await page.locator('#cancel').click()
  assert(await page.locator('#editor').isHidden())
  if (small) await menu.click()
  await page.locator('nav a[href="#pricing"]').click()
  assert.equal(new URL(page.url()).hash, '#pricing')
  await current('Pricing')
  assert.equal(await page.locator('nav [aria-current]').count(), 1)
  for (const name of ['birthday', 'booking', 'favorite']) {
    const option = page.locator(`button[aria-controls="${name}-note"]`)
    await option.click()
    assert.equal(await option.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('#invitation div:visible').getAttribute('id'), name + '-note')
  }
  for (const [customers, sends, plan] of [[1000, 0, 'Light'], [100, 1, 'Basic'], [110, 1, 'Plus'], [250, 2, 'Plus'], [250, 4, 'Pro'], [1000, 4, null]]) {
    await page.locator('#customers').fill(String(customers))
    await page.locator(`.choices label:has([value="${sends}"])`).click()
    assert.deepEqual(await page.locator('[data-fits]').evaluateAll(fits => fits.map(fit => fit.dataset.plan)), plan ? [plan] : [])
    assert.match(await page.locator('#verdict').innerText(), new RegExp(plan ? `${plan} covers it` : 'more than Pro'))
  }
  await page.locator('[data-cycle=year]').click()
  assert.deepEqual(await page.locator('.price strong').allInnerTexts(), ['$8', '$16', '$39.20', '$63.20'])
  assert.match(await page.locator('.billed').nth(2).innerText(), /\$470\.40 a year/)
  await page.locator('#faq summary').first().click()
  assert(await page.locator('#faq p').first().isVisible())
  await page.locator('.play').click()
  assert.equal(new URL(page.url()).hash, '#tour')
}

try {
  await Promise.all([
    checkLayout([1536, 430, 360]),
    checkLayout([1280, 1024, 390]),
    checkLayout([768, 760, 320]),
    checkInteractions(390),
    checkInteractions(1440),
  ])
  assert.deepEqual(errors, [])
} finally {
  clearTimeout(watchdog)
  await browser.close()
}
