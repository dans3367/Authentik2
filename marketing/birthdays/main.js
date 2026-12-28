import { t, locale } from '../i18n/locale.js'
import '../common.js'

const $ = selector => document.querySelector(selector)
const covers = import.meta.glob('../assets/birthdays/{cake,confetti,balloons}.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

const today = new Date()
today.setHours(0, 0, 0, 0)
const iso = date =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-')
const long = new Intl.DateTimeFormat(locale, { dateStyle: 'full' })

function nextBirthday(value) {
  const [, month, day] = value.split('-').map(Number)
  const date = new Date(today.getFullYear(), month - 1, day)
  return date < today ? new Date(today.getFullYear() + 1, month - 1, day) : date
}

/* Card maker */
const form = $('#maker')
form.birthday.max = iso(today)

function showCard() {
  // Like the app, leave the name out of the greeting when there isn't one.
  const name = form.customer.value.trim()
  $('#greeting').textContent = name
    ? t(`Happy Birthday, ${name}!`, `¡Feliz cumpleaños, ${name}!`)
    : t('Happy Birthday!', '¡Feliz cumpleaños!')
  $('#message').textContent = form.message.value
  $('#cover').src = covers[`../assets/birthdays/${form.design.value}.webp`]
  $('#offer').hidden = !form.offer.checked
  const when = form.birthday.value
    ? t('Sends ', 'Se enviará el ') + long.format(nextBirthday(form.birthday.value))
    : t('Add a birthday to see when it sends', 'Añade una fecha de cumpleaños para ver cuándo se enviará')
  // Rewriting the same text would make screen readers repeat it on every keystroke.
  if ($('#when').textContent !== when) $('#when').textContent = when
}
form.oninput = showCard
form.onsubmit = event => event.preventDefault()
showCard()

/* Birthday treats */
const ideas = document.querySelectorAll('.visit-ideas button')
for (const idea of ideas) {
  idea.onclick = () => {
    for (const option of ideas) {
      option.setAttribute('aria-pressed', option === idea)
      document.getElementById(option.getAttribute('aria-controls')).hidden = option !== idea
    }
  }
}
