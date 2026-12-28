import { t, locale } from '../i18n/locale.js'
import { element } from '../common.js'

const $ = selector => document.querySelector(selector)
const YEARS = 12 // NAR's 2026 median time in a home before selling

/* The street: one house for each year's email */
const client = $('#client')
const street = $('#street')
const today = new Date()
today.setHours(0, 0, 0, 0)
const iso = date =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-')
const long = new Intl.DateTimeFormat(locale, { dateStyle: 'long' })
const short = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' })

// As in the app, February 29 falls on February 28 in other years.
function anniversary([year, month, day], count) {
  const lastDay = new Date(year + count, month, 0).getDate()
  return new Date(year + count, month - 1, Math.min(day, lastDay))
}

function house() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 48 48')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = `
    <path class="walls" d="M7 46V22L24 7l17 15v24Z"/>
    <path class="roof" d="M33 13V6h6v12M2 21 24 2l22 19-3 4L24 9 5 25Z"/>
    <path class="door" d="M18 46V35a6 6 0 0 1 12 0v11Z"/>
    <circle cx="24" cy="21" r="3.5"/>`
  return svg
}

function drawStreet() {
  const { closing } = client
  if (!closing.value || !closing.validity.valid) {
    $('#next').textContent = t(
      'Pick a closing date from the last 11 years.',
      'Elige una fecha de cierre de los últimos 11 años.',
    )
    street.replaceChildren()
    return
  }
  const date = closing.value.split('-').map(Number)
  const sends = Array.from({ length: YEARS }, (_, index) => anniversary(date, index + 1))
  const next = sends.findIndex(send => send > today)
  street.replaceChildren(
    ...sends.map((send, index) => {
      const state = index < next ? 'past' : index === next ? 'next' : ''
      const note =
        index < next
          ? t('Missed', 'Pasada')
          : index === next
            ? t('First email', 'Primer envío')
            : index === YEARS - 1
              ? t('Typical sale', 'Venta típica')
              : short.format(send)
      return element('li', state, house(), element('div', '', String(send.getFullYear()), element('small', '', note)))
    }),
  )
  const left = YEARS - next
  $('#next').replaceChildren(
    t('The first email goes out ', 'El primer correo se enviará el '),
    element('strong', '', long.format(sends[next])),
    left > 1
      ? t(
          `. That’s ${left} chances to be remembered before the typical owner sells.`,
          `. Tendrás ${left} oportunidades para que te recuerden antes de la fecha habitual de venta.`,
        )
      : t('. That’s the year the typical owner sells.', '. Ese es el año en que suele venderse la vivienda.'),
  )
}

const names = document.querySelectorAll('[data-name]')
client.first.oninput = () => {
  for (const name of names) name.textContent = client.first.value.trim() || 'Jordan'
}
client.closing.min = iso(new Date(today.getFullYear() - YEARS + 1, today.getMonth(), today.getDate()))
client.closing.max = iso(today)
client.closing.value = `${today.getFullYear() - 3}-06-14`
client.closing.oninput = drawStreet
client.onsubmit = event => event.preventDefault()
client.first.oninput()
drawStreet()

/* Reasons to write */
const ideas = document.querySelectorAll('.visit-ideas button')
for (const idea of ideas) {
  idea.onclick = () => {
    for (const option of ideas) {
      option.setAttribute('aria-pressed', option === idea)
      document.getElementById(option.getAttribute('aria-controls')).hidden = option !== idea
    }
  }
}

/* The estimate */
const calculator = $('#calculator')
const number = new Intl.NumberFormat(locale)
const dollars = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

function estimate() {
  const { clients, price, rate, extra } = calculator
  $('#client-count').textContent = number.format(clients.value)
  const valid = price.value && rate.value && price.validity.valid && rate.validity.valid
  $('#amount strong').textContent = valid ? dollars.format(((price.value * rate.value) / 100) * extra.value) : '–'
  $('#moves').textContent = valid
    ? t(
        `If your ${number.format(clients.value)} past clients stay the typical ${YEARS} years, about ${Math.round(clients.value / YEARS)} of them sell in any given year. This counts ${extra.value} of those sales.`,
        `Si tus ${number.format(clients.value)} clientes anteriores se quedan ${YEARS} años, unos ${Math.round(clients.value / YEARS)} venderán su vivienda cada año. Este cálculo incluye ${extra.value} de esas ventas.`,
      )
    : t('Enter a sale price and a commission of 20% or less.', 'Introduce un precio de venta y una comisión de hasta el 20 %.')
}
calculator.oninput = estimate
calculator.onsubmit = event => event.preventDefault()
estimate()
