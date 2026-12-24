import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/v2/forms/'
const errors = []
const watchdog = setTimeout(() => {
  console.error('Checks did not finish within 60 seconds')
  process.exit(1)
}, 60_000)
const browser = await chromium.launch()

async function open(width, height = 900) {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width, height } })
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
}

async function checkEditor(width) {
  const page = await open(width)
  const labels = () => page.locator('#canvas .item .tf-label').allInnerTexts().then(all => all.map(text => text.replace(' *', '')))
  const start = ['Name', 'Email', 'When do you need it?', 'Flavor']
  assert.deepEqual(await labels(), start)

  // Every kind of field can be added.
  const kinds = await page.locator('#palette button').all()
  assert.equal(kinds.length, 13)
  for (const kind of kinds) await kind.click()
  assert.equal(await page.locator('#canvas .item').count(), 17)
  await page.locator('#done').click()
  await page.locator('#start-over').click()
  assert.deepEqual(await labels(), start)

  // Drag the last field to the top.
  const workspace = page.locator('.workspace')
  await workspace.evaluate(node => { node.scrollIntoView({ block: 'center' }); node.scrollTop = 200 })
  const from = await page.locator('.grip').nth(3).boundingBox()
  const to = await page.locator('.item').nth(0).boundingBox()
  await page.mouse.move(from.x + 15, from.y + 15)
  await page.mouse.down()
  await page.mouse.move(from.x + 10, to.y + 4, { steps: 12 })
  await page.mouse.up()
  assert.deepEqual(await labels(), ['Flavor', 'Name', 'Email', 'When do you need it?'])

  await page.getByRole('button', { name: 'Edit Flavor' }).click()
  await page.locator('#move-down').click()
  assert.deepEqual((await labels()).slice(0, 2), ['Name', 'Flavor'])
  await page.locator('[name=label]').fill('Cake <b>flavor</b>')
  await page.locator('[name=options]').fill('Plum\nPear\nPlum\n')
  await page.locator('[name=required]').check()
  assert.equal((await labels())[1], 'Cake <b>flavor</b>')
  assert.deepEqual(await page.locator('#fitting select option').allInnerTexts(), ['Choose one', 'Plum', 'Pear'])
  await page.locator('#done').click()

  await page.locator('[name=compact]').check()
  assert.equal(await page.locator('#canvas .half').count(), 2)

  await page.getByRole('button', { name: 'Edit Email' }).click()
  await page.locator('#remove').click()
  assert.match(await page.locator('#email-hint').innerText(), /needs an email field/)
  await page.getByRole('button', { name: 'Email', exact: true }).click()
  assert.equal(await page.locator('#email-hint').innerText(), '')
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
  await page.locator('#handoff').click()
  assert.equal(await page.locator('#canvas .tf-title').innerText(), 'Friday, sorted')
  assert.equal(await page.locator('#fitting .tf-title').innerText(), 'Friday, sorted')
}

async function checkStyles(width) {
  const page = await open(width)
  const tiles = page.locator('.tile')
  assert.equal(await tiles.count(), 12)
  const total = Number(await page.locator('#filters small').first().innerText())
  const counts = (await page.locator('#filters small').allInnerTexts()).slice(1).map(Number)
  assert.equal(counts.reduce((sum, count) => sum + count), total, 'Every style belongs to one filter')
  await page.locator('#more').click()
  assert.equal(await tiles.count(), total)
  await page.locator('#filters button', { hasText: 'Dark' }).click()
  await page.locator('#rack').getByRole('button', { name: 'Neon' }).click()
  assert(await page.locator('#fitting .tf-sheet.tf-neon').isVisible())
  assert.match(await page.locator('#style-name').innerText(), /^Neon/)

  const form = page.locator('#fitting form')
  await form.getByLabel('First name').fill('Nora')
  await form.getByLabel('Last name').fill('Test')
  await form.getByLabel('Email').fill('nora@example.com')
  await form.getByLabel('When do you need it?').fill('2027-03-04')
  await form.getByLabel('Flavor').selectOption('Lemon')
  await form.getByRole('button', { name: 'Submit' }).click()
  await page.getByRole('link', { name: 'Read the response' }).click()
  assert.equal(new URL(page.url()).hash, '#answers')
  assert.match(await page.locator('#responses button').first().innerText(), /Nora Test/)
  assert.match(await page.locator('#response').innerText(), /nora@example\.com[^]*Lemon/)
}

async function checkMenu(width) {
  const page = await open(width)
  const small = width <= 960
  if (small) await page.getByRole('button', { name: 'Menu', exact: true }).click()
  assert.equal(await page.locator('nav [aria-current]').innerText(), 'Forms')
  await page.locator('nav a', { hasText: 'Birthdays' }).click()
  await page.locator('#birthdays[aria-selected=true]').waitFor()
  if (small) await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.locator('nav a', { hasText: 'Forms' }).click()
  await page.locator('#shop-form form').waitFor()
}

try {
  await Promise.all([
    ...[1536, 1280, 1024, 961, 768, 390, 320].map(checkLayout),
    checkShops(),
    checkEditor(1440),
    checkEditor(390),
    checkRequests(),
    checkStyles(1440),
    checkStyles(390),
    checkMenu(1440),
    checkMenu(390),
  ])
  assert.deepEqual(errors, [])
  console.log('Forms page checks passed')
} finally {
  clearTimeout(watchdog)
  await browser.close()
}
