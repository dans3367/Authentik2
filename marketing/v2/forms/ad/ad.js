// The whole form editor ad in one piece. showcase.js builds on it, and the forms
// page itself uses clips.js. Every frame is a function of time.
import painter from '../../assets/zippy-painter.webp'
import logo from '../../assets/logo.png'
import { element } from '../../common.js'
import { draft, drawField, drawForm, drawHeader, icon, pageClass, sheetClass } from '../form.js'

const tall = new URLSearchParams(location.search).has('tall')
document.documentElement.classList.toggle('tall', tall)
const [width, height] = tall ? [720, 960] : [1280, 720]
const stage = document.querySelector('#stage')

/* Timing, in seconds */

const duration = 22
const drops = [[1.2, 2.1], [2.75, 3.55], [4.15, 4.8], [5.35, 5.95]] // grab, drop
const swap = [7.8, 9]
const looksAt = 10.15
const looks = ['record-club', 'moon-jelly', 'night-market', 'dream-dragon', 'citrus']
const pickAt = looks.map((_, index) => 10.9 + index * .95)
const ordersAt = 16
const orderAt = [16.4, 17.05, 17.7]
const endAt = 19

/* Motion */

const clamp = value => Math.min(1, Math.max(0, value))
const during = (time, from, to) => clamp((time - from) / (to - from))
const mix = (from, to, amount) => from + (to - from) * amount
const out = x => 1 - (1 - x) ** 4
const into = x => x ** 3
const both = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2
const back = x => x === 0 ? 0 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2
const place = (node, x, y, scale = 1, turn = 0) => { node.style.transform = `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})` }
const show = (node, visible) => { node.style.visibility = visible ? 'visible' : 'hidden' }
const circle = (node, [x, y], amount) => {
  node.style.clipPath = amount >= 1 ? 'none' : `circle(${amount * Math.hypot(width, height)}px at ${x}px ${y}px)`
}

/** Lines of words that rise into place, one word after another. */
function words(className, ...lines) {
  const node = element('div', className, ...lines.map(line =>
    element('span', 'line', ...line.split(' ').map(word => element('span', 'word', word)))))
  return node
}
function rise(node, time, starts, leave = Infinity) {
  ;[...node.children].forEach((line, row) => [...line.children].forEach((word, index) => {
    const start = (starts[row] ?? starts[0] + row * .12) + index * .06
    const y = 125 * (1 - out(during(time, start, start + .55))) - 125 * into(during(time, leave, leave + .22))
    word.style.transform = `translateY(${y}%) rotate(${y / 25}deg)`
  }))
}

/* The pieces */

const form = draft('Order a custom cake', 'Tell us what you’re celebrating.', [
  ['full-name', { required: true }],
  ['email-input', { required: true }],
  ['datetime-picker', { label: 'When do you need it?', required: true }],
  ['select', { label: 'Flavor', options: ['Lemon'] }],
])
const finished = { ...form, fields: [form.fields[3], ...form.fields.slice(0, 3)] }

const headlines = [
  [words('headline', 'Drag in', 'a question.'), [.25], 2.95],
  [words('headline', 'And another.', 'And another.', 'Last one.'), [3.45, 4.7, 5.9], 7.05],
  [words('headline', 'Flavor first?', 'Drag it up.'), [7.25, 7.8], 9.95],
]

const chips = (tall
  ? [['Name', 'full-name', 60, 720, -5], ['Email', 'mail', 270, 774, 4], ['Date', 'calendar', 392, 700, -3], ['Dropdown', 'select', 72, 838, 3], ['Rating', 'rate-scale', 330, 868, -4], ['Image', 'image', 540, 750, 6]]
  : [['Name', 'full-name', 84, 418, -5], ['Email', 'mail', 270, 446, 4], ['Date', 'calendar', 448, 410, -3], ['Dropdown', 'select', 96, 534, 3], ['Rating', 'rate-scale', 330, 560, -4], ['Image', 'image', 508, 522, 6]]
).map(([name, symbol, x, y, turn]) => ({ node: element('div', 'chip-field', icon(symbol), name), x, y, turn }))

const nothing = element('div', 'nothing', 'Drop a question here')
const fields = form.fields.map(field => {
  const node = drawField(field)
  const flash = element('div', 'flash')
  node.prepend(flash)
  for (const child of [...node.children].slice(1)) child.style.position = 'relative'
  return { node, flash, hole: element('div', 'hole') }
})
const submit = element('div', 'tf-button', 'Submit')
const body = element('div', 'body', nothing, ...fields.flatMap(({ hole }) => hole), ...fields.map(({ node }) => node), submit)
const sheet = element('div', 'tf-editor tf-sheet tf-minimal', drawHeader(form), body)
sheet.id = 'sheet'

