import { t, locale } from '../i18n/locale.js'
import { element } from '../common.js'
import { nextHolidayDate } from '../../client/src/lib/holidayDates.ts'

const $ = selector => document.querySelector(selector)
const covers = import.meta.glob('../assets/celebrations/*.webp', { eager: true, query: '?url', import: 'default' })
const cover = name => covers[`../assets/celebrations/${name}.webp`]

const today = new Date()
today.setHours(0, 0, 0, 0)
const iso = date =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-')
const long = new Intl.DateTimeFormat(locale, { dateStyle: 'full' })
const day = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric' })
const month = new Intl.DateTimeFormat(locale, { month: 'short' })

// The nth weekday of a month, such as the fourth Thursday of November.
const nth = (count, weekday, monthIndex) => year =>
  new Date(year, monthIndex, 1 + ((weekday - new Date(year, monthIndex, 1).getDay() + 7) % 7) + (count - 1) * 7)
const fixed = (monthIndex, date) => year => new Date(year, monthIndex, date)
const upcoming = dateIn => {
  const date = dateIn(today.getFullYear())
  return date < today ? dateIn(today.getFullYear() + 1) : date
}

// The five holidays the app has designs for.
const cards = [
  [
    'newyear',
    t('New Year’s Day', 'Año Nuevo'),
    'new-year',
    t('Happy New Year, Mia!', '¡Feliz Año Nuevo, Mia!'),
    t(
      'Thank you for every visit last year. The ovens are back on, and we can’t wait to see you.',
      'Gracias por cada visita del año pasado. Ya encendimos los hornos y tenemos muchas ganas de verte.',
    ),
  ],
  [
    'valentine',
    t('Valentine’s Day', 'San Valentín'),
    'valentine',
    t('Be our Valentine, Mia', '¡Feliz San Valentín, Mia!'),
    t(
      'We baked something sweet for you and whoever you’re sharing it with. Or keep it all to yourself.',
      'Preparamos algo dulce para ti y para quien tú quieras. También puedes quedártelo todo.',
    ),
  ],
  [
    'stpatrick',
    t('St. Patrick’s Day', 'San Patricio'),
    'st-patrick',
    t('Happy St. Patrick’s Day, Mia!', '¡Feliz día de San Patricio, Mia!'),
    t(
      'It’s soda bread day. Come in for a warm slice and a little good luck.',
      'Hoy hay pan de soda irlandés. Ven por una rebanada caliente y un poco de buena suerte.',
    ),
  ],
  [
    'easter',
    t('Easter', 'Pascua'),
    'easter',
    t('Happy Easter, Mia!', '¡Felices Pascuas, Mia!'),
    t(
      'Hot cross buns are coming out of the oven all morning. We hope your day is just as warm.',
      'Toda la mañana saldrán del horno panecillos de Pascua. Esperamos que tu día sea igual de cálido.',
    ),
  ],
  [
    'independence',
    t('Independence Day', 'Día de la Independencia'),
    'independence',
    t('Happy Fourth of July, Mia!', '¡Feliz 4 de julio, Mia!'),
    t(
      'Enjoy the fireworks tonight. If you’re bringing dessert, we have berry pies ready to go.',
      'Disfruta de los fuegos artificiales esta noche. Si te toca llevar el postre, tenemos tartas de frutos rojos listas para llevar.',
    ),
  ],
].map(([id, name, image, greeting, message]) => ({
  name,
  image,
  greeting,
  message,
  date: nextHolidayDate(id, today),
  on: true,
  note: t('Ready-made', 'Prediseñada'),
}))

// The app suggests these names when you create a card.
const suggestions = [
  [
    t('Mother’s Day', 'Día de la Madre'),
    'mothers-day',
    t('Happy Mother’s Day, Mia!', '¡Feliz Día de la Madre, Mia!'),
    t(
      'Thank you for spending so many Saturday mornings with us. We hope today comes with breakfast in bed.',
      'Gracias por pasar tantas mañanas de sábado con nosotros. ¡Ojalá hoy te lleven el desayuno a la cama!',
    ),
    nth(2, 0, 4),
  ],
  [
    t('Father’s Day', 'Día del Padre'),
    'fathers-day',
    t('Happy Father’s Day, Mia!', '¡Feliz Día del Padre, Mia!'),
    t(
      'Bring your dad in this morning. The coffee’s fresh and we saved the good table.',
      'Trae a tu papá esta mañana. El café está recién hecho y guardamos la mejor mesa.',
    ),
    nth(3, 0, 5),
  ],
  [
    'Halloween',
    'halloween',
    t('Happy Halloween, Mia!', '¡Feliz Halloween, Mia!'),
    t(
      'Pumpkin buns are out and the lights are low. Costumes welcome.',
      'Ya están listos los panecillos de calabaza y bajamos las luces. ¡Ven con tu disfraz!',
    ),
    fixed(9, 31),
  ],
  [
    t('Thanksgiving', 'Acción de Gracias'),
    'thanksgiving',
    t('Happy Thanksgiving, Mia!', '¡Feliz Día de Acción de Gracias, Mia!'),
    t(
      'We’re grateful for customers like you. Travel safely, and enjoy the pie.',
      'Agradecemos tener clientes como tú. ¡Buen viaje y disfruta del pastel!',
    ),
    nth(4, 4, 10),
  ],
  [
    t('Christmas', 'Navidad'),
    'christmas',
    t('Merry Christmas, Mia!', '¡Feliz Navidad, Mia!'),
    t(
      'From all of us at the bakery, thank you for a wonderful year. We hope your day is full of good food.',
      'Todo el equipo de la panadería te agradece este año maravilloso. ¡Que disfrutes de una mesa llena de delicias!',
    ),
    fixed(11, 25),
  ],
].map(([name, image, greeting, message, dateIn]) => ({
  name,
  image,
  greeting,
  message,
  date: upcoming(dateIn),
  on: true,
  note: t('Your card', 'Tu tarjeta'),
}))

