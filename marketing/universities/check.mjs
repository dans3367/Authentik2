import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/universities/'
const browser = await chromium.launch()
const errors = []

async function check(spanish) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(6000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.url())
  })
  const home = new URL(spanish ? '../es/' : '../', url)
  const target = new URL('universities/', home)
  const name = spanish ? 'Universidades' : 'Universities'
  for (const path of ['', 'birthdays/', 'celebrations/', 'dentists/', 'forms/', 'promos/', 'real-estate/', 'restaurants/', 'salons/', 'schools/', 'support/', 'universities/']) {
    await page.goto(new URL(path, home).href)
    for (const area of ['nav', 'footer']) {
      const link = page.locator(area + ' a', { hasText: name })
      assert.equal(await link.evaluate(a => a.href), target.href)
    }
  }
  assert.equal(await page.locator('nav [aria-current]').textContent(), name)
  await page.evaluate(() => {
    for (const img of document.images) img.loading = 'eager'
    return Promise.all([document.fonts.ready, ...Array.from(document.images, img => img.decode())])
  })
  for (const width of [1440, 1024, 961, 901, 768, 430, 390, 375, 320]) {
    await page.setViewportSize({ width, height: 900 })
    const layout = await page.evaluate(() => {
      const lines = selector => {
        const node = document.querySelector(selector)
        return Math.round(node.offsetHeight / parseFloat(getComputedStyle(node).lineHeight))
      }
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        headline: lines('h1'),
        reunion: lines('.invitation strong'),
        buttons: [...document.querySelectorAll('.audiences button')].every(b => b.clientHeight >= 44 && b.scrollWidth <= b.clientWidth),
      }
    })
    assert.deepEqual(layout, { overflow: 0, headline: 2, reunion: 1, buttons: true }, name + ' at ' + width)
    if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/${name}-${width}.png`, fullPage: true })
  }

  await page.locator('.menu').click()
  await page.locator('nav .group:has([aria-current]) summary').click()
  await page.locator('nav [aria-current]').click()
  await page.locator('.play').click()
  await page.waitForURL(target.href + '#samples')
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async text => { window.copied = text } },
  }))
  for (const id of ['club-letter', 'alumni-letter', 'tour-letter']) {
    await page.locator(`button[aria-controls="${id}"]`).click()
    assert.equal(await page.locator('.audiences [aria-pressed=true]').getAttribute('aria-controls'), id)
    const sample = page.locator('.letter article:visible')
    assert.equal(await sample.getAttribute('id'), id)
    await page.locator('#copy').click()
    assert.equal(await page.locator('.copy [role=status]').innerText(), spanish ? 'Texto copiado' : 'Text copied')
    assert.equal(await page.evaluate(() => window.copied), (await sample.locator('h3, h3 ~ p').allTextContents()).join('\n\n'))
  }
  await page.locator('.language').click()
  await page.waitForURL(new URL((spanish ? './' : '../es/universities/') + '#samples', url).href)
  await page.close()
}

try {
  await Promise.all([check(false), check(true)])
  assert.deepEqual(errors, [])
  console.log('University page checks passed')
} finally {
  await browser.close()
}
