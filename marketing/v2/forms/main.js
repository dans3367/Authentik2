import QRCode from 'qrcode'
import { formStyles, isFormStyle, styleMoods } from '../../../shared/form-themes/index.ts'
import buildPoster from '../assets/form-build-tall.webp'
import stylesPoster from '../assets/form-styles-tall.webp'
import { element } from '../common.js'
import { draft, drawForm, drawHeader, icon, newField, pageClass, sheetClass } from './form.js'

const $ = selector => document.querySelector(selector)
const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

function button(className, ...children) {
  const node = element('button', className, ...children)
  node.type = 'button'
  return node
}

const press = (buttons, pressed) => {
  for (const option of buttons) option.setAttribute('aria-pressed', option === pressed)
}

/** Swaps a submitted form for a thank-you in the same style. */
function thank(page, form, style, again, ...actions) {
  const back = button('tf-button', 'Fill it in again')
  back.onclick = again
  const sheet = element('div', sheetClass(style) + ' thanks',
    drawHeader({ title: 'Thank you!', description: `Your answers to “${form.title}” are in.` }, style, 'once'), ...actions, back)
  sheet.tabIndex = -1
  page.replaceChildren(sheet)
  sheet.focus({ preventScroll: true })
}

/* Opening: the same page, dressed for different shops */

