import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/v2/support/'
const browser = await chromium.launch()
const errors = []

async function checkPage(path, width) {
  const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 900 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(6000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => { if (response.status() >= 400) errors.push(response.url()) })
  await page.goto(new URL(path, url).href)
  if (width <= 960) await page.locator('.menu').click()
  await page.getByRole('link', { name: 'Support', exact: true }).click()
  await page.waitForURL(url)
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.locator('nav [aria-current]').textContent(), 'Support')
  const email = page.locator('a[href^="mailto:"]')
  assert.equal(await email.getAttribute('href'), 'mailto:' + await email.innerText())
  assert(await email.evaluate(link => link.scrollWidth <= link.clientWidth))

  // Exercise both clipboard paths without touching the developer's clipboard.
  await page.evaluate(() => {
    const clipboard = { writeText(text) { this.copied = text } }
    Object.defineProperty(navigator, 'clipboard', { value: clipboard })
  })
  const copy = page.getByRole('button', { name: 'Copy email address' })
  await copy.click()
  assert.equal(await page.evaluate(() => navigator.clipboard.copied), await email.innerText())
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject() })
  await copy.click()
  assert.equal(await page.evaluate(() => getSelection().toString()), await email.innerText())

  for (const question of await page.locator('#faq summary').all()) await question.click()
  assert(await page.locator('#faq details').evaluateAll(items => items.length > 0 && items.every(item => item.open)))
  assert(await page.locator('#faq a').evaluateAll(links => links.every(link => !link.href.includes('%7B'))))
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Overflow at ${width}px`)
  await page.close()
}

try {
  await Promise.all([
    checkPage('../', 1440),
    checkPage('../forms/', 320),
    checkPage('../promos/', 961),
    checkPage('../real-estate/', 768),
  ])
  assert.deepEqual(errors, [])
  console.log('Support page checks passed')
} finally {
  await browser.close()
}
