import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (!r.ok() && r.status() >= 400) errors.push(r.url()) })
  page.setDefaultTimeout(4000)
  await page.goto(process.env.PAGE_URL || 'http://localhost:5176/v4/')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1536, 1280, 1024, 768, 760, 430, 390, 360, 320]) {
    await page.setViewportSize({ width, height: width >= 760 ? 1024 : 844 })
    await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())))
    const stats = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect()
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        lines: Math.round(box('h1').height / parseFloat(getComputedStyle(document.querySelector('h1')).lineHeight)),
        tour: Math.round(box('#tour').top),
        actions: Math.round(box('.actions').right - box('.play').right),
      }
    })
    console.log(width, stats)
    if (process.env.SCREENSHOTS) await page.screenshot({ path: process.env.SCREENSHOTS + '/' + width + '.png', fullPage: true })
    assert.equal(stats.overflow, 0)
    assert.equal(stats.lines, 3)
  }
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(process.env.PAGE_URL || 'http://localhost:5176/v4/')
    if (width < 860) await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.locator('nav summary').first().click()
    await page.locator('nav [data-tab=birthdays]').click()
    assert.equal(await page.locator('[aria-selected=true]').innerText(), 'Birthdays')
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.locator('[aria-selected=true]').innerText(), 'Appointments')
    for (const tab of ['contacts', 'birthdays', 'appointments', 'newsletters']) {
      await page.locator('#' + tab).click()
      assert.equal(await page.locator('#preview').getAttribute('aria-labelledby'), tab)
      await page.locator('.example').first().click()
      assert(await page.locator('dialog').isVisible())
      await page.keyboard.press('Escape')
    }
    await page.locator('#compose').click()
    await page.locator('input').fill('Test subject')
    await page.locator('textarea').fill('Sample text')
    await page.locator('#editor button').click()
    assert.equal(await page.locator('#dialog-title').innerText(), 'Test subject')
    await page.locator('#edit').click()
    assert.equal(await page.locator('textarea').inputValue(), 'Sample text')
    await page.locator('.close').click()
    if (width < 860) await page.locator('.menu').click()
    await page.locator('nav summary').last().click()
    await page.locator('nav a[href="#return-visits"]').click()
    assert.equal(new URL(page.url()).hash, '#return-visits')
    for (const name of ['birthday', 'booking', 'favorite']) {
      const option = page.locator(`button[aria-controls="${name}-note"]`)
      await option.click()
      assert.equal(await option.getAttribute('aria-pressed'), 'true')
      assert.equal(await page.locator('#invitation div:visible').getAttribute('id'), name + '-note')
    }
    await page.locator('#faq summary').first().click()
    assert(await page.locator('#faq p').first().isVisible())
    await page.locator('.play').click()
    assert.equal(new URL(page.url()).hash, '#tour')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