const shops = [
  ['Bakery', 'fresh-bread', draft('Order a custom cake', 'Tell us what you’d like and we’ll reply with a price.', [
    ['full-name', { required: true }],
    ['email-input', { required: true }],
    ['select', { label: 'Flavor', options: ['Lemon', 'Chocolate', 'Carrot', 'Pistachio'] }],
  ])],
  ['Newsletter', 'fox-post', {
    ...draft('The Sunday Post', 'A new trail, a cabin worth the hike, and a story from the mountains. In your inbox every Sunday.', [
      ['email-input', { label: 'Email address', required: true }],
    ]),
    button: 'Subscribe for free',
  }],
  ['Dive club', 'moon-jelly', {
    ...draft('The Night Dive', 'Meet a creature of the deep every Friday, with field notes and photos from our divers.', [
      ['email-input', { label: 'Email address', required: true }],
    ]),
    button: 'Subscribe for free',
  }],
  ['Travel', 'balloon-voyage', {
    ...draft('Sunrise Flights', 'Float above the valleys of Cappadocia. Pick a morning and we’ll email you the available flights.', [
      ['datetime-picker', { label: 'Preferred flight date', required: true }],
      ['email-input', { label: 'Email address', required: true }],
    ]),
    button: 'Check availability',
  }],
  ['Kids', 'dream-dragon', {
    ...draft('Pajama Storytime', 'Bring a stuffed friend to the library this Friday at 6 pm. We’ll read a dragon story under the stars.', [
      ['select', { label: 'How many kids are coming?', options: ['1', '2', '3', '4'], required: true }],
      ['email-input', { label: 'Parent or guardian email', required: true }],
    ]),
    button: 'Save our spot',
  }],
  ['Rail trips', 'aurora-express', {
    ...draft('The Northern Line', 'Ride through snowy peaks in a glass-roofed carriage. Choose a date and we’ll send you the night train schedule.', [
      ['datetime-picker', { label: 'Travel date', required: true }],
      ['email-input', { label: 'Email address', required: true }],
    ]),
    button: 'Send me the schedule',
  }],
  ['Nature club', 'puddle-jump', {
    ...draft('Little Explorers', 'Pull on your rain boots for a Saturday pond walk. We’ll look for ducklings and count frogs along the way.', [
      ['select', { label: 'How many little explorers?', options: ['1', '2', '3', '4'], required: true }],
      ['email-input', { label: 'Parent or guardian email', required: true }],
    ]),
    button: 'Join the walk',
  }],
  ['Cosmetics', 'velvet-rouge', {
    ...draft('Find Your Shade', 'Choose a product and we’ll email you available times for a shade match at our makeup counter.', [
      ['select', { label: 'What would you like to try?', options: ['Lipstick', 'Blush', 'Foundation', 'Concealer'], required: true }],
      ['email-input', { label: 'Email address', required: true }],
    ]),
    button: 'Request a shade match',
  }],
  ['Doctor’s office', 'kind-care', {
    ...draft('Request a Visit', 'Tell us which day works best. We’ll check availability and email you to confirm a time.', [
      ['datetime-picker', { label: 'Preferred date', required: true }],
      ['email-input', { label: 'Email address', required: true }],
    ]),
    button: 'Send visit request',
  }],
  ['Cake shop', 'cherry-on-top', {
    ...draft('Plan your cake', 'Pick a flavor and a pickup date. We’ll email you a quote for your celebration.', [
      ['select', { label: 'Cake flavor', options: ['Strawberry vanilla', 'Chocolate fudge', 'Lemon raspberry', 'Red velvet'], required: true }],
      ['datetime-picker', { label: 'Pickup date', required: true }],
      ['email-input', { label: 'Email address', required: true }],
    ]),
    button: 'Request a quote',
  }],
  ['Donut shop', 'donut-parade', {
    ...draft('Pick your dozen', 'Choose a box and a pickup date. We’ll email you to confirm your order.', [
      ['select', { label: 'Donut box', options: ['Assorted dozen', 'Chocolate crunch', 'Berry sprinkles', 'Mint chip'], required: true }],
      ['datetime-picker', { label: 'Pickup date', required: true }],
      ['email-input', { label: 'Email address', required: true }],
    ]),
    button: 'Reserve my dozen',
  }],
  ['Candy shop', 'candy-carnival', {
    ...draft('Candy club', 'Get a heads-up when your favorite sweets hit the shelves, plus an invite to our monthly tasting.', [
      ['select', { label: 'Favorite candy', options: ['Sour gummies', 'Fruit chews', 'Lollipops', 'Chocolate truffles'], required: true }],
      ['email-input', { label: 'Email address', required: true }],
    ]),
    button: 'Join the club',
  }],
  ['Donut atelier', 'vanilla-drizzle', {
    ...draft('Design your box', 'Choose a glaze for six handmade donuts. We’ll email you the next pickup times.', [
      ['select', { label: 'Signature glaze', options: ['Dark chocolate and vanilla', 'Rose and raspberry', 'Pistachio cream'], required: true }],
      ['email-input', { label: 'Email address', required: true }],
    ]),
    button: 'Send me pickup times',
  }],
  ['Paint studio', 'true-colors', {
    ...draft('The Color Letter', 'One bold palette and the story behind it, mixed fresh in our studio every Friday.', [
      ['email-input', { label: 'Email address', required: true }],
    ]),
    button: 'Send me color',
  }],
  ['Pet groomer', 'paws', draft('Tell us about your pet', 'A few details before the first bath.', [
    ['text-input', { label: 'Pet’s name', placeholder: 'Biscuit', required: true }],
    ['radio', { label: 'How do they feel about baths?', options: ['Loves them', 'Puts up with them', 'Hides'] }],
    ['email-input', { label: 'Your email', required: true }],
  ])],
  ['Barbershop', 'barbershop', draft('New client card', 'So your first cut goes the way you want it.', [
    ['full-name', { required: true }],
    ['email-input', { required: true }],
    ['text-input', { label: 'What do you usually ask for?', placeholder: 'Skin fade, scissors on top' }],
  ])],
  ['Record shop', 'record-club', draft('First pick of new vinyl', 'One email every Friday, before the crates go out.', [
    ['email-input', { required: true }],
  ])],
  ['Restaurant', 'night-market', draft('How was dinner?', 'It takes a minute, and the kitchen reads every one.', [
    ['rate-scale', { label: 'Your meal' }],
    ['textarea', { label: 'What should we cook more often?' }],
    ['email-input', { label: 'Email (optional)' }],
  ])],
  ['Yoga studio', 'sun-salute', draft('Join a morning class', 'New here? Tell us how much you’ve practiced.', [
    ['full-name', { required: true }],
    ['email-input', { required: true }],
    ['select', { label: 'Experience', options: ['Never tried it', 'A few classes', 'I practice weekly'] }],
  ])],
]

function showShop([, style, form]) {
  const page = element('div', pageClass(style) + ' page')
  const show = () => page.replaceChildren(drawForm(form, style, () => thank(page, form, style, show)))
  show()
  page.classList.add('arriving')
  $('#shop-form').replaceChildren(page)
}

