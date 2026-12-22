const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]
const icon = id => `<svg class="i" aria-hidden="true"><use href="#${id}"/></svg>`
const press = (buttons, active) => buttons.forEach(b => b.setAttribute('aria-pressed', String(b === active)))

/* Navigation */
const bar = $('.bar')
const menu = $('.menu')
const setMenu = open => {
  bar.classList.toggle('is-open', open)
  menu.setAttribute('aria-expanded', String(open))
}
menu.addEventListener('click', () => setMenu(!bar.classList.contains('is-open')))
$('#nav').addEventListener('click', e => e.target.closest('a') && setMenu(false))
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && bar.classList.contains('is-open')) { setMenu(false); menu.focus() }
})
document.addEventListener('click', e => { if (!bar.contains(e.target)) setMenu(false) })

const links = new Map($$('#nav a[href^="#"]').map(a => [a.hash.slice(1), a]))
const seen = new Map()
const spy = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) seen.set(target.id, isIntersecting)
  // Birthdays and appointments share a row on wide screens, so the first visible one wins.
  const current = [...links.keys()].find(id => seen.get(id))
  for (const [id, a] of links) id === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
}, { rootMargin: '-45% 0px -50%' })
for (const id of links.keys()) spy.observe(document.getElementById(id))

/* The year planner: a made-up year at a made-up salon. */
const YEAR = 2027
const kinds = {
  mail: { label: 'Newsletters', icon: 'mail' },
  cake: { label: 'Birthdays', icon: 'cake' },
  calendar: { label: 'Appointments', icon: 'calendar' },
  gift: { label: 'Holiday cards', icon: 'gift' },
}
const letters = [
  ['1-12', 'New year, new cut'], ['1-26', 'Meet Cleo, our new stylist'], ['2-9', 'Valentine’s blowouts'], ['2-23', 'Winter hair, sorted'],
  ['3-9', 'Spring color is here'], ['3-23', 'Longer Thursday hours'], ['4-6', 'Five easy updos'], ['4-20', 'Wedding season openings'],
  ['5-4', 'Gifts for Mother’s Day'], ['5-18', 'Bring a friend in May'], ['6-8', 'Beach-proof your color'], ['6-22', 'Our summer hours'],
  ['7-13', 'Short cuts for hot days'], ['7-27', 'Two new treatments'], ['8-10', 'Back-to-school trims'], ['8-24', 'Behind the chair'],
  ['9-7', 'Warm shades for fall'], ['9-21', 'We’re ten years old'], ['10-5', 'Cozy season color'], ['10-19', 'Costume hair? Book now'],
  ['11-2', 'Holiday bookings are open'], ['11-16', 'Gift cards are back'], ['12-7', 'Last spots before the holidays'], ['12-28', 'Thank you for a lovely year'],
]
const birthdays = ['1-7 Priya', '1-20 Owen', '1-29 Lucía', '2-4 Marcus', '2-18 Hana', '3-3 Theo', '3-12 Rosa', '3-30 Amir', '4-13 Dana',
  '4-24 Joon', '5-1 Bea', '5-13 Felix', '5-27 Noor', '6-3 Sam', '6-16 Ingrid', '6-29 Caleb', '7-8 Mei', '7-19 Anton', '7-31 Farah',
  '8-5 Louis', '8-17 Nadia', '8-29 Kofi', '9-2 Greta', '9-15 Ravi', '9-28 Elena', '10-9 Jonah', '10-14 Yuki', '10-27 Paula', '11-6 Dev',
  '11-19 Simone', '11-30 Mateo', '12-3 Alice', '12-15 Tariq', '12-20 June']
const holidays = [['1-1', 'New Year’s Day'], ['2-14', 'Valentine’s Day'], ['3-17', 'St. Patrick’s Day'], ['3-28', 'Easter'], ['7-4', 'Independence Day']]
const visits = ['Omar, cut at 10:30', 'Lena, color at 1:00', 'Hugo, beard trim at 4:15', 'Tess, blowout at 9:00', 'Iris, highlights at 2:30', 'Ben, cut at 5:00', 'Zoe, fringe trim at 11:45']

const events = new Map()
for (const [day, title] of letters) events.set(day, { kind: 'mail', title, note: 'Newsletter to all subscribers' })
for (const entry of birthdays) {
  const [day, name] = entry.split(' ')
  events.set(day, { kind: 'cake', title: `${name}’s birthday`, note: 'Card emailed automatically' })
}
for (const [day, title] of holidays) events.set(day, { kind: 'gift', title, note: 'Holiday card to your contacts' })
let visit = 0
for (let date = new Date(YEAR, 0, 2); date.getFullYear() === YEAR; date.setDate(date.getDate() + (visit % 3 ? 5 : 4))) {
  const day = `${date.getMonth() + 1}-${date.getDate()}`
  if (events.has(day) || date.getDay() < 2) { visit++; continue }
  events.set(day, { kind: 'calendar', title: visits[visit++ % visits.length], note: 'Reminder sent before they arrive' })
}

