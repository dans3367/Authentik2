// Alternate cut for review. Reuse the editor choreography and brand outro
// from ad/index.html?still without changing the embedded video on the site.
import './showcase.css'
import { element } from '../../common.js'
import { draft, drawForm, drawHeader, pageClass } from '../form.js'
import logo from '../../assets/logo.png'

const editor = window.ad
if (editor.duration !== 22) throw new Error('Check the editor timeline before rendering this cut.')
const stage = document.querySelector('#stage')
const curtain = stage.querySelectorAll('.end')[1]
curtain.style.removeProperty('background')
curtain.classList.add('loop-wipe')
const unusedChips = [...stage.querySelectorAll('.chip-field')].slice(4)
const cursor = stage.querySelector('#cursor')
const tall = document.documentElement.classList.contains('tall')
const width = stage.offsetWidth
const height = stage.offsetHeight
const show = (node, yes) => { node.style.display = yes ? '' : 'none' }
const progress = (t, start, length) => Math.max(0, Math.min(1, (t - start) / length))
const ease = x => x * x * (3 - 2 * x)
const out = x => 1 - (1 - x) ** 4
const pop = x => 1 + 2.5 * (x - 1) ** 3 + 1.5 * (x - 1) ** 2
const lerp = (a, b, u) => a + (b - a) * u
const move = (node, x, y, s = 1) => { node.style.transform = `translate(${x}px,${y}px) scale(${s})` }
const words = (node, ...lines) => node.replaceChildren(...lines.map(line =>
  element('span', 'line', ...line.split(' ').map(word => element('span', 'word', word)))))
const [first, count, reorder] = stage.querySelectorAll('.headline')
words(first, 'Drag.', 'Drop.')
words(count, 'Four fields.', 'One form.')
words(reorder, 'Flavor first?', 'Easy.')
words(stage.querySelector('.end .words'), 'Make it', 'yours.')
const signature = element('div', 'signature', Object.assign(element('img'), {src: logo}), 'Authentik', element('span', '', 'Forms'))
stage.append(signature)

// Use the production header, controls and effects. The active CSS animations
// are scrubbed relative to the tap, independently of the ambient loops.
function animatedForm(style, form, tap, speed = 1) {
  // Clone without listeners so the app’s animationend handler cannot reset a seek.
  const sheet = drawForm(form, style, () => {})
  const art = sheet.querySelector('.tf-motion')
  art.querySelector('.tf-motion-action').click()
  return { sheet: sheet.cloneNode(true), tap, speed }
}
const cake = draft('Order a custom cake', 'Tell us what you’re celebrating.', [
  ['select', { label: 'Flavor', options: ['Lemon', 'Chocolate', 'Carrot', 'Pistachio'] }],
  ['full-name', { required: true }],
  ['email-input', { required: true }],
  ['datetime-picker', { label: 'When do you need it?', required: true }],
])
const looks = ['dream-dragon', 'brew-bear', 'golden-crust']
const picks = [8.02, 9.65]
const bearTap = 10.68
const galleryAt = 15
const outroAt = 21.4
const duration = 24
const demo = element('div', 'reveal')
const styles = picks.map((at, i) => {
  const wash = element('div', 'wash ' + pageClass(looks[i]))
  const form = animatedForm(looks[i], cake, i === 0 ? at + .25 : bearTap, 1.28)
  demo.append(wash, form.sheet)
  return { ...form, wash, at }
})
const title = element('div', 'pick-copy')
const ring = element('div', 'ring')
const samples = looks.map((style, i) => {
  const art = drawHeader({}, style, 'miniature').querySelector('.tf-motion')
  const node = element('div', 'sample', element('div', pageClass(style), art))
  const x = (tall ? 360 : 338) + (i - 1) * (tall ? 208 : 190)
  const y = tall ? 196 : 457
  node.style.left = (x - (tall ? 90 : 84)) + 'px'
  node.style.top = (y - (tall ? 50 : 57)) + 'px'
  return { node, x, y }
})
const orders = [
  ['M', '#eedcff', 'Mia Brooks', 'Lemon for Saturday'],
  ['L', '#ffc93d', 'Leo Chen', 'Chocolate for Friday'],
  ['A', '#bfe8d5', 'Ava Patel', 'Carrot for the 14th'],
].map(([letter, color, name, flavor]) => {
  const badge = element('i', '', letter)
  badge.style.background = color
  return element('div', 'order', badge, element('span', '', element('b', '', name), element('small', '', flavor)))
})
demo.append(title, ...samples.map(s => s.node), ...orders, ring)
const gallery = element('div', 'gallery')
const galleryTitle = element('div', 'gallery-title', 'Forms in ', element('span', '', 'motion.'))
const examples = [
  ['moon-jelly', 'Night Dive Club', 'Get dive dates', 14.9],
  ['velvet-rouge', 'Find your shade', 'Book a shade match', 15.38],
  ['kind-care', 'Request a visit', 'Request a time', 17.64],
  ['dream-dragon', 'Pajama storytime', 'Save my spot', 19.48],
  ['puddle-jump', 'Little Explorers', 'Join the walk', 20.65],
].map(([style, name, button, tap]) => animatedForm(style, {
  ...draft(name, '', [['email-input', { required: true }]]), button,
}, tap, 1.6))
gallery.append(galleryTitle, ...examples.map(e => e.sheet))
stage.append(demo, gallery)
await document.fonts.ready