const shopButtons = shops.map(shop => {
  const option = button('chip', shop[0])
  option.onclick = () => {
    press(shopButtons, option)
    showShop(shop)
  }
  return option
})
$('#shops').append(...shopButtons)
shopButtons[0].click()

/* Each clip plays while it is on screen, unless the visitor pauses it or prefers less motion. */

function setUpClip(clip, tallPoster) {
  const [video, toggle] = clip.children
  let wanted = smooth === 'smooth'
  if (matchMedia('(max-width: 700px)').matches) video.poster = tallPoster
  // Browsers can refuse to start a video, and then the button still offers to.
  const play = () => video.play().catch(() => {})
  video.onplay = video.onpause = () => {
    toggle.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video')
    toggle.replaceChildren(icon(video.paused ? 'play' : 'pause'))
  }
  toggle.onclick = () => {
    wanted = video.paused
    if (wanted) play()
    else video.pause()
  }
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) video.pause()
    else if (wanted) play()
  }, { threshold: .35 }).observe(video)
}
setUpClip($('#build .ad'), buildPoster)
setUpClip($('#styles .ad'), stylesPoster)

// The stylesheet holds this section by its bottom edge, so it needs the height.
const build = $('#build')
new ResizeObserver(() => build.style.setProperty('--build-height', build.offsetHeight + 'px')).observe(build)

/* AI: the requests are the app's own examples, with results prepared here */

const find = (form, type) => form.fields.find(field => field.type === type)
const insertAfter = (form, type, field) => form.fields.splice(form.fields.indexOf(find(form, type)) + 1, 0, field)

const samples = [
  {
    name: 'Workshop sign-up',
    icon: 'form',
    style: 'plant-shop',
    prompt: 'Create a workshop registration form. Put the required name and email fields on separate rows. Let guests choose a morning or afternoon session, then ask about dietary needs.',
    form: () => draft('Save your spot', 'Tell us who’s coming and which session suits you.', [
      ['full-name', { required: true }],
      ['email-input', { required: true }],
      ['radio', { label: 'Session', options: ['Morning', 'Afternoon'], required: true }],
      ['textarea', { label: 'Dietary needs', placeholder: 'Allergies or anything you avoid' }],
    ]),
    changes: [
      ['Add a phone number next to the email.', form => {
        find(form, 'email-input').rowLayout = 'left'
        const phone = newField('number-input', { label: 'Phone', phone: true, rowLayout: 'right' })
        insertAfter(form, 'email-input', phone)
        return phone
      }],
      ['Turn dietary needs into checkboxes.', form => {
        const needs = newField('checkbox', { label: 'Dietary needs', options: ['Vegetarian', 'Vegan', 'Gluten free', 'Nut allergy'] })
        form.fields[form.fields.findIndex(field => field.type === 'textarea')] = needs
        return needs
      }],
      ['Ask if they’re bringing a guest.', form => {
        const guest = newField('boolean-switch', { label: 'Are you bringing a guest?' })
        insertAfter(form, 'radio', guest)
        return guest
      }],
    ],
  },
  {
    name: 'Customer survey',
    icon: 'rate-scale',
    style: 'koi-pond',
    prompt: 'Ask customers to rate their visit from 1 to 5 stars, choose which service they used, and suggest one improvement. Make email optional.',
    form: () => draft('How was your visit?', 'Your answers help us get better.', [
      ['rate-scale', { label: 'Rate your visit', required: true }],
      ['select', { label: 'Which service did you use?', options: ['In the shop', 'Pickup', 'Delivery', 'An event'], required: true }],
      ['textarea', { label: 'What’s one thing we could improve?' }],
      ['email-input', {}],
    ]),
    changes: [
      ['Ask how likely they are to recommend us, from 1 to 10.', form => {
        const recommend = newField('rate-scale', { label: 'How likely are you to recommend us?', rating: 'numbers', max: 10 })
        insertAfter(form, 'rate-scale', recommend)
        return recommend
      }],
      ['Add the date of their visit.', form => {
        const date = newField('datetime-picker', { label: 'When did you visit?' })
        insertAfter(form, 'select', date)
        return date
      }],
      ['Make email required.', form => Object.assign(find(form, 'email-input'), { required: true })],
    ],
  },
  {
    name: 'Email signup',
    icon: 'mail',
    style: 'airmail',
    prompt: 'Invite readers to get a short Friday email with local events and early access to tickets. Keep it friendly.',
    form: () => draft('Your weekend starts in your inbox', 'Get a short email every Friday with local events and early access to tickets.', [
      ['email-input', { required: true }],
    ]),
    changes: [
      ['Shorten the title.', form => { form.title = 'Friday, sorted' }],
      ['Make the invitation warmer.', form => {
        form.description = 'We’d love to have you. Every Friday we’ll send a short note about what’s on nearby, and you’ll hear about tickets first.'
      }],
    ],
  },
]

