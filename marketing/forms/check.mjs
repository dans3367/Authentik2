import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/forms/'
const errors = []
const watchdog = setTimeout(() => {
  console.error('Checks did not finish within 60 seconds')
  process.exit(1)
}, 60_000)
const browser = await chromium.launch()

async function open(width, height = 900, reducedMotion = 'reduce') {
  const page = await browser.newPage({ reducedMotion, viewport: { width, height } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  page.setDefaultTimeout(6000)
  await page.goto(url)
  await page.locator('#draft:not([aria-busy]) form').waitFor()
  return page
}

async function checkLayout(width) {
  const page = await open(width)
  const stats = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect()
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      bar: box('.signin').height < 60 && (!box('.bar nav').width || box('.bar nav').right <= box('.account').left),
      draftFirst: innerWidth > 960 || box('#draft').bottom <= box('#revise').top,
    }
  })
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/forms-${width}.png`, fullPage: true })
  assert.deepEqual(stats, { overflow: 0, bar: true, draftFirst: true }, `Layout at ${width}`)
}

async function checkShops() {
  const page = await open(1440)
  const titles = new Set()
  for (const shop of await page.locator('#shops button').all()) {
    await shop.click()
    assert.equal(await shop.getAttribute('aria-pressed'), 'true')
    titles.add(await page.locator('#shop-form .tf-title').innerText())
  }
  assert.equal(titles.size, await page.locator('#shops button').count())
  assert(titles.has('Sunrise Flights'))
  assert(titles.has('Pajama Storytime'))
  assert(titles.has('The Northern Line'))
  assert(titles.has('Little Explorers'))
  assert(titles.has('Find Your Shade'))
  assert(titles.has('Request a Visit'))
  assert(titles.has('Pick your dozen'))
  assert(titles.has('Candy club'))
  assert(titles.has('Design your box'))
  assert(titles.has('Plan your cake'))
}

async function checkClips(width) {
  const page = await open(width)
  for (const section of ['build', 'styles']) {
    const clip = page.locator(`#${section} .ad`)
    await clip.scrollIntoViewIfNeeded()
    // These checks prefer less motion, so the video waits for the visitor.
    assert(await clip.locator('video').evaluate(video => video.paused))
    assert(await clip.getByRole('button', { name: 'Play video' }).isVisible())
    const files = await clip.locator('video').evaluate(video => [video.poster, ...[...video.children].map(source => source.src)])
    assert.equal(files.length, 3)
    assert(files.every(file => file.includes(`form-${section}`)))
    assert.equal(files[0].includes('tall'), width <= 700)
    for (const file of files) {
      const response = await page.request.get(file)
      assert.match(response.headers()['content-type'], /^(image\/webp|video\/mp4)/, file)
    }
  }
}

// The build section stays in place while the styles section rises over it.
async function checkScroll(width) {
  const page = await open(width, 900, 'no-preference')
  const at = share => page.evaluate(async share => {
    const top = selector => document.querySelector(selector).getBoundingClientRect().top
    scrollTo({ top: scrollY + top('#styles') - innerHeight * share, behavior: 'instant' })
    await new Promise(resolve => setTimeout(resolve, 200))
    const build = document.querySelector('#build')
    return { offset: build.offsetTop - scrollY, styles: Math.round(top('#styles') / innerHeight * 100), overflow: document.documentElement.scrollWidth - innerWidth }
  }, share)
  const [early, late] = [await at(.8), await at(.2)]
  assert.equal(early.offset, late.offset)
  assert.deepEqual([early.styles, late.styles, late.overflow], [80, 20, 0])

  const still = await open(width)
  assert(await still.evaluate(() => {
    const bottom = document.querySelector('#build').getBoundingClientRect().bottom
    return document.querySelector('#styles').getBoundingClientRect().top >= bottom
  }), 'Sections stay apart for people who prefer less motion')
}