const sheetX = tall ? 120 : 716
const lookY = tall ? 272 : 48
const layers = looks.map(style => {
  const page = drawForm(finished, style, () => {})
  const layer = element('div', 'look', element('div', pageClass(style)), page)
  page.style.left = sheetX + 'px'
  page.style.top = lookY + 'px'
  return { layer, page }
})

const swatches = looks.map(style => {
  const mini = element('div', sheetClass(style), drawHeader({ title: 'Cake' }, style, 'miniature'), element('div', 'tf-input', ' '), element('div', 'tf-button', 'Submit'))
  return element('div', '', element('div', 'miniature', element('div', pageClass(style) + ' page', mini)))
})
const pick = element('div', 'card', words('words', 'Pick a look.'), element('div', 'swatches', ...swatches))
const open = element('div', 'card', words('words', 'Open for', 'orders.'))

const orders = [
  ['M', '#eedcff', 'Mia Brooks', 'Lemon, for Saturday'],
  ['L', '#ffc93d', 'Leo Chen', 'Chocolate, for Friday'],
  ['A', '#bfe8d5', 'Ava Patel', 'Carrot, for the 14th'],
].map(([letter, color, name, cake]) => {
  const badge = element('i', '', letter)
  badge.style.background = color
  return element('div', 'order', badge, element('span', '', element('b', '', name), element('small', '', cake)))
})

const image = (className, src) => Object.assign(element('img', className), { src, alt: '' })
const zippy = image('zippy', painter)
const brand = element('div', 'logo', image('', logo), 'Authentik')
const endWords = words('words', 'And that’s', 'your form.')
const end = element('div', 'end', endWords, brand, zippy)
const curtain = element('div', 'end')
curtain.style.background = 'var(--lilac)'

const cursor = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
cursor.id = 'cursor'
cursor.setAttribute('viewBox', '0 0 24 24')
cursor.innerHTML = '<path d="M3 2l6.2 18.4 3.1-7.6 7.7-2.9z"/>'

/* Measure what will move */

stage.append(...headlines.map(([node]) => node), sheet, ...chips.map(({ node }) => node),
  ...layers.map(({ layer }) => layer), pick, open, ...orders, end, curtain, cursor)
await Promise.all(['500', '600', '700', '800'].map(weight => document.fonts.load(`${weight} 20px Jakarta`)))
await document.fonts.ready
await Promise.all([...document.images].map(node => node.decode().catch(() => {})))

const gap = 20
const emptyHeight = 92
const heights = fields.map(({ node }) => node.offsetHeight)
const submitHeight = submit.offsetHeight
body.style.height = '0px'
const frame = sheet.offsetHeight // Header and padding.
const bodyLeft = body.offsetLeft
const bodyTop = body.offsetTop
const fieldWidth = body.offsetWidth
const chipWidths = chips.map(({ node }) => node.offsetWidth)
const inStage = node => {
  const box = node.getBoundingClientRect()
  const origin = stage.getBoundingClientRect()
  return [box.left - origin.left + box.width / 2, box.top - origin.top + box.height / 2]
}
const swatchAt = swatches.map(inStage)

const before = [0, 1, 2, 3]
const after = [3, 0, 1, 2]

/** Where everything on the sheet sits at a moment. */
function layout(time) {
  const room = drops.map(([grab, drop]) => out(during(time, mix(grab, drop, .5), drop)))
  const stack = order => {
    const tops = []
    let y = 0
    for (const index of order) {
      tops[index] = y
      y += (heights[index] + gap) * room[index]
    }
    return tops
  }
  const [from, to] = [stack(before), stack(after)]
  const total = room.reduce((sum, amount, index) => sum + (heights[index] + gap) * amount, 0) + (emptyHeight + gap) * (1 - room[0])
  const moved = both(during(time, swap[0] + .08, swap[1] - .06))
  // Each field steps aside as the dragged one passes it.
  const tops = from.map((top, index) => {
    if (index === 3) return mix(top, to[index], moved)
    const pass = [.62, .36, .1][index]
    return mix(top, to[index], both(clamp((moved - pass) / .3)))
  })
  const sheetHeight = frame + total + submitHeight
  const y = tall ? 258 : (height - sheetHeight) / 2
  return { room, tops, total, sheetHeight, y }
}

