import { t } from '../i18n/locale.js'
import { element } from '../common.js'

const $ = selector => document.querySelector(selector)

/* Sample newsletters */
const topics = document.querySelectorAll('.topics button')
for (const topic of topics) {
  topic.onclick = () => {
    for (const option of topics) {
      option.setAttribute('aria-pressed', option === topic)
      document.getElementById(option.getAttribute('aria-controls')).hidden = option !== topic
    }
  }
}

/* The booking tip */
const nights = $('#nights')
const tip = $('#tip')
// Sunday first, to match the option values.
const days = t(
  ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
)
const everyWeek = day => day + (/[oy]$/.test(day) ? 's' : '') // The other Spanish days don't change.
const times = {
  early: t('before 6:00', 'antes de las 6:00'),
  late: t('after 8:30', 'después de las 8:30'),
}
const notices = {
  days: t('two days', 'dos días'),
  week: t('a week', 'una semana'),
  weeks: t('two weeks', 'dos semanas'),
}

function writeTip() {
  // One night can't be both the busiest and the quieter one.
  for (const [select, other] of [[nights.busy, nights.quiet], [nights.quiet, nights.busy]]) {
    for (const option of select.options) option.disabled = option.value === other.value
  }
  const busy = days[nights.busy.value]
  const quiet = days[nights.quiet.value]
  const time = times[nights.time.value]
  const notice = notices[nights.notice.value]
  tip.replaceChildren(
    element('h3', '', t('The best time to book', 'El mejor momento para reservar')),
    element('p', '', t(
      `${everyWeek(busy)} fill up first. For a quieter dinner, join us on a ${quiet}.`,
      `Los ${everyWeek(busy)} son los primeros en llenarse. Para una cena más tranquila, ven un ${quiet}.`,
    )),
    element('p', '', t(
      `If it has to be ${busy}, ask for a table ${time}. That’s when we have the most room.`,
      `Si tiene que ser ${busy}, pide una mesa ${time}. Es cuando tenemos más sitio.`,
    )),
    element('p', '', t(
      `Bringing six or more? Book ${notice} ahead so we can seat you together.`,
      `¿Son seis o más? Reserven con ${notice} de antelación para que podamos sentarlos juntos.`,
    )),
  )
}
nights.oninput = writeTip
nights.onsubmit = event => event.preventDefault()
writeTip()

const feedback = $('.copy [role=status]')
let timeout
$('#copy').onclick = async () => {
  clearTimeout(timeout)
  try {
    await navigator.clipboard.writeText([...tip.children].map(line => line.textContent).join('\n\n'))
    feedback.textContent = t('Text copied', 'Texto copiado')
    timeout = setTimeout(() => { feedback.textContent = '' }, 3000)
  } catch {
    getSelection().selectAllChildren(tip)
    feedback.textContent = t('Copy the selected text manually.', 'Copia manualmente el texto seleccionado.')
  }
}