async function checkRequests() {
  const page = await open(1440)
  const draft = page.locator('#draft:not([aria-busy])')
  for (const sample of await page.locator('#samples button').all()) {
    await sample.click()
    await draft.locator('form').waitFor()
    assert(await page.locator('#undo-change').isDisabled())
    const changes = page.locator('#changes button')
    for (let index = 0; index < await changes.count(); index++) {
      const before = await draft.innerText()
      await changes.nth(index).click()
      await draft.locator('form').waitFor()
      assert.notEqual(await draft.innerText(), before)
      assert(await changes.nth(index).isDisabled())
      if (index === 0) {
        await page.locator('#undo-change').click()
        assert.equal(await draft.innerText(), before)
        await changes.nth(0).click()
        await draft.locator('form').waitFor()
      }
    }
  }
}

async function checkWebsite(width) {
  const page = await open(width)
  const picture = page.getByRole('img', { name: /bakery’s website/ })
  await picture.scrollIntoViewIfNeeded()
  const stats = await picture.evaluate(site => {
    const box = node => node.getBoundingClientRect()
    const code = box(document.querySelector('.snippet'))
    const button = box(site.querySelector('.tf-button'))
    return {
      controls: site.querySelectorAll('a, button, input, select, textarea').length,
      covered: code.right > button.left && code.top < button.bottom,
      styled: getComputedStyle(site.querySelector('.tf-button')).backgroundColor !== 'rgba(0, 0, 0, 0)',
    }
  })
  assert.deepEqual(stats, { controls: 0, covered: false, styled: true }, `Website example at ${width}`)
  await page.waitForFunction(() => document.querySelector('.site img').naturalWidth)
}

async function checkResponses() {
  const page = await open(1440)
  await page.locator('#responses button', { hasText: 'Leo Chen' }).click()
  assert.match(await page.locator('#response').innerText(), /5 \/ 5[^]*leo@example\.com/)
  const form = page.locator('#shop-form form')
  await form.getByLabel('First name').fill('Nora')
  await form.getByLabel('Last name').fill('Test')
  await form.getByLabel('Email').fill('nora@example.com')
  await form.getByRole('button', { name: 'Submit' }).click()
  await page.getByRole('button', { name: 'Fill it in again' }).click()
  assert(await form.isVisible())
}

async function checkMenu(width) {
  const page = await open(width)
  const small = width <= 960
  const openProducts = async () => {
    if (small) await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.locator('nav summary', { hasText: 'Products' }).click()
  }
  await openProducts()
  assert.equal(await page.locator('nav [aria-current]').innerText(), 'Forms')
  await page.locator('nav a', { hasText: 'Birthdays' }).click()
  await page.locator('#maker').waitFor()
  await openProducts()
  await page.locator('nav a', { hasText: 'Appointments' }).click()
  await page.locator('#appointments[aria-selected=true]').waitFor()
  await openProducts()
  await page.locator('nav a', { hasText: 'Forms' }).click()
  await page.locator('#shop-form form').waitFor()
}

async function checkSmallMenu() {
  const page = await open(320, 568)
  const menu = page.locator('.menu')
  const products = page.locator('nav summary', { hasText: 'Products' })
  await menu.click()
  await products.click()
  assert(await page.locator('.nav-signin').isVisible())
  assert(await page.locator('nav').evaluate(nav =>
    nav.scrollWidth <= nav.clientWidth && nav.scrollHeight <= nav.clientHeight &&
    nav.getBoundingClientRect().bottom <= innerHeight
  ), 'Expanded navigation should fit on a small phone')

  await page.setViewportSize({ width: 1024, height: 768 })
  await page.locator('.menu[aria-expanded=false]').waitFor({ state: 'attached' })
  assert(await page.locator('nav [aria-current]').isHidden())
  assert(await products.isVisible())
  assert(await page.locator('.signin').isVisible())
  assert(await page.locator('.nav-signin').isHidden())
}

try {
  await Promise.all([
    ...[1536, 1280, 1024, 961, 768, 390, 320].map(checkLayout),
    checkShops(),
    checkClips(1440),
    checkClips(390),
    checkScroll(1440),
    checkScroll(390),
    checkRequests(),
    ...[1440, 961, 768, 390, 320].map(checkWebsite),
    checkResponses(),
    checkMenu(1440),
    checkMenu(390),
    checkSmallMenu(),
  ])
  assert.deepEqual(errors, [])
  console.log('Forms page checks passed')
} finally {
  clearTimeout(watchdog)
  await browser.close()
}
