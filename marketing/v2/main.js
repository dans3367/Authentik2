import pastries from './assets/pastries.webp'
import zippy from './assets/zippy.webp'

// Example fields: title, subtitle, status, body, then what only that feature shows.
const features = {
  newsletters: {
    description: 'Write an update, choose a list, and schedule it for the right time.',
    totals: [['214', 'subscribers'], ['3', 'lists']],
    examples: [
      ['Saturday at the bakery', 'Weekend regulars', 'Sent', 'Our strawberry tarts are back for the season. Come by on Saturday for the first batch, fresh from the oven at 9.', 'Sent to 82 people. 51 opened it.'],
      ['A first look at our fall menu', 'All subscribers', 'Scheduled', 'Apple turnovers, pear cake, and a new maple latte land on Monday. Which one should we save you?', 'Goes out Monday at 8:00 AM.'],
      ['Bake sourdough with us', 'Workshop list', 'Draft', 'Our next bread class starts with a jar of starter and ends with a loaf you can take home. Bring an apron!', 'Not scheduled yet.'],
    ],
  },
  contacts: {
    description: 'Group customers by what they care about, from weekend specials to baking classes.',
    totals: [['214', 'contacts'], ['12', 'new this month']],
    examples: [
      ['Mia Brooks', 'mia@example.com', 'Weekend regulars', 'Saturday specials and a pastry on her birthday.', [['Today', 'Birthday email sent'], ['Saturday', 'Opened “Saturday at the bakery”'], ['In May', 'Joined at the bakery counter']]],
      ['Leo Chen', 'leo@example.com', 'Workshop list', 'Comes in for bread classes.', [['Tomorrow', 'Birthday email scheduled'], ['Today', 'Sourdough basics at 11:00 AM'], ['Last week', 'Booked through the booking page']]],
      ['Ava Green', 'ava@example.com', 'All subscribers', 'Planning a breakfast for 24 guests.', [['Monday', 'Fall menu newsletter scheduled'], ['Today', 'Catering consultation at 2:30 PM'], ['In June', 'Joined through the newsletter form']]],
    ],
  },
  birthdays: {
    description: 'Write a personal birthday greeting once. Send it automatically on each customer’s birthday.',
    totals: [['3', 'this week'], ['17', 'this month']],
    examples: [
      ['A free pastry for Mia', 'Mia Brooks · Today', 'Sent', 'Happy birthday, Mia! Pick out a pastry on us this week. Just show this message at the counter.'],
      ['Coffee on the house', 'Leo Chen · Tomorrow', 'Scheduled', 'Happy birthday, Leo! Your next coffee is on us. Drop by any morning this week.'],
      ['A wish from the team', 'Ava Green · Friday', 'Scheduled', 'Wishing you a wonderful birthday, Ava! Thanks for making us part of your mornings.'],
    ],
  },
  appointments: {
    description: 'Share a booking link so customers can pick an open time. See who’s coming in next.',
    totals: [['3', 'today'], ['11', 'this week']],
    // The last two fields are the start and length in hours.
    examples: [
      ['Cake tasting', 'Mia Brooks · 30 min', '9:00 AM', 'Wedding cake flavors. Mia would like to try lemon and pistachio.', 9, .5],
      ['Sourdough basics', 'Leo Chen · 90 min', '11:00 AM', 'Bread workshop. Set aside a starter jar and a proofing basket for Leo.', 11, 1.5],
      ['Catering consultation', 'Ava Green · 45 min', '2:30 PM', 'Breakfast for 24 guests. Bring Ava the seasonal menu and delivery schedule.', 14.5, .75],
    ],
  },
}

const $ = selector => document.querySelector(selector)
const tabs = [...document.querySelectorAll('[role=tab]')]
const editor = $('#editor')
const [subject, message] = [$('#editor input'), $('#editor textarea')]
let current = tabs[0]
const navLinks = [...document.querySelectorAll('nav a[href^="#"]')]
let section