let sample
let version
let previous
let pending

function drawDraft(fresh) {
  const page = element('div', pageClass(sample.style) + ' page')
  const show = () => page.replaceChildren(drawForm(version.form, sample.style, () => thank(page, version.form, sample.style, show)))
  show()
  $('#draft').replaceChildren(page)
  const nodes = [...page.querySelectorAll('.fields > *')]
  if (fresh === 'all') nodes.forEach((node, index) => {
    node.classList.add('arriving')
    node.style.animationDelay = `${index * 90}ms`
  })
  else if (fresh) {
    const node = nodes.find(node => node.dataset.id === fresh.id)
    node.classList.add('fresh')
    const { top, bottom } = node.getBoundingClientRect()
    if (top < 90 || bottom > innerHeight) node.scrollIntoView({ block: 'center', behavior: smooth })
  }
}

function drawChanges() {
  $('#changes').replaceChildren(...sample.changes.map(([text], index) => {
    const ask = button('change', icon('plus'), text)
    ask.disabled = !!pending || version.applied.includes(index)
    ask.onclick = () => run('Updating the form…', () => {
      previous = version
      version = { form: structuredClone(version.form), applied: [...version.applied, index] }
      drawDraft(sample.changes[index][1](version.form))
    })
    return ask
  }))
  $('#undo-change').disabled = !!pending || !previous
  $('#handoff').disabled = $('#generate').disabled = !!pending
}

/** Pauses the way a request would, then shows the prepared result. */
function run(message, finish) {
  clearTimeout(pending)
  const status = $('#generate span')
  $('#draft').setAttribute('aria-busy', 'true')
  status.textContent = message
  pending = setTimeout(() => {
    pending = undefined
    $('#draft').removeAttribute('aria-busy')
    status.textContent = 'Generate a new draft'
    finish()
    drawChanges()
  }, 900)
  drawChanges()
}

function generate() {
  previous = undefined
  version = { form: sample.form(), applied: [] }
  drawDraft('all')
}

const sampleButtons = samples.map(option => {
  const pick = button('chip', icon(option.icon), option.name)
  pick.onclick = () => {
    sample = option
    press(sampleButtons, pick)
    $('#prompt').textContent = option.prompt
    version = { form: option.form(), applied: [] }
    run('Building your form…', generate)
  }
  return pick
})
$('#samples').append(...sampleButtons)
$('#generate').onclick = () => run('Building your form…', generate)
$('#undo-change').onclick = () => {
  version = previous
  previous = undefined
  drawDraft()
  drawChanges()
}
$('#handoff').onclick = () => {
  form = structuredClone(version.form)
  drawFitting()
  $('.try').scrollIntoView()
}

/* Styles */

const moodNames = { all: 'All', clean: 'Clean', colorful: 'Colorful', bold: 'Bold', dark: 'Dark', photos: 'Photos' }
const moods = Object.fromEntries(Object.entries(styleMoods).map(([mood, ids]) => [mood, ids.filter(isFormStyle)]))
// Deal one from each mood in turn, so the first row already shows the range.
const longest = Math.max(...Object.values(moods).map(ids => ids.length))
moods.all = Array.from({ length: longest }, (_, index) => Object.values(moods).map(ids => ids[index])).flat().filter(Boolean)

const firstTiles = 12
let style = 'citrus'
let form = draft('Order a custom cake', 'Tell us what you’re celebrating and we’ll reply with a price.', [
  ['select', { label: 'Flavor', options: ['Lemon', 'Chocolate', 'Carrot', 'Pistachio'] }],
  ['full-name', { required: true }],
  ['email-input', { required: true }],
  ['datetime-picker', { label: 'When do you need it?', required: true }],
])
let mood = 'all'
let everything = false

