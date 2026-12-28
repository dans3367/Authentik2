import { t } from '../i18n/locale.js'
import { element } from '../common.js'

const $ = selector => document.querySelector(selector)

/* Sample newsletters */
const months = document.querySelectorAll('.months button')
for (const month of months) {
  month.onclick = () => {
    for (const option of months) {
      option.setAttribute('aria-pressed', option === month)
      document.getElementById(option.getAttribute('aria-controls')).hidden = option !== month
    }
  }
}

/* The conference note. Both languages are on both pages, to show what each family gets. */
// "busy" and "open" are in the order of the option values.
const notes = {
  en: {
    title: 'The best time to meet the teacher',
    busy: ['Times before school', 'Times right after school', 'Evening times'],
    open: ['before school', 'right after school', 'in the evening'],
    days: { wednesday: 'Wednesday', friday: 'Friday' },
    lines: (busy, open, length, day) => [
      `${busy} fill up first. If you can come ${open}, you’ll have more to choose from.`,
      `Each meeting lasts ${length} minutes. Add your main question when you book, and we’ll start with it.`,
      `Please choose a time by ${day}. If none of them work for you, reply to this email and we’ll find another.`,
    ],
    action: 'Choose a time',
  },
  es: {
    title: 'El mejor momento para hablar con el maestro',
    busy: ['Los horarios antes de clases', 'Los horarios justo después de clases', 'Los horarios de la noche'],
    open: ['antes de clases', 'justo después de clases', 'por la noche'],
    days: { wednesday: 'miércoles', friday: 'viernes' },
    lines: (busy, open, length, day) => [
      `${busy} son los primeros en llenarse. Si puede venir ${open}, tendrá más opciones.`,
      `Cada reunión dura ${length} minutos. Escriba su pregunta principal al reservar y empezaremos por ella.`,
      `Elija una hora antes del final del ${day}. Si ninguna le viene bien, responda a este correo y buscaremos otra.`,
    ],
    action: 'Elegir una hora',
  },
}
const slots = $('#slots')
const note = $('#note')
const languages = document.querySelectorAll('[name=language]')
for (const option of languages) {
  option.checked = option.value === t('en', 'es')
  option.nextElementSibling.lang = option.value
  option.onchange = writeNote
}

function writeNote() {
  // The same times can't both fill up first and stay open.
  for (const [select, other] of [[slots.busy, slots.open], [slots.open, slots.busy]]) {
    for (const option of select.options) option.disabled = option.value === other.value
  }
  const language = [...languages].find(option => option.checked).value
  const { title, busy, open, days, lines, action } = notes[language]
  note.closest('.letter').lang = language
  note.replaceChildren(
    element('h3', '', title),
    ...lines(busy[slots.busy.value], open[slots.open.value], slots.minutes.value, days[slots.deadline.value])
      .map(line => element('p', '', line)),
  )
  $('#choose').textContent = action
}
slots.oninput = writeNote
slots.onsubmit = event => event.preventDefault()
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