// Every value goes in as text, so typed drafts are never parsed as markup.
function element(tag, className, ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children)
  return node
}

function picture(src) {
  const image = element('img')
  image.src = src
  image.alt = ''
  return image
}

const [opens, closes] = [9, 16]
const clock = hour => `${(hour + 11) % 12 + 1} ${hour < 12 ? 'AM' : 'PM'}`

function schedule(selected) {
  const day = element('div', 'day')
  day.style.setProperty('--hours', closes - opens)
  for (let hour = opens; hour < closes; hour++) day.append(element('span', 'hour', clock(hour)))
  for (const [title, , , , start, length] of features.appointments.examples) {
    const slot = element('span', title === selected ? 'slot selected' : 'slot', title)
    slot.style.setProperty('--start', start - opens)
    slot.style.setProperty('--length', length)
    day.append(slot)
  }
  return day
}

const previews = {
  newsletters([title, list, , body, note]) {
    return element('article', 'email',
      element('p', 'to', element('b', '', 'The bakery'), ` to ${list}`),
      picture(pastries),
      element('h4', '', title),
      element('p', 'body', body),
      element('p', 'note', note),
    )
  },
  contacts([name, email, list, body, history]) {
    return element('article', 'contact',
      element('header', '',
        element('span', 'avatar', name.split(' ').map(word => word[0]).join('')),
        element('div', '', element('h4', '', name), element('p', 'to', email)),
      ),
      element('span', 'badge', list),
      element('p', 'body', body),
      element('ol', '', ...history.map(([when, what]) => element('li', '', element('small', '', when), what))),
    )
  },
  birthdays([title, , , body]) {
    return element('article', 'card', picture(zippy), element('h4', '', title), element('p', 'body', body))
  },
  appointments([title, guest, time, body]) {
    return element('article', 'booking',
      schedule(title),
      element('h4', '', title),
      element('p', 'to', `${time} · ${guest}`),
      element('p', 'body', body),
    )
  },
}

function showExample(example, typing = false) {
  const preview = previews[current.id](example)
  if (!typing) preview.classList.add('arriving')
  $('#detail').replaceChildren(preview)
  const { examples } = features[current.id]
  document.querySelectorAll('.example').forEach((row, index) => {
    row.setAttribute('aria-pressed', examples[index] === example)
  })
}

function setComposing(composing) {
  editor.hidden = !composing
  $('#examples').hidden = $('#description').hidden = $('#totals').hidden = composing
  $('#compose').hidden = composing || current.id !== 'newsletters'
  $('#feature').textContent = composing ? 'New newsletter' : current.textContent
}

const draft = () => [subject.value, 'All subscribers', 'Draft', message.value, 'Not scheduled yet.']

$('#compose').onclick = () => {
  setComposing(true)
  showExample(draft())
  subject.focus()
}
editor.oninput = () => showExample(draft(), true)
editor.onsubmit = event => {
  event.preventDefault()
  features.newsletters.examples = [draft(), ...features.newsletters.examples].slice(0, 4)
  selectFeature(current)
  $('.example').focus()
}
$('#cancel').onclick = () => {
  selectFeature(current)
  $('#compose').focus()
}

// Three links share the tour, so the open tab decides which one is current.
function markCurrent() {
  for (const link of navLinks) {
    const { tab } = link.dataset
    if (link.hash === section && (!tab || tab === current.id)) link.setAttribute('aria-current', 'true')
    else link.removeAttribute('aria-current')
  }
}

function selectFeature(tab) {
  current = tab
  markCurrent()
  const { description, totals, examples } = features[tab.id]
  for (const button of tabs) {
    button.setAttribute('aria-selected', button === tab)
    button.tabIndex = button === tab ? 0 : -1
  }
  $('#preview').setAttribute('aria-labelledby', tab.id)
  $('#description').textContent = description
  setComposing(false)
  $('#totals').replaceChildren(...totals.map(([figure, label]) =>
    element('div', '', element('dt', '', label), element('dd', '', figure))))
  $('#examples').replaceChildren(...examples.map(example => {
    const [title, subtitle, status] = example
    const badge = element('span', 'badge', status)
    badge.dataset.status = status
    const row = element('button', 'example', element('span', '', title, element('small', '', subtitle)), badge)
    row.type = 'button'
    row.onclick = () => {
      showExample(example)
      // On a phone the preview sits below the list.
      $('#detail').scrollIntoView({ block: 'nearest' })
    }
    return row
  }))
  showExample(examples[0])
}