const nextCard = () => cards.find(card => card.on)
const sort = () => cards.sort((a, b) => a.date - b.date)
let selected

const list = $('#cards')

function row(card) {
  const tile = element('span', 'tile', element('small', '', month.format(card.date)), String(card.date.getDate()))
  const note = element('small')
  const pick = element('button', 'pick', tile, element('span', '', element('strong', '', card.name), note))
  pick.type = 'button'
  pick.onclick = () => select(card)
  const toggle = element('input', 'switch')
  toggle.type = 'checkbox'
  toggle.setAttribute('role', 'switch')
  toggle.setAttribute('aria-label', t(`Send the ${card.name} card`, `Enviar la tarjeta de ${card.name}`))
  toggle.checked = card.on
  toggle.onchange = () => {
    card.on = toggle.checked
    select(card)
  }
  card.row = element('li', '', pick, toggle)
  card.show = () => {
    card.row.classList.toggle('off', !card.on)
    pick.setAttribute('aria-pressed', card === selected)
    note.textContent = !card.on ? t('Off', 'Desactivada') : card === nextCard() ? t('Next up', 'Próxima') : card.note
  }
  return card.row
}

function select(card) {
  selected = card
  for (const each of cards) each.show()
  const next = nextCard()
  const count = cards.filter(each => each.on).length
  const summary = next
    ? t(`${count} ${count === 1 ? 'card' : 'cards'} on. `, `${count} ${count === 1 ? 'tarjeta activa' : 'tarjetas activas'}. `)
    : t('No cards on. ', 'Ninguna tarjeta activa. ')
  const detail = next
    ? t(`Next up is ${next.name}, ${day.format(next.date)}.`, `Próxima tarjeta de ${next.name}, el ${day.format(next.date)}.`)
    : t('Switch one on to start your year.', 'Activa una para empezar el año.')
  $('#summary').replaceChildren(element('strong', '', summary), detail)
  $('#when').textContent = card.on
    ? t('Sends ', 'Se enviará el ') + long.format(card.date)
    : t('Off, so it won’t be sent', 'Desactivada, no se enviará')
  $('#card').classList.toggle('off', !card.on)
  $('#cover').src = cover(card.image)
  $('#greeting').textContent = card.greeting
  $('#message').textContent = card.message
}

function add(card) {
  cards.push(card)
  sort()
  // Insert only the new row, so the others keep their focus and state.
  const after = cards[cards.indexOf(card) + 1]
  list.insertBefore(row(card), after ? after.row : null)
  select(card)
}

sort()
list.append(...cards.map(row))
select(cards[0])
const first = cards[0]
const dateText = first.date > today ? day.format(first.date) : t('today', 'hoy')
$('#upcoming').textContent = t(
  `${first.name} is ${dateText}. Pick a design, write a few lines, and switch it on.`,
  `${first.name} · ${dateText}. Elige un diseño, escribe unas líneas y activa la tarjeta.`,
)

for (const card of suggestions) {
  const chip = element('button', 'chip', card.name)
  chip.type = 'button'
  chip.setAttribute('aria-pressed', false)
  chip.onclick = () => {
    if (cards.includes(card)) {
      cards.splice(cards.indexOf(card), 1)
      card.row.remove()
      select(selected === card ? nextCard() || cards[0] : selected)
    } else {
      card.on = true
      add(card)
    }
    chip.setAttribute('aria-pressed', cards.includes(card))
  }
  $('#suggestions').append(chip)
}

const form = $('#event')
form.date.min = iso(today)
form.date.max = iso(new Date(today.getFullYear() + 1, today.getMonth(), today.getDate()))
form.onsubmit = event => {
  event.preventDefault()
  const name = form.occasion.value.trim()
  if (!name) return form.occasion.focus()
  const [year, monthNumber, date] = form.date.value.split('-').map(Number)
  add({
    name,
    image: 'custom',
    greeting: name,
    on: true,
    note: t('Your card', 'Tu tarjeta'),
    message: t(
      'Your message goes here. Tell customers what you’re celebrating and how they can join in.',
      'Escribe aquí tu mensaje. Cuéntales a tus clientes qué celebras y cómo pueden participar.',
    ),
    date: new Date(year, monthNumber - 1, date),
  })
  form.reset()
}

/* Dates of your own */
const ideas = document.querySelectorAll('.visit-ideas button')
for (const idea of ideas) {
  idea.onclick = () => {
    for (const option of ideas) {
      option.setAttribute('aria-pressed', option === idea)
      document.getElementById(option.getAttribute('aria-controls')).hidden = option !== idea
    }
  }
}