// Cache objects only after all of the sheets have been laid out. Keeping the
// animation instances alive makes jumps between frames repeatable.
const tracks = []
for (const { sheet, tap, speed } of [...styles, ...examples, ...samples.map(({node}) => ({sheet:node}))]) {
  for (const animation of sheet.getAnimations({subtree: true})) {
    animation.pause()
    const ambient = animation.effect.getTiming().iterations === Infinity
    tracks.push({ animation, start: ambient ? 0 : tap, rate: ambient ? 1 : speed })
  }
}
const home = [tall ? 360 : 951, tall ? 278 : 40]
const tap = [home[0] + 32, home[1] + (tall ? 18 : 113)]
const pointerStart = () => {
  const box = cursor.getBoundingClientRect()
  return [box.x + 6, box.y + 4]
}
// The original ad reserves its first ten seconds for building and its
// last three for the end card. Retiming only those scenes keeps this cut short.
const editEnd = 9.72
editor.seek(editEnd)
const stops = [
  [7, ...pointerStart()],
  ...picks.flatMap((at, i) => [[at - .08, samples[i].x, samples[i].y], [at + (i ? .18 : .88), samples[i].x, samples[i].y]]),
  [bearTap - .08, ...tap], [bearTap + .12, ...tap],
  [bearTap + .65, width + 85, height / 2],
]
function point(t) {
  const i = stops.findIndex(([at]) => t < at)
  if (i <= 0) return
  const [[start, x, y], [end, x1, y1]] = [stops[i-1], stops[i]]
  const u = ease(progress(t, start, end - start))
  const click = Math.max(...[...picks, bearTap].map(at => Math.sin(Math.PI * progress(t, at - .08, .2))))
  move(cursor, lerp(x, x1, u) - 6, lerp(y, y1, u) - 4 - Math.sin(u * Math.PI) * 34, 1 - .22 * click)
}

