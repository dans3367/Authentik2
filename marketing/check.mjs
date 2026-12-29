import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/'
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
        // The logo is level with the last link, or with the arrow on phones.
        footerAligned: innerWidth > 700
          ? Math.abs(box('footer .brand').bottom - box('.footer-account + div').bottom) < 1
          : box('footer .brand').top === box('footer .back-top').top,
        footerTargets: [...document.querySelectorAll('footer a')].every(link => {
          const { width, height } = link.getBoundingClientRect()
          return width >= 44 && height >= 44
        }),
        lines: Math.round(box('h1').height / parseFloat(getComputedStyle(document.querySelector('h1')).lineHeight)),
        tour: Math.round(box('#tour').top),
      }
    })
    console.log(width, stats)
    if (process.env.SCREENSHOTS) await page.screenshot({ path: process.env.SCREENSHOTS + '/' + width + '.png', fullPage: true })
    assert.equal(stats.overflow, 0)
    assert(stats.footerAligned && stats.footerTargets, `Footer layout at ${width}px`)
    assert.equal(stats.lines, width > 700 ? 2 : 3)
  }
}

async function checkInteractions(width) {
  const page = await open()
  await page.setViewportSize({ width, height: 900 })
  const small = width <= 960
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  const products = page.locator('nav summary', { hasText: 'Products' })
  const appointments = page.locator('nav [data-tab=appointments]')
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
  assert(await appointments.isHidden())
  await products.click()
  assert(await appointments.isVisible())
  await page.locator('nav summary', { hasText: 'Who it’s for' }).click()
  assert(await appointments.isHidden())
  await products.click()
  await page.keyboard.press('Escape')
  assert(await appointments.isHidden())
  assert(await products.evaluate(summary => summary === document.activeElement))
  await products.click()
  await appointments.click()
  assert(await appointments.isHidden())
  assert.equal(await page.locator('nav').isVisible(), !small)
  assert.equal(await page.locator('[aria-selected=true]').innerText(), 'Appointments')
  await current('Appointments')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('[aria-selected=true]').innerText(), 'Newsletters')
  // Newsletters has its own page, so no link in the menu stands for this tab.
  assert.equal(await page.locator('nav [aria-current]').count(), 0)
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
  assert.equal(new URL(page.url()).hash, '#products')
  assert.deepEqual(await page.locator('.product h3').allInnerTexts(), ['Newsletters', 'Birthdays', 'Appointments', 'Forms', 'Promos', 'Celebrations'])
  await page.locator('.for-appointments').click()
  assert.equal(new URL(page.url()).hash, '#tour')
  assert.equal(await page.locator('[aria-selected=true]').innerText(), 'Appointments')
  const pages = await page.locator('a.product[href^="./"], .places a').evaluateAll(links => links.map(link => link.href))
  assert.equal(pages.length, 11)
  for (const link of pages) assert.equal((await page.request.get(link)).status(), 200, link)
  await page.getByRole('link', { name: 'Back to top' }).click()
  await page.waitForFunction(() => scrollY === 0)
}

// The logo's letters leave when the page scrolls and return at the top. The symbol stays put.
async function checkLogo(path, width, reducedMotion = 'no-preference') {
  const page = await browser.newPage({ reducedMotion, viewport: { width, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(new URL(path, url).href)
  const logo = () => page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect()
    const symbol = box('.bar .brand circle')
    return {
      letters: [...document.querySelectorAll('.bar .letters path')].filter(letter =>
        getComputedStyle(letter).opacity > 0 && letter.getBoundingClientRect().top < box('.bar .brand svg').top + box('.bar .brand svg').height * .7).length,
      link: Math.round(box('.bar .brand').width / box('.bar .brand').height * 10) / 10,
      symbol: [symbol.left, symbol.top, symbol.width].map(Math.round),
    }
  })
  const scroll = async top => {
    await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), top)
    await page.waitForTimeout(800)
    return logo()
  }
  const rest = await scroll(0)
  assert.deepEqual([rest.letters, rest.link], [4, 3.1], path)
  assert.deepEqual(await scroll(600), { letters: 0, link: 1, symbol: rest.symbol })
  assert.deepEqual(await scroll(300), { letters: 0, link: 1, symbol: rest.symbol }, 'Scrolling up is not enough')
  assert.deepEqual(await scroll(0), rest)
  assert.equal(await page.locator('.bar').getByRole('link', { name: 'ZIPP' }).count(), 1)
}

// The halftone wordmark: lilac at rest, yellow where the pointer pushes, and back again.
async function checkWordmark(reducedMotion) {
  const page = await browser.newPage({ reducedMotion, viewport: { width: 1280, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url)
  await page.locator('.wordmark.printed').waitFor()
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  const colors = () => page.locator('.wordmark canvas').evaluate(canvas => {
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
    let lilac = 0, warm = 0
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 250) data[i + 2] > 240 ? lilac++ : warm++
    return { lilac, warm }
  })
  const rest = await colors()
  assert(rest.lilac > 10_000 && rest.warm === 0, 'Wordmark at rest')
  const box = await page.locator('.wordmark').boundingBox()
  await page.mouse.move(box.x + box.width * .4, box.y + box.height * .5, { steps: 4 })
  await page.waitForTimeout(600)
  if (reducedMotion === 'reduce') return assert.deepEqual(await colors(), rest)
  assert((await colors()).warm > 500, 'Dots warm near the pointer')
  // The dots follow the pointer anywhere in the footer, so leave it altogether.
  const footer = await page.locator('footer').boundingBox()
  assert(footer.y > 20, 'Room above the footer')
  await page.mouse.move(box.x + 10, footer.y - 20)
  await page.waitForTimeout(2500)
  assert.deepEqual(await colors(), rest, 'Dots return home')
}

try {
  await Promise.all([
    checkWordmark('no-preference'),
    checkWordmark('reduce'),
    checkLogo('./', 390),
    checkLogo('./', 1280, 'reduce'),
    ...['./', 'birthdays/', 'celebrations/', 'dentists/', 'forms/', 'newsletters/', 'promos/', 'real-estate/', 'restaurants/', 'salons/', 'schools/', 'support/', 'universities/'].map(path => checkLogo(path, 1280)),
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