function drawFitting() {
  const page = element('div', pageClass(style) + ' page')
  const show = () => page.replaceChildren(drawForm(form, style, answers => {
    addResponse(form, answers)
    const see = element('a', 'tf-button', 'Read the response')
    see.href = '#answers'
    thank(page, form, style, show, see)
  }))
  show()
  $('#fitting').replaceChildren(page)
}

function drawStyleName() {
  $('#style-name').replaceChildren(element('strong', '', formStyles[style].name), ` ${formStyles[style].description}.`)
}

/** A whole page drawn at 760 pixels wide, which the stylesheet scales down. */
function drawTile(id) {
  const sheet = element('div', sheetClass(id), drawHeader({ title: 'Get in touch' }, id, 'miniature'),
    element('div', 'tf-label', 'Name'), element('div', 'tf-input', 'Your name'),
    element('div', 'tf-label', 'Email'), element('div', 'tf-input', 'you@example.com'),
    element('div', 'tf-button', 'Submit'))
  const page = element('div', pageClass(id) + ' page', sheet)
  const miniature = element('div', 'miniature', page)
  miniature.setAttribute('aria-hidden', 'true')
  const pick = button('', formStyles[id].name)
  pick.setAttribute('aria-pressed', id === style)
  pick.onclick = () => {
    style = id
    press(document.querySelectorAll('#rack button'), pick)
    drawFitting()
    drawStyleName()
  }
  return element('div', 'tile', miniature, pick)
}

function drawRack() {
  const ids = moods[mood]
  $('#rack').replaceChildren(...(everything ? ids : ids.slice(0, firstTiles)).map(drawTile))
  $('#more').hidden = everything || ids.length <= firstTiles
  $('#more').textContent = `Show all ${ids.length}`
}

const filters = Object.entries(moodNames).map(([key, name]) => {
  const option = button('chip', name, element('small', '', String(moods[key].length)))
  option.onclick = () => {
    mood = key
    everything = false
    press(filters, option)
    drawRack()
  }
  return option
})
$('#filters').append(...filters)
$('#more').onclick = () => {
  everything = true
  drawRack()
  document.querySelectorAll('#rack button')[firstTiles].focus({ preventScroll: true })
}
press(filters, filters[0])
drawRack()
drawStyleName()

/* Responses */

const responses = [
  ['Mia Brooks', 'Order a custom cake', 'Today at 9:42 AM', [
    ['Name', 'Mia Brooks'], ['Email', 'mia@example.com'], ['When do you need it?', 'Saturday'], ['Flavor', 'Lemon']]],
  ['Leo Chen', 'How was your visit?', 'Yesterday at 4:15 PM', [
    ['Rate your visit', '5 / 5'], ['Which service did you use?', 'An event'], ['What’s one thing we could improve?', 'Run the bread class on weekday evenings too.'], ['Email', 'leo@example.com']]],
  ['ava@example.com', 'Friday, sorted', 'Monday at 8:03 AM', [['Email', 'ava@example.com']]],
]

function showResponse(response, row) {
  const [, title, time, answers] = response
  press(document.querySelectorAll('#responses button'), row)
  $('#response').replaceChildren(element('article', 'arriving',
    element('p', 'to', time), element('h4', '', title || 'Untitled form'),
    element('dl', '', ...answers.map(([question, answer]) =>
      element('div', '', element('dt', '', question), element('dd', answer ? '' : 'blank', answer || 'Not answered'))))))
}

function drawResponses() {
  const rows = responses.map(response => {
    const row = button('example', element('span', '', response[0], element('small', '', response[1] || 'Untitled form')))
    row.onclick = () => showResponse(response, row)
    return row
  })
  $('#responses').replaceChildren(...rows)
  showResponse(responses[0], rows[0])
}

function addResponse({ title }, answers) {
  const answer = type => answers.find(([field, value]) => field.type === type && value)?.[1]
  responses.unshift([answer('full-name') ?? answer('email-input') ?? 'You', title, 'Just now', answers.map(([field, value]) => [field.label, value])])
  responses.length = Math.min(responses.length, 4)
  drawResponses()
}
drawResponses()

QRCode.toCanvas($('#qr'), location.origin + location.pathname, { width: 440, margin: 2, color: { dark: '#14151c' } })

drawFitting()
sampleButtons[0].click()
