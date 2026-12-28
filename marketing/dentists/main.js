import { t } from '../i18n/locale.js'
import { element } from '../common.js'
import { mintyMolar } from '../../shared/form-themes/illustrations/minty-molar'

const $ = selector => document.querySelector(selector)

/* The tooth. Click to brush it. */
const mouth = $('.mouth')
const art = $('.art')
art.innerHTML = mintyMolar.replaceAll('__scene__', 'molar')
const drawing = art.firstElementChild
drawing.setAttribute('viewBox', '205 0 430 312')
let brushing
function brush() {
  clearTimeout(brushing)
  delete art.dataset.active
  void art.offsetWidth // Restart the animation if it's already running.
  art.dataset.active = 'true'
  brushing = setTimeout(() => { delete art.dataset.active }, 4000)
}
mouth.onclick = brush
brush()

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
const times = $('#times')
const tip = $('#tip')
// Both lists are in the order of the option values.
const busy = t(
  ['Mornings', 'Lunchtimes', 'Late afternoons', 'Saturdays'],
  ['Las mañanas', 'Los mediodías', 'Las últimas horas de la tarde', 'Los sábados'],
)
const quiet = t(
  ['in the morning', 'at lunchtime', 'late in the afternoon', 'on a Saturday'],
  ['por la mañana', 'al mediodía', 'a última hora de la tarde', 'un sábado'],
)
const seasons = {
  benefits: t(
    'Many dental plans reset in January. If you have benefits left this year, book before December fills up.',
    'Muchos seguros dentales se renuevan en enero. Si le quedan beneficios este año, reserve antes de que se llene diciembre.',
  ),
  school: t(
    'School break is a busy time for children’s checkups. Book three weeks ahead and you’ll have more times to choose from.',
    'En las vacaciones escolares vienen muchos niños a revisión. Reserve con tres semanas de antelación y tendrá más horas para elegir.',
  ),
  none: t(
    'Is it time for your next checkup? You can choose a time online whenever it suits you.',
    '¿Ya le toca la próxima revisión? Puede elegir una hora en línea cuando le venga bien.',
  ),
}
const notices = { one: t('a day', 'un día'), two: t('two days', 'dos días') }

function writeTip() {
  // The same times can't both fill up first and stay open.
  for (const [select, other] of [[times.busy, times.quiet], [times.quiet, times.busy]]) {
    for (const option of select.options) option.disabled = option.value === other.value
  }
  tip.replaceChildren(
    element('h3', '', t('The easiest times to get in', 'Las mejores horas para su cita')),
    element('p', '', t(
      `${busy[times.busy.value]} fill up first. You’ll find more open times if you come ${quiet[times.quiet.value]}.`,
      `${busy[times.busy.value]} se llenan antes. Encontrará más horas libres si viene ${quiet[times.quiet.value]}.`,
    )),
    element('p', '', seasons[times.season.value]),
    element('p', '', t(
      `Can’t make it after all? Tell us ${notices[times.notice.value]} ahead and we’ll offer the time to someone else.`,
      `¿Al final no puede venir? Avísenos con ${notices[times.notice.value]} de antelación y daremos la hora a otra persona.`,
    )),
  )
}
times.oninput = writeTip
times.onsubmit = event => event.preventDefault()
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
