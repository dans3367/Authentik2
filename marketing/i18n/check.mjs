import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.PAGE_URL || 'http://localhost:5176/'
const browser = await chromium.launch()
const errors = []
const pages = ['', 'birthdays/', 'celebrations/', 'dentists/', 'forms/', 'newsletters/', 'promos/', 'real-estate/', 'restaurants/', 'salons/', 'schools/', 'support/', 'universities/']

try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(6000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.url())
  })
  const go = path => page.goto(new URL(path, base).href)
  const text = selector => page.locator(selector).innerText()

  for (const path of pages) {
    await go('es/' + path)
    assert.equal(await page.locator('html').getAttribute('lang'), 'es')
    assert.equal(await page.locator('.language').evaluate(a => a.href), new URL(path, base).href)
    assert.equal(await page.locator('footer h2').first().textContent(), 'Producto')
    assert.equal(await text('.account .signin'), 'Iniciar sesión')
    assert(await page.locator('footer a[href$="support/"]').evaluate(a => a.pathname.endsWith('/es/support/')))
    assert(await page.locator('.account .pill').evaluate(a => a.href.endsWith('/auth#register')))
    await page.evaluate(() => {
      for (const image of document.images) image.loading = 'eager'
      return document.fonts.ready
    })
    for (const width of [320, 390, 768, 961, 1101, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      const issues = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect()
        const issues = []
        if (document.documentElement.scrollWidth > innerWidth) issues.push('overflow')
        if (
          rect('nav').right > rect('.account').left ||
          rect('.bar .brand').right > rect('.account').left ||
          rect('.account').right > rect('.bar').right
        )
          issues.push('navigation')
        return issues
      })
      if (issues.length) errors.push({ path, width, issues })
      if (process.env.SCREENSHOTS && [320, 1440].includes(width)) {
        await page.screenshot({ path: process.env.SCREENSHOTS + '/' + (path.slice(0, -1) || 'home') + width + '.png' })
      }
    }
    // Resizing can swap a picture's source, which rejects a decode in progress. Only that gets another try.
    await page.evaluate(() => Promise.all([...document.images].map(async image => {
      for (;;) {
        const source = image.currentSrc
        try {
          return await image.decode()
        } catch (error) {
          if (image.currentSrc === source) throw new Error('Image did not load: ' + source, { cause: error })
        }
      }
    })))
    console.log('Checked /es/' + path)
  }

  await go('v1/forms?source=test#answers')
  await page.waitForURL(new URL('forms/?source=test#answers', base).href)
  await go('v3/')
  assert.equal(await page.locator('.language').count(), 0)
  await go('v2/?show=appointments#tour')
  await page.waitForURL(new URL('?show=appointments#tour', base).href)
  await page.locator('.language').click()
  assert.equal(page.url(), new URL('es/?show=appointments#tour', base).href)
  await page.locator('#preview[aria-labelledby=appointments]').waitFor()
  assert.equal(await text('[aria-selected=true]'), 'Citas')
  await page.locator('#newsletters').click()
  await page.locator('#compose').click()
  await page.locator('#editor input').fill('A < B')
  assert.equal(await text('#detail h4'), 'A < B')
  await page.locator('[data-cycle=year]').click()
  assert.match(await text('.plans article:first-child .billed'), /Pago anual/)
  assert.match(await text('#verdict'), /correos al mes/)

  await go('es/birthdays/')
  await page.locator('[name=customer]').fill('José')
  assert.equal(await text('#greeting'), '¡Feliz cumpleaños, José!')
  assert.match(await text('#when'), /^Se enviará el /)

  await go('es/celebrations/')
  await page.locator('#suggestions button').first().click()
  assert.equal(await text('#greeting'), '¡Feliz Día de la Madre, Mia!')
  assert.match(await text('#summary'), /6 tarjetas activas/)

  await go('es/forms/')
  await page.locator('#draft:not([aria-busy]) form').waitFor()
  await page.locator('#changes button').first().click()
  await page.locator('#draft input[type=tel]').waitFor()
  assert.match(await text('#draft'), /Teléfono/)
  await page.locator('#shops button').nth(1).click()
  assert.match(await text('#shop-form'), /Suscribirme gratis/)

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const toggle = page.locator('#shop-form .tf-motion-toggle')
  assert.equal(await toggle.getAttribute('aria-label'), 'Pausar animación')
  await toggle.click()
  assert.equal(await toggle.getAttribute('aria-label'), 'Reproducir animación')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await go('es/promos/')
  await page.locator('#shops button').nth(1).click()
  await page.locator('#result img[alt*="Gran oferta"]').waitFor()
  assert.match(await text('#brief'), /audífonos/)

  await go('es/real-estate/')
  assert.match(await text('#next'), /El primer correo/)
  assert.match(await text('#moves'), /clientes anteriores/)
  await go('es/support/')
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } }))
  await page.locator('#copy').click()
  assert.match(await text('.contact-support [role=status]'), /copiada/)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