const year = $('.year')
const readout = $('.readout')
const longDate = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
const shortDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
let order = 0
year.innerHTML = Array.from({ length: 12 }, (_, month) => {
  const first = new Date(YEAR, month, 1)
  const days = Array.from({ length: new Date(YEAR, month + 1, 0).getDate() }, (_, i) => {
    const event = events.get(`${month + 1}-${i + 1}`)
    const start = i ? '' : `grid-column-start:${first.getDay() + 1};`
    if (!event) return `<span style="${start}">${i + 1}</span>`
    const label = `${longDate.format(new Date(YEAR, month, i + 1))}: ${event.title}`
    return `<button type="button" tabindex="-1" class="is-${event.kind}" data-day="${month + 1}-${i + 1}" style="${start}--n:${order++}" aria-label="${label}">${i + 1}</button>`
  }).join('')
  return `<div class="month"><h3>${first.toLocaleString('en-US', { month: 'long' })}</h3><div class="month-days">${days}</div></div>`
}).join('')

const marks = $$('.year button')
function pick(mark) {
  const [month, day] = mark.dataset.day.split('-').map(Number)
  const { kind, title, note } = events.get(mark.dataset.day)
  for (const other of marks) {
    other.tabIndex = other === mark ? 0 : -1
    other.setAttribute('aria-pressed', String(other === mark))
  }
  readout.innerHTML = `<span class="dot is-${kind}">${icon(kinds[kind].icon)}</span><span><strong>${title}</strong><small>${shortDate.format(new Date(YEAR, month - 1, day))} · ${note}</small></span>`
}
year.addEventListener('click', e => { const mark = e.target.closest('button'); if (mark) pick(mark) })
year.addEventListener('pointerover', e => {
  const mark = e.pointerType === 'mouse' && e.target.closest('button')
  if (mark) pick(mark)
})
year.addEventListener('keydown', e => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!step) return
  e.preventDefault()
  const shown = marks.filter(m => !m.disabled)
  const next = shown[(shown.indexOf(document.activeElement) + step + shown.length) % shown.length]
  pick(next)
  next.focus()
})

$('.key').innerHTML = Object.entries(kinds).map(([kind, { label, icon: id }]) =>
  `<button type="button" aria-pressed="true" data-kind="${kind}"><span class="dot is-${kind}">${icon(id)}</span>${label}<b>${marks.filter(m => m.classList.contains('is-' + kind)).length}</b></button>`).join('')
$('.key').addEventListener('click', e => {
  const button = e.target.closest('button')
  if (!button) return
  const on = button.getAttribute('aria-pressed') !== 'true'
  // Leave at least one kind on the calendar.
  if (!on && $$('.key [aria-pressed="true"]').length === 1) return
  button.setAttribute('aria-pressed', String(on))
  for (const mark of marks) if (mark.classList.contains('is-' + button.dataset.kind)) mark.disabled = !on
  const chosen = marks.find(m => m.getAttribute('aria-pressed') === 'true')
  if (chosen.disabled) pick(marks.slice(marks.indexOf(chosen)).concat(marks).find(m => !m.disabled))
})
pick($('.year [data-day="4-13"]'))

/* Newsletter themes */
const sheets = import.meta.glob('./assets/themes/*.webp', { eager: true, query: '?url', import: 'default' })
const shops = [
  ['petal', 'flower shop'], ['slice', 'pizzeria'], ['glow', 'hair salon'], ['smile', 'dental practice'],
  ['cadence', 'bike shop'], ['still', 'spa'], ['roast', 'café'], ['haven', 'animal shelter'],
]
const deck = $('.deck')
deck.innerHTML = shops.map(([theme, shop], i) =>
  `<img src="${sheets[`./assets/themes/${theme}.webp`]}" alt="Sample newsletter for a ${shop}" width="600" height="960"${i > 2 ? ' loading="lazy"' : ''}>`).join('')
$('.shops').innerHTML = shops.map(([, shop]) => `<button type="button">${shop}</button>`).join('')
const shopButtons = $$('.shops button')
function showShop(active) {
  press(shopButtons, shopButtons[active])
  $$('img', deck).forEach((sheet, i) => {
    const depth = (i - active + shops.length) % shops.length
    sheet.dataset.depth = depth < 3 ? depth : depth === shops.length - 1 ? 'gone' : 'back'
    sheet.setAttribute('aria-hidden', String(depth > 0))
  })
}
shopButtons.forEach((button, i) => button.addEventListener('click', () => showShop(i)))
showShop(0)

/* Birthday card */
$('#bday-name').addEventListener('input', e => { $('.card-name').textContent = e.target.value.trim() || 'you' })
const covers = $$('.covers button')
covers.forEach(button => button.addEventListener('click', () => {
  press(covers, button)
  $('.card-cover').src = $('img', button).src
}))