function reveal(t) {
  const selection = t < picks[0] ? -1 : t < picks[1] ? 0 : 1
  const waving = ease(progress(t, 10.12, .5)) - ease(progress(t, 12.26, .56))
  const sell = ease(progress(t, 12.32, .54))
  styles.forEach(({ sheet, wash, at }, i) => {
    const active = t >= at && (i || t < picks[1] + .52)
    wash.style.visibility = sheet.style.visibility = active ? 'visible' : 'hidden'
    if (!active) return
    const { x, y } = samples[i]
    wash.style.clipPath = `circle(${out(progress(t, at, .55))*1450}px at ${x}px ${y}px)`
    const enter = out(progress(t, at, .58))
    const scale = 1 - .18 * (1 - enter) + .13 * waving - (tall ? 0 : .22) * sell
    move(sheet, home[0] - 270, home[1] + (1 - enter)*110 + (tall ? -110*sell - 95*waving : 0), scale)
    if (tall) sheet.style.clipPath = `inset(0 0 ${sell*59}% round 24px)`
    sheet.style.opacity = progress(t, at, .17)
  })
  const text = t < 10.35 ? 'Pick a style.' : t < 12.52 ? 'Hello there!' : tall ? 'Open for orders.' : 'Open for\norders.'
  title.textContent = text
  title.style.color = selection === 0 ? '#fff9ec' : selection === 1 ? '#4d241a' : 'var(--ink)'
  const hello = t >= 10.35 && t < 12.52
  const enter = pop(progress(t, hello ? 10.35 : t < 10.35 ? 7.34 : 12.52, .42))
  const leave = ease(progress(t, hello ? 12.32 : 10.15, .2))
  const amount = t >= 12.52 ? enter : enter * (1 - leave)
  move(title, 0, (tall ? 0 : t >= 12.52 ? -110 : hello ? 110 : 14) + 42*(1-amount), amount)
  samples.forEach(({node}, i) => {
    const arrive = pop(progress(t, 7.36 + .06*i, .42))
    const depart = ease(progress(t, 10.06 + .04*i, .32))
    node.classList.toggle('selected', i === selection)
    move(node, 0, (1-arrive+depart)*50, arrive*(1-depart)*(i === selection ? 1.07 : 1))
  })
  const pulse = progress(t, bearTap, .52)
  move(ring, tap[0], tap[1], 1.7*out(pulse))
  ring.style.opacity = pulse === 0 ? 0 : 1 - pulse
  orders.forEach((node, i) => {
    const u = pop(progress(t, 12.93 + .47*i, .44))
    move(node, tall ? 140 : 75, (tall ? 551 : 307) + 106*i + 55*(1-u), u)
  })
  point(t)
}

function carousel(t) {
  const entry = ease(progress(t, galleryAt, .62))
  move(gallery, 0, (1-entry)*height)
  const center = 1 + ease(progress(t, 17.19, .78)) + ease(progress(t, 19.06, .78))
  examples.forEach(({sheet}, i) => {
    const delta = i - center
    const dist = Math.abs(delta)
    const lift = Math.sin(2.6*t + i)*5
    const x = (tall ? 519 : 635)*delta
    const y = lift + dist * 34
    const z = -330 * dist - (1-entry)*420
    sheet.style.zIndex = 10 - Math.round(dist*3)
    sheet.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateY(${-32*delta}deg) rotateX(${-2+lift*.35}deg) scale(${tall ? 1.07 : .95})`
  })
}

function seek(t) {
  const ending = t >= outroAt
  editor.seek(ending ? editor.duration - 3 + (t - outroAt) * 3 / (duration - outroAt) : Math.min(t / 7, 1) * editEnd)
  // Clear the lower palette as the sheet grows into its space on phones.
  if (tall) unusedChips.forEach((chip, i) => {
    const dismiss = ease(progress(t, i ? 2.14 : 3.25, .43))
    chip.style.translate = `${dismiss * 410}px 0`
    chip.style.opacity = 1 - dismiss
  })
  const hideEditor = t >= 7.25
  for (const node of [first, count, reorder]) {
    show(node, !hideEditor)
    node.style.opacity = 1 - progress(t, 7, .25)
  }
  signature.style.opacity = progress(t, .1, .36) * (1 - progress(t, 7, .25))
  show(stage.querySelector('#sheet'), t < picks[0] + .22)
  demo.style.opacity = t >= 7 && t < galleryAt + .63 ? 1 : 0
  gallery.style.opacity = t >= galleryAt && t < outroAt + .7 ? 1 : 0

  if (t >= 7 && t < galleryAt + .63) reveal(t)
  if (t >= galleryAt && t < outroAt + .7) carousel(t)
  if (t > bearTap + .65) cursor.style.visibility = 'hidden'
  for (const {animation, start, rate} of tracks) animation.currentTime = (t - start) * rate * 1000
}
window.showcase = { duration, seek }