const chipTarget = (time, index) => {
  const { tops, y } = layout(time)
  return [sheetX + bodyLeft + (fieldWidth - chipWidths[index]) / 2, y + bodyTop + tops[index] + (heights[index] - 64) / 2]
}
const gripAt = time => {
  const { tops, y } = layout(time)
  return [sheetX + bodyLeft + fieldWidth - 60, y + bodyTop + tops[3] + 42]
}
const chipAt = (time, index) => {
  const { x, y } = chips[index]
  const [grab, drop] = drops[index]
  const amount = both(during(time, grab, drop))
  const [endX, endY] = chipTarget(time, index)
  return [mix(x, endX, amount), mix(y, endY, amount) - Math.sin(amount * Math.PI) * (tall ? 20 : 46)]
}
const hold = index => [chipWidths[index] * .62, 38]
const held = (time, index) => chipAt(time, index).map((value, axis) => value + hold(index)[axis])

/* The pointer: the drags, and the glides between them */

const rest = [width * .62, height + 70]
const stops = [
  [0, () => rest], [.6, () => rest],
  ...drops.flatMap(([grab, drop], index) => [[grab, time => held(time, index), 'drag'], [drop, time => held(time, index)]]),
  [swap[0] - .95, time => held(time, 3)], [swap[0] - .25, () => gripAt(swap[0])],
  [swap[0], gripAt, 'drag'], [swap[1], gripAt], [looksAt - .15, gripAt],
  ...pickAt.flatMap((at, index) => [[at - .06, () => swatchAt[index]], [at + .35, () => swatchAt[index]]]),
  [ordersAt + .35, () => [width + 60, height * .8]], [duration, () => [width + 60, height * .8]],
]
function pointer(time) {
  const next = stops.findIndex(([at]) => at > time)
  if (next < 1) return stops[next < 0 ? stops.length - 1 : 0][1](time)
  const [[from, start, drag], [to, finish]] = [stops[next - 1], stops[next]]
  if (drag) return start(time)
  const amount = both(during(time, from, to))
  const [a, b] = [start(from), finish(to)]
  const bow = Math.sin(amount * Math.PI) * Math.min(26, Math.hypot(b[0] - a[0], b[1] - a[1]) * .08)
  return [mix(a[0], b[0], amount), mix(a[1], b[1], amount) - bow]
}
const presses = [...drops, swap, ...pickAt.map(at => [at - .04, at + .06])]

/* One frame */