/* Booking */
const diary = [
  { short: 'Thu', date: 'Thursday, April 15', open: ['9:30', '11:00', '2:15', '4:00'], booked: [['10:00', 'Omar', 'Cut'], ['1:00', 'Lena', 'Color'], ['5:00', 'Ben', 'Cut']] },
  { short: 'Fri', date: 'Friday, April 16', open: ['10:15', '12:30', '3:45'], booked: [['9:00', 'Tess', 'Blowout'], ['2:00', 'Iris', 'Highlights'], ['4:45', 'Omar', 'Beard trim']] },
  { short: 'Sat', date: 'Saturday, April 17', open: ['9:00', '11:30', '1:45', '3:00'], booked: [['10:00', 'Hugo', 'Beard trim'], ['12:15', 'Zoe', 'Fringe trim'], ['4:00', 'Lena', 'Blowout']] },
]
let day = 0
let slot = '11:00'
const minutes = time => { const [h, m] = time.split(':').map(Number); return (h < 8 ? h + 12 : h) * 60 + m }
const period = time => minutes(time) >= 720 ? 'pm' : 'am'
$('.days').innerHTML = diary.map(({ short, date }) => `<button type="button" aria-label="${date}">${short}<b>${date.match(/\d+/)[0]}</b></button>`).join('')
const dayButtons = $$('.days button')
function drawBooking() {
  const { date, open, booked } = diary[day]
  press(dayButtons, dayButtons[day])
  $('.times').innerHTML = open.map(time => `<button type="button" data-time="${time}" aria-pressed="${time === slot}">${time} ${period(time)}</button>`).join('')
  $('.agenda-day').textContent = date
  const rows = booked.map(row => [...row, false])
  if (slot) rows.push([slot, 'You', 'Cut and finish', true])
  $('.agenda').innerHTML = rows.sort((a, b) => minutes(a[0]) - minutes(b[0])).map(([time, name, what, fresh]) =>
    `<li${fresh ? ' class="is-new"' : ''}><time>${time}<small>${period(time)}</small></time><span><strong>${name}</strong><small>${what}</small></span>${fresh ? `<em>${icon('check')}Booked</em>` : ''}</li>`).join('')
}
dayButtons.forEach((button, i) => button.addEventListener('click', () => { day = i; slot = ''; drawBooking() }))
$('.times').addEventListener('click', e => {
  const button = e.target.closest('button')
  if (!button) return
  slot = button.dataset.time
  drawBooking()
  $(`.times [data-time="${slot}"]`).focus()
})
drawBooking()

/* Plans: a snapshot of the app's public /api/subscription/plans. */
const register = $('.hero .btn').href
const plans = [
  { name: 'Light', month: 10, year: 96, line: 'Birthday cards and a yearly hello', emails: '100', users: '1', shops: '1', extras: ['Contacts', 'Birthday cards'] },
  { name: 'Basic', month: 20, year: 192, line: 'The full toolkit for one person', emails: '100', users: '1', shops: '1', extras: ['Newsletters and AI help', 'Appointments and forms', 'Promotions and holiday cards'] },
  { name: 'Plus', month: 49, year: 470.4, line: 'For a team and a second shop', emails: '500', users: '3', shops: '3', extras: ['Everything in Basic', 'Staff roles', 'Priority support'] },
  { name: 'Pro', month: 79, year: 758.4, line: 'For busy shops with a full staff', emails: '1,000', users: '20', shops: '10', extras: ['Everything in Plus', 'Advanced analytics', 'Dedicated support'] },
]
const money = n => '$' + (Number.isInteger(n) ? n : n.toFixed(2))
$('.plans').innerHTML = plans.map(({ name, line, emails, users, shops, extras }) => `
  <article>
    <h3>${name}</h3><p>${line}</p>
    <div class="price"><strong></strong><span>a month</span><small></small></div>
    <a class="btn" href="${register}" aria-label="Start free with ${name}">Start free</a>
    <dl><div><dt>Emails a month</dt><dd>${emails}</dd></div><div><dt>Users</dt><dd>${users}</dd></div><div><dt>Shops</dt><dd>${shops}</dd></div></dl>
    <ul>${extras.map(extra => `<li>${icon('check')}${extra}</li>`).join('')}</ul>
  </article>`).join('')
const bills = $$('[data-bill]')
function setBilling(button) {
  press(bills, button)
  const yearly = button.dataset.bill === 'year'
  $$('.plans article').forEach((article, i) => {
    $('.price strong', article).textContent = money(yearly ? plans[i].year / 12 : plans[i].month)
    $('.price small', article).textContent = yearly ? `${money(plans[i].year)} billed yearly` : 'Billed monthly'
  })
}
bills.forEach(button => button.addEventListener('click', () => setBilling(button)))
setBilling(bills[0])
