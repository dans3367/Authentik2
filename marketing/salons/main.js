import { t } from '../i18n/locale.js'
import { element } from '../common.js'
import { dapperMane } from '../../shared/form-themes/illustrations/dapper-mane'

const $ = selector => document.querySelector(selector)

/* The lion. Click for a trim. */
const art = $('.art')
art.innerHTML = dapperMane.replaceAll('__scene__', 'mane')
let trimming
$('.lion').onclick = () => {
  clearTimeout(trimming)
  delete art.dataset.active
  void art.offsetWidth // Restart the animation if it's already running.
  art.dataset.active = 'true'
  trimming = setTimeout(() => { delete art.dataset.active }, 4000)
}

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

/* The note to come back */
const visit = $('#visit')
const note = $('#note')
// Both lists are in the order of the option values.
const services = [
  { weeks: 3, title: t('Is your fade growing out?', '¿Ya se te nota el corte?'), name: t('fades and short cuts', 'los degradados y los cortes cortos') },
  { weeks: 12, title: t('Are your ends due for a trim?', '¿Le toca un repaso a tus puntas?'), name: t('longer cuts', 'los cortes largos') },
  { weeks: 6, title: t('Are your roots showing?', '¿Ya se te ven las raíces?'), name: t('color', 'el color') },
  { weeks: 3, title: t('Has your beard lost its shape?', '¿Tu barba perdió la forma?'), name: t('beards', 'las barbas') },
]
const quiet = t(
  ['Tuesday mornings', 'Weekday lunchtimes', 'Wednesday afternoons', 'Thursday evenings'],
  ['los martes por la mañana', 'entre semana al mediodía', 'los miércoles por la tarde', 'los jueves a última hora'],
)
const seasons = {
  holidays: t(
    'December fills up early, and the days before a party go first. Book now and you’ll have more times to choose from.',
    'Diciembre se llena pronto, sobre todo los días antes de las fiestas. Reserva ya y tendrás más horas para elegir.',
  ),
  weddings: t(
    'Going to a wedding? Come in about a week before, so your cut has time to settle.',
    '¿Vas a una boda? Ven más o menos una semana antes para que el corte se asiente.',
  ),
  none: t(
    'There’s no need to call. You can choose a time online whenever it suits you.',
    'No hace falta llamar. Puedes elegir una hora en línea cuando te venga bien.',
  ),
}

function writeNote() {
  const service = services[visit.service.value]
  note.replaceChildren(
    element('h3', '', service.title),
    element('p', '', t(
      `We suggest a visit every ${visit.weeks.value} weeks for ${service.name}. If it’s been longer than that, come and see us.`,
      `Para ${service.name}, recomendamos una visita cada ${visit.weeks.value} semanas. Si ya pasó más tiempo, ven a vernos.`,
    )),
    element('p', '', seasons[visit.season.value]),
    element('p', '', t(
      `Prefer a quieter visit? ${quiet[visit.quiet.value]} usually have room.`,
      `¿Prefieres venir con más calma? Suele haber sitio ${quiet[visit.quiet.value]}.`,
    )),
  )
}
visit.service.onchange = () => {
  // Start from a typical gap for the service. The visitor can still change it.
  visit.weeks.value = services[visit.service.value].weeks
  writeNote()
}
visit.oninput = writeNote
visit.onsubmit = event => event.preventDefault()
writeNote()

const feedback = $('.copy [role=status]')
let timeout
$('#copy').onclick = async () => {
  clearTimeout(timeout)
  try {
    await navigator.clipboard.writeText([...note.children].map(line => line.textContent).join('\n\n'))
    feedback.textContent = t('Text copied', 'Texto copiado')
    timeout = setTimeout(() => { feedback.textContent = '' }, 3000)
  } catch {
    getSelection().selectAllChildren(note)
    feedback.textContent = t('Copy the selected text manually.', 'Copia manualmente el texto seleccionado.')
  }
}