function seek(time) {
  const { room, tops, total, sheetHeight, y } = layout(time)

  headlines.forEach(([node, starts, leave]) => {
    show(node, time > starts[0] - .05 && time < leave + .4)
    rise(node, time, starts, leave)
  })

  // The blank sheet springs up, then takes a small knock with every drop.
  const arrive = back(during(time, .1, .7))
  const knock = drops.reduce((sum, [, drop]) => sum + Math.sin(during(time, drop, drop + .3) * Math.PI) * .014, 0)
  sheet.style.height = sheetHeight + 'px'
  place(sheet, sheetX, mix(height + 60, y, arrive), 1 + knock, Math.sin(time * 1.1) * .25)
  show(sheet, time > .1 && time < pickAt[0] + .7)
  body.style.height = total + submitHeight + 'px'
  nothing.style.height = emptyHeight + 'px'
  nothing.style.opacity = 1 - clamp(room[0] * 2.5)
  submit.style.top = total + 'px'

  fields.forEach(({ node, flash, hole }, index) => {
    const drop = drops[index][1]
    const landed = during(time, drop - .03, drop + .26)
    const dragging = index === 3 ? during(time, swap[0] - .02, swap[0] + .12) * (1 - during(time, swap[1], swap[1] + .16)) : 0
    show(node, landed > 0 && time < pickAt[0] + .7)
    node.style.top = tops[index] + 'px'
    node.style.zIndex = dragging ? 3 : 1
    node.style.opacity = clamp(landed * 3)
    node.style.transform = `scale(${mix(.9, 1, back(landed)) + dragging * .035}) rotate(${dragging * -1.6}deg)`
    flash.style.opacity = Math.max(1 - during(time, drop + .1, drop + .5), dragging)
    flash.style.boxShadow = `0 0 0 3px #7343bf, 0 ${18 * dragging}px ${40 * dragging}px #3b1f5a${dragging ? '4d' : '00'}`
    const waiting = room[index] > 0 && time < drop
    show(hole, waiting || dragging)
    hole.style.opacity = waiting ? room[index] : dragging
    hole.style.top = (waiting ? tops[index] : mix(tops[2] + heights[2] + gap, 0, during(time, swap[0] + .4, swap[0] + .5))) + 'px'
    hole.style.height = heights[index] * (waiting ? room[index] : 1) + 'px'
  })

  chips.forEach(({ node, x, y, turn }, index) => {
    const pop = back(during(time, .35 + index * .06, .75 + index * .06))
    const drift = Math.sin(time * 1.7 + index * 1.9)
    const [grab, drop] = drops[index] ?? [duration, duration + 1]
    const lift = out(during(time, grab - .04, grab + .14))
    const leave = drops[index] ? 0 : into(during(time, drops[3][0] + .25 + index * .06, drops[3][0] + .75 + index * .06))
    const [atX, atY] = drops[index] ? chipAt(time, index) : [x, y]
    const land = during(time, drop - .05, drop + .06)
    show(node, time > .35 && land < 1 && leave < 1)
    node.style.opacity = 1 - land
    node.style.zIndex = lift ? 5 : 2
    node.style.boxShadow = `0 ${mix(6, 26, lift)}px ${mix(16, 50, lift)}px #3b1f5a${lift ? '47' : '2b'}`
    place(node, atX, atY + drift * 4 * (1 - lift) + leave * 460, pop * (1 + lift * .1 - land * .12), mix(turn, -3 * (1 - during(time, grab, drop)), lift) + drift * .8 * (1 - lift))
  })

  layers.forEach(({ layer, page }, index) => {
    const at = pickAt[index]
    const next = pickAt[index + 1] ?? endAt + .2
    const visible = time >= at && time < next + .7
    layer.style.display = visible ? 'block' : 'none'
    if (!visible) return
    circle(layer, swatchAt[index], both(during(time, at, at + .65)))
    page.style.transform = `translateY(${46 * (1 - out(during(time, at + .04, at + .6)))}px) scale(${mix(.96, 1, out(during(time, at + .04, at + .6)))})`
  })

  const card = (node, from, to, first) => {
    show(node, time >= from && time < to)
    rise(node.firstChild, time, [from + .1])
    const enter = first ? back(during(time, from, from + .45)) : 1
    const beat = first ? 0 : Math.sin(during(time, from, from + .28) * Math.PI) * .03
    node.style.transform = `translateX(${(tall ? 0 : -700) * (1 - enter)}px) translateY(${(tall ? -340 : 0) * (1 - enter)}px) scale(${1 + beat})`
  }
  card(pick, looksAt, ordersAt, true)
  card(open, ordersAt, endAt + .5, false)
  swatches.forEach((node, index) => {
    const active = time >= pickAt[index] && time < (pickAt[index + 1] ?? Infinity)
    node.style.boxShadow = active ? '0 0 0 4px #14151c, 0 0 0 8px #ffc93d' : 'none'
    node.style.transform = `scale(${1 + (active ? .06 : 0) - Math.sin(during(time, pickAt[index] - .06, pickAt[index] + .1) * Math.PI) * .1})`
  })

  orders.forEach((node, index) => {
    const enter = back(during(time, orderAt[index], orderAt[index] + .42))
    const [x, y] = tall ? [160, 530 + index * 118] : [72, 418]
    // On the wide stage each new order pushes the earlier ones down.
    const pushed = tall ? 0 : orderAt.slice(index + 1).reduce((sum, at) => sum + out(during(time, at, at + .3)) * 98, 0)
    show(node, enter > 0 && time < endAt + .5)
    node.style.zIndex = index + 1
    place(node, x, y + pushed + 70 * (1 - enter), mix(.8, 1, enter), (1 - enter) * -5)
  })

  show(end, time > endAt)
  circle(end, tall ? [360, 620] : [300, 460], both(during(time, endAt, endAt + .6)))
  end.style.zIndex = 6
  rise(endWords, time, [endAt + .3])
  const hop = back(during(time, endAt + .3, endAt + .85))
  zippy.style.transform = `translateY(${mix(560, 0, hop) + Math.sin(time * 3) * 5}px) rotate(${mix(14, 0, hop) + Math.sin(time * 2.4) * 1.6}deg)`
  brand.style.opacity = during(time, endAt + .75, endAt + 1)
  brand.style.transform = `translateY(${24 * (1 - out(during(time, endAt + .75, endAt + 1.2)))}px)`

  // Back to plain lilac, where the loop begins.
  show(curtain, time > duration - .45)
  curtain.style.zIndex = 7
  circle(curtain, tall ? [360, 960] : [640, 720], both(during(time, duration - .45, duration - .02)))

  const [cursorX, cursorY] = pointer(time)
  const pressed = Math.max(...presses.map(([down, up]) => during(time, down - .08, down) * (1 - during(time, up, up + .1))))
  place(cursor, cursorX - 6, cursorY - 4, 1 - pressed * .14)
  show(cursor, time > .6 && time < ordersAt + .35)

  // The styles' own animations follow the same clock.
  for (const animation of document.getAnimations()) {
    animation.pause()
    animation.currentTime = time * 1000
  }
}

window.ad = { duration, seek }
seek(0)
if (!new URLSearchParams(location.search).has('still')) {
  const play = now => {
    seek(now / 1000 % duration)
    requestAnimationFrame(play)
  }
  requestAnimationFrame(play)
}