tabs.forEach((tab, index) => {
  tab.onclick = () => selectFeature(tab)
  tab.onkeydown = event => {
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowUp: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      ArrowDown: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    selectFeature(tabs[next])
    tabs[next].focus()
  }
})
selectFeature(tabs[0])

const visitIdeas = document.querySelectorAll('.visit-ideas button')
for (const idea of visitIdeas) {
  idea.onclick = () => {
    for (const option of visitIdeas) {
      option.setAttribute('aria-pressed', option === idea)
      document.getElementById(option.getAttribute('aria-controls')).hidden = option !== idea
    }
  }
}

const picker = $('#picker')
const plans = [...document.querySelectorAll('[data-plan]')]
const number = new Intl.NumberFormat('en-US')

function recommendPlan() {
  const customers = Number(picker.customers.value)
  const sends = Number(picker.sends.value)
  // Each customer has one birthday a year.
  const emails = sends ? customers * sends : Math.ceil(customers / 12)
  const fit = sends
    ? plans.find(plan => plan.dataset.plan !== 'Light' && emails <= plan.dataset.emails)
    : plans[0]
  $('#customer-count').textContent = number.format(customers)
  const total = `${sends ? '' : 'About '}${number.format(emails)} emails a month.`
  $('#verdict').replaceChildren(element('strong', '', total), fit
    ? ` ${fit.dataset.plan} covers it.`
    : ' That’s more than Pro includes. Try a smaller list or fewer newsletters.')
  for (const plan of plans) plan.toggleAttribute('data-fits', plan === fit)
}
picker.oninput = recommendPlan
picker.onsubmit = event => event.preventDefault()
recommendPlan()

const cycles = picker.querySelectorAll('[data-cycle]')
for (const button of cycles) {
  button.onclick = () => {
    const yearly = button.dataset.cycle === 'year'
    for (const option of cycles) option.setAttribute('aria-pressed', option === button)
    for (const plan of plans) {
      const { month, year } = plan.dataset
      const price = yearly ? year / 12 : Number(month)
      plan.querySelector('.price strong').textContent = '$' + (Number.isInteger(price) ? price : price.toFixed(2))
      plan.querySelector('.billed').textContent = yearly ? `Billed $${year.replace('.00', '')} a year` : 'Billed monthly'
    }
  }
}

const spy = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    const hash = '#' + target.id
    if (isIntersecting) section = hash
    else if (section === hash) section = undefined
  }
  markCurrent()
}, { rootMargin: '-45% 0px -50%' })
for (const hash of new Set(navLinks.map(link => link.hash))) spy.observe($(hash))

const menu = $('.menu')
const setMenu = open => menu.setAttribute('aria-expanded', open)
const menuOpen = () => menu.getAttribute('aria-expanded') === 'true'
menu.onclick = () => setMenu(!menuOpen())
document.addEventListener('click', event => {
  const link = event.target.closest('a')
  if (link || !event.target.closest('.bar')) setMenu(false)
  if (link?.dataset.tab && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
    event.preventDefault()
    const tab = document.getElementById(link.dataset.tab)
    selectFeature(tab)
    if (location.hash !== link.hash) history.pushState(null, '', link.hash)
    $('#tour').scrollIntoView()
    tab.focus({ preventScroll: true })
  }
})
document.addEventListener('focusin', event => {
  if (!event.target.closest('.bar')) setMenu(false)
})
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !menuOpen()) return
  setMenu(false)
  menu.focus()
})
