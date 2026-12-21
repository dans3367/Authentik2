const features = {
  newsletters: {
    description: 'Write an update, choose a list, and schedule it for the right time.',
    examples: [
      ['Saturday at the bakery', 'Weekend regulars', 'Sent', 'Our strawberry tarts are back for the season. Come by on Saturday for the first batch, fresh from the oven at 9.'],
      ['A first look at our fall menu', 'All subscribers', 'Scheduled', 'Apple turnovers, pear cake, and a new maple latte land on Monday. Which one should we save you?'],
      ['Bake sourdough with us', 'Workshop list', 'Draft', 'Our next bread class starts with a jar of starter and ends with a loaf you can take home. Bring an apron!'],
    ],
  },
  contacts: {
    description: 'Group customers by what they care about, from weekend specials to baking classes.',
    examples: [
      ['Mia Brooks', 'mia@example.com', 'Weekend regulars', 'Mia joined at the bakery counter. She gets the Saturday specials and a pastry on her birthday.'],
      ['Leo Chen', 'leo@example.com', 'Workshop list', 'Leo signed up for bread classes through the booking page. His next class is Sourdough basics.'],
      ['Ava Green', 'ava@example.com', 'All subscribers', 'Ava joined through the newsletter form. Her last email was our fall menu preview.'],
    ],
  },
  birthdays: {
    description: 'Write a personal birthday greeting once. Send it automatically on each customer’s birthday.',
    examples: [
      ['A free pastry for Mia', 'Mia Brooks · Today', 'Sent', 'Happy birthday, Mia! Pick out a pastry on us this week. Just show this message at the counter.'],
      ['Coffee on the house', 'Leo Chen · Tomorrow', 'Scheduled', 'Happy birthday, Leo! Your next coffee is on us. Drop by any morning this week.'],
      ['A wish from the team', 'Ava Green · Friday', 'Scheduled', 'Wishing you a wonderful birthday, Ava! Thanks for making us part of your mornings.'],
    ],
  },
  appointments: {
    description: 'Share a booking link so customers can pick an open time. See who’s coming in next.',
    examples: [
      ['Cake tasting', 'Mia Brooks · 30 min', '9:00 AM', 'Mia is coming in to choose flavors for a wedding cake. She’d like to try lemon and pistachio.'],
      ['Sourdough basics', 'Leo Chen · 90 min', '11:00 AM', 'Leo booked a spot in the bread workshop. Set aside a starter jar and a proofing basket.'],
      ['Catering consultation', 'Ava Green · 45 min', '2:30 PM', 'Ava is planning a breakfast for 24 guests. Bring the seasonal menu and delivery schedule.'],
    ],
  },
}

const $ = selector => document.querySelector(selector)
const tabs = [...document.querySelectorAll('[role=tab]')]
const dialog = $('dialog')
const editor = $('#editor')

function showPreview(title, text, editable = false) {
  $('#dialog-title').textContent = title
  $('#detail p').textContent = text
  $('#edit').hidden = !editable
  editor.hidden = true
  $('#detail').hidden = false
  if (!dialog.open) dialog.showModal()
  else $('.close').focus()
}

function compose() {
  $('#dialog-title').textContent = 'New newsletter'
  $('#detail').hidden = true
  editor.hidden = false
  if (!dialog.open) dialog.showModal()
  $('input').focus()
}

$('#compose').onclick = $('#edit').onclick = compose
editor.onsubmit = event => {
  event.preventDefault()
  showPreview($('input').value, $('textarea').value, true)
}
$('.close').onclick = () => dialog.close()
dialog.onclick = event => {
  if (event.target !== dialog) return
  const { left, right, top, bottom } = dialog.getBoundingClientRect()
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close()
}

function selectFeature(tab) {
  const { description, examples } = features[tab.id]
  for (const button of tabs) {
    button.setAttribute('aria-selected', button === tab)
    button.tabIndex = button === tab ? 0 : -1
  }
  $('#preview').setAttribute('aria-labelledby', tab.id)
  $('.toolbar h2').replaceChildren(tab.querySelector('svg').cloneNode(true), tab.textContent)
  $('#compose').hidden = tab.id !== 'newsletters'
  $('#description').textContent = description
  $('#examples').replaceChildren(...examples.map(([title, subtitle, status, body]) => {
    const row = document.createElement('button')
    row.className = 'example'
    row.innerHTML = '<span><small></small></span><span class="badge"></span><svg aria-hidden="true"><use href="#arrow"/></svg>'
    row.firstChild.prepend(title)
    row.querySelector('small').textContent = subtitle
    row.querySelector('.badge').textContent = status
    row.onclick = () => showPreview(title, body)
    return row
  }))
}

tabs.forEach((tab, index) => {
  tab.onclick = () => selectFeature(tab)
  tab.onkeydown = event => {
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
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

const menu = $('.menu')
const nav = $('nav')
function closeMenus() {
  menu.setAttribute('aria-expanded', 'false')
  nav.querySelectorAll('details').forEach(dropdown => dropdown.open = false)
}
menu.onclick = () => {
  if (menu.getAttribute('aria-expanded') === 'true') closeMenus()
  else menu.setAttribute('aria-expanded', 'true')
}
document.addEventListener('click', event => {
  const link = event.target.closest('a')
  if (link || !event.target.closest('header')) closeMenus()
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
  if (!event.target.closest('header')) closeMenus()
  nav.querySelectorAll('details[open]').forEach(dropdown => {
    if (!dropdown.contains(event.target)) dropdown.open = false
  })
})
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return
  const dropdown = $('nav details[open]')
  if (dropdown) {
    dropdown.open = false
    dropdown.querySelector('summary').focus()
  } else if (menu.getAttribute('aria-expanded') === 'true') {
    closeMenus()
    menu.focus()
  }
})
