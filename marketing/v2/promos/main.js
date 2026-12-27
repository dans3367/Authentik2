import { element } from '../common.js'

// samples/ holds the source of the promos.
const files = import.meta.glob('../assets/promos/*.webp', { eager: true, query: '?url', import: 'default' })
const file = name => files[`../assets/promos/${name}.webp`]
const sizes = { landscape: [1500, 1000], square: [1080, 1080], portrait: [1000, 1500] }

const samples = {
  burger: {
    shop: 'Burger bar',
    photo: 'A double cheeseburger on a wooden counter',
    brief: 'Two burgers for $12, every Tuesday. Make it loud: tomato red, with huge cream and yellow letters and the burger up front.',
    promo: 'Two for $12, every Tuesday',
    email: ['Tuesday is burger night', 'Bring a friend, or don’t. Two double cheeseburgers are $12 all day Tuesday.', 'See the menu'],
  },
  headphones: {
    shop: 'Audio store',
    photo: 'Black headphones on a yellow background',
    brief: '30% off all headphones this weekend. Headline “LOUD SALE” in chunky white capitals. Violet background, with a yellow circle behind the headphones.',
    promo: 'Loud sale. 30% off all headphones this weekend',
    email: ['Our loudest sale is on', 'Every pair in the shop is 30% off until we close on Sunday. Come and try a few on.', 'Browse headphones'],
  },
  cactus: {
    shop: 'Plant shop',
    photo: 'A small cactus in a terracotta pot',
    brief: 'Cacti from $9, for people who forget to water things. Headline: “Hard to kill.” Bubblegum pink with dark green type and an orange price sticker.',
    promo: 'Hard to kill. Cacti from $9',
    email: ['A plant that forgives you', 'New cacti are in, from $9. Water them once a month, or whenever you remember.', 'Meet the cacti'],
  },
  cake: {
    shop: 'Bakery',
    photo: 'A chocolate drip cake on a white stand',
    brief: 'Our chocolate drip cake on a warm cream background, with elegant italic lettering. It’s $38. Order by Friday, pick up Sunday.',
    promo: 'The drip cake, $38. Order by Friday, pick up Sunday',
    email: ['Sunday calls for cake', 'We’re baking a small batch of drip cakes this weekend. Order by Friday and yours will be boxed and ready on Sunday.', 'Order a cake'],
  },
  sunglasses: {
    shop: 'Eyewear',
    photo: 'Round sunglasses on a white table',
    brief: 'All sunglasses are 20% off through Sunday. Say “Squint less.” in big, friendly letters. Think beach: blue sky, sand and one big orange sun.',
    promo: 'Squint less. 20% off all sunglasses through Sunday',
    email: ['Squint less this summer', 'All sunglasses are 20% off through Sunday, including the round ones everyone asks about.', 'Find your pair'],
  },
  guitar: {
    shop: 'Music school',
    photo: 'An acoustic guitar between two chairs',
    brief: 'First lesson free! Beginner guitar, Saturdays at 10. Hand-painted lettering on deep green, like an old music shop sign. Leave out the chairs.',
    promo: 'First lesson free. Beginner guitar, Saturdays at 10',
    email: ['Your first lesson is on us', 'Always meant to learn? Beginner guitar starts at 10 on Saturdays, and we’ll lend you a guitar.', 'Save me a spot'],
  },
}

const $ = selector => document.querySelector(selector)
const press = (buttons, chosen) => {
  for (const button of buttons) button.setAttribute('aria-pressed', button === chosen)
}
const button = (className, ...children) => {
  const node = element('button', className, ...children)
  node.type = 'button'
  return node
}
const picture = (name, width, height, alt) => Object.assign(new Image(width, height), { src: file(name), alt })
const promo = (name, format, alt = `Sample promo: ${samples[name].promo}`) =>
  picture(`${name}-${format}`, ...sizes[format], alt)

// The demo
const formats = [...document.querySelectorAll('#formats button')]
const views = [...document.querySelectorAll('.versions button')]
const calm = matchMedia('(prefers-reduced-motion: reduce)')
let sample = 'burger'
let format = 'landscape'
let draw = 0

async function show(view) {
  const turn = ++draw
  const image = view === 'photo'
    ? picture(`${sample}-photo`, 960, 640, `The shop’s photo: ${samples[sample].photo}`)
    : promo(sample, format)
  await image.decode().catch(() => {})
  // A later click wins, even if its picture loads first.
  if (turn !== draw) return false
  image.className = 'arriving'
  image.dataset.view = view
  $('#result').replaceChildren(image)
  press(views, views.find(({ dataset }) => dataset.view === view))
  return true
}

function choose(name) {
  sample = name
  $('#brief').textContent = samples[name].brief
}

const shops = Object.entries(samples).map(([name, { shop }]) => {
  const chip = button('chip', shop)
  chip.setAttribute('aria-pressed', name === sample)
  chip.onclick = async () => {
    press(shops, chip)
    choose(name)
    // Show where the promo started before showing the promo.
    if (!calm.matches) {
      if (!await show('photo')) return
      const turn = draw
      await new Promise(resolve => setTimeout(resolve, 900))
      if (turn !== draw) return
    }
    show('promo')
  }
  return chip
})
$('#shops').append(...shops)
for (const option of formats) {
  option.onclick = () => {
    format = option.dataset.format
    press(formats, option)
    show('promo')
  }
}
for (const option of views) option.onclick = () => show(option.dataset.view)
choose(sample)
show('promo')

// The library and the email
function write(name) {
  const [subject, body, action] = samples[name].email
  $('#email').replaceChildren(
    element('h3', '', subject),
    promo(name, 'landscape'),
    element('p', '', body),
    element('span', 'pill', action),
  )
}
const saved = Object.keys(samples).map(name => {
  const thumbnail = promo(name, 'landscape', '')
  thumbnail.loading = 'lazy'
  const item = button('', thumbnail)
  item.setAttribute('aria-label', samples[name].promo)
  item.setAttribute('aria-pressed', name === 'sunglasses')
  item.onclick = () => {
    press(saved, item)
    write(name)
  }
  return item
})
$('#library').append(...saved)
write('sunglasses')
