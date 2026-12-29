import { t, locale } from '../i18n/locale.js'
import { element } from '../common.js'

const $ = selector => document.querySelector(selector)
const press = (buttons, pressed) => {
  for (const button of buttons) button.setAttribute('aria-pressed', button === pressed)
}
// Restart the entrance even if the last one is still running.
function arrive(node) {
  node.classList.remove('arriving')
  void node.offsetWidth
  node.classList.add('arriving')
}

/* The draft and its prepared edits */
const subjects = [
  t('Almond croissants, this Saturday', 'Cruasanes de almendra, este sábado'),
  t('Sixty croissants. Saturday at nine.', 'Sesenta cruasanes. Sábado a las nueve.'),
]
const drafts = {
  first: [
    t('The almond croissants are back', 'Vuelven los cruasanes de almendra'),
    t(
      'You asked, so we’re baking them again. The first tray comes out of the oven on Saturday at nine, and there will be sixty in all.',
      'Los pediste, así que volvemos a hacerlos. La primera bandeja sale del horno el sábado a las nueve, y habrá sesenta en total.',
    ),
    t(
      'Can’t make it early? Tell us by Friday and we’ll hold a box with your name on it.',
      '¿No puedes venir temprano? Avísanos antes del viernes y te guardamos una caja con tu nombre.',
    ),
  ],
  shorter: [
    t('The almond croissants are back', 'Vuelven los cruasanes de almendra'),
    t(
      'Saturday at nine. We’re baking sixty. Tell us by Friday and we’ll hold a box for you.',
      'Sábado a las nueve. Haremos sesenta. Avísanos antes del viernes y te guardamos una caja.',
    ),
  ],
  warmer: [
    t('We missed them too', 'Nosotros también los echábamos de menos'),
    t(
      'So many of you have asked about the almond croissants that we couldn’t wait any longer. Come by on Saturday at nine, while the first of our sixty are still warm.',
      'Tantos nos preguntaron por los cruasanes de almendra que ya no podíamos esperar más. Ven el sábado a las nueve, cuando los primeros de los sesenta aún estén calientes.',
    ),
    t(
      'Sleeping in? You’ve earned it. Let us know by Friday and we’ll happily keep a box for you.',
      '¿Prefieres dormir un poco más? Te lo mereces. Avísanos antes del viernes y con gusto te guardamos una caja.',
    ),
  ],
}
const edits = document.querySelectorAll('#edits button')
const pressed = button => button.getAttribute('aria-pressed') === 'true'

function showDraft() {
  const body = [...edits].find(button => button.dataset.body && pressed(button))?.dataset.body ?? 'first'
  const [title, ...paragraphs] = drafts[body]
  $('#subject').textContent = subjects[Number(pressed($('[data-subject]')))]
  $('#body').replaceChildren(element('h3', '', title), ...paragraphs.map(text => element('p', '', text)))
}
for (const button of edits) {
  button.onclick = () => {
    const on = !pressed(button)
    // A draft is either shorter or warmer. Its subject changes separately.
    if (button.dataset.body) press([...edits].filter(edit => edit.dataset.body), on && button)
    else button.setAttribute('aria-pressed', on)
    showDraft()
    arrive(button.dataset.body ? $('#body') : $('#subject'))
  }
}
showDraft()

/* Themes */
const looks = document.querySelectorAll('#looks button')
const look = $('#look')
for (const button of looks) {
  button.onclick = () => {
    press(looks, button)
    const name = button.textContent.trim()
    look.src = button.querySelector('img').src
    look.alt = t(`The bakery’s croissant newsletter in the ${name} theme`, `El boletín de cruasanes de la panadería con el tema ${name}`)
    arrive(look)
  }
}

/* One dot for each subscriber */
const total = 214
const crowd = $('#crowd')
// Scatter each group through the crowd, in the same places on every visit.
const ranks = Array.from({ length: total }, (_, rank) => rank)
let seed = 7
for (let index = total - 1; index > 0; index--) {
  seed = (seed * 48271) % 2147483647
  const other = seed % (index + 1)
  ;[ranks[index], ranks[other]] = [ranks[other], ranks[index]]
}
for (let index = 0; index < total; index++) {
  const dot = element('i')
  dot.rank = ranks[index]
  dot.style.setProperty('--wait', (index % 18) * 12 + 'ms')
  crowd.append(dot)
}
const groups = document.querySelectorAll('#groups button')
const number = new Intl.NumberFormat(locale)
function showGroup(button) {
  press(groups, button)
  const size = Number(button.dataset.size)
  for (const dot of crowd.children) dot.classList.toggle('in', dot.rank < size)
  $('#reach').textContent = number.format(size)
}
for (const button of groups) button.onclick = () => showGroup(button)
showGroup($('#groups [aria-pressed=true]'))
