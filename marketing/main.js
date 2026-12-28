import { t, locale } from './i18n/locale.js'
import pastries from './assets/pastries.webp'
import zippy from './assets/zippy.webp'
import { element } from './common.js'

const statusLabels = {
  Sent: t('Sent', 'Enviado'),
  Draft: t('Draft', 'Borrador'),
  Scheduled: t('Scheduled', 'Programado'),
}

// Example fields: title, subtitle, status, body, then what only that feature shows.
const features = {
  newsletters: {
    description: t(
      'Write an update, choose a list, and schedule it for the right time.',
      'Escribe las novedades, elige una lista y programa el envío para el momento ideal.',
    ),
    totals: [
      ['214', t('subscribers', 'suscriptores')],
      ['3', t('lists', 'listas')],
    ],
    examples: [
      [
        t('Saturday at the bakery', 'El sábado en la panadería'),
        t('Weekend regulars', 'Clientes de fin de semana'),
        'Sent',
        t(
          'Our strawberry tarts are back for the season. Come by on Saturday for the first batch, fresh from the oven at 9.',
          'Vuelven las tartaletas de fresa de temporada. Pasa el sábado a las 9 para probar las primeras, recién salidas del horno.',
        ),
        t('Sent to 82 people. 51 opened it.', 'Enviado a 82 personas. Lo abrieron 51.'),
      ],
      [
        t('A first look at our fall menu', 'Un adelanto del menú de otoño'),
        t('All subscribers', 'Todos los suscriptores'),
        'Scheduled',
        t(
          'Apple turnovers, pear cake, and a new maple latte land on Monday. Which one should we save you?',
          'El lunes llegan las empanadas de manzana, el pastel de pera y un nuevo café con jarabe de arce. ¿Qué te reservamos?',
        ),
        t('Goes out Monday at 8:00 AM.', 'Se enviará el lunes a las 8:00 a. m.'),
      ],
      [
        t('Bake sourdough with us', 'Haz pan de masa madre con nosotros'),
        t('Workshop list', 'Lista del taller'),
        'Draft',
        t(
          'Our next bread class starts with a jar of starter and ends with a loaf you can take home. Bring an apron!',
          'Nuestra próxima clase empieza con un frasco de masa madre y termina con un pan para llevar a casa. ¡Trae un delantal!',
        ),
        t('Not scheduled yet.', 'Sin programar.'),
      ],
    ],
  },
  contacts: {
    description: t(
      'Group customers by what they care about, from weekend specials to baking classes.',
      'Agrupa a tus clientes por intereses, desde ofertas de fin de semana hasta clases de panadería.',
    ),
    totals: [
      ['214', t('contacts', 'contactos')],
      ['12', t('new this month', 'nuevos este mes')],
    ],
    examples: [
      [
        'Mia Brooks',
        'mia@example.com',
        t('Weekend regulars', 'Clientes de fin de semana'),
        t('Saturday specials and a pastry on her birthday.', 'Ofertas del sábado y un dulce por su cumpleaños.'),
        [
          [t('Today', 'Hoy'), t('Birthday email sent', 'Correo de cumpleaños enviado')],
          [t('Saturday', 'Sábado'), t('Opened “Saturday at the bakery”', 'Abrió «El sábado en la panadería»')],
          [t('In May', 'En mayo'), t('Joined at the bakery counter', 'Se registró en el mostrador de la panadería')],
        ],
      ],
      [
        'Leo Chen',
        'leo@example.com',
        t('Workshop list', 'Lista del taller'),
        t('Comes in for bread classes.', 'Viene a clases de pan.'),
        [
          [t('Tomorrow', 'Mañana'), t('Birthday email scheduled', 'Correo de cumpleaños programado')],
          [t('Today', 'Hoy'), t('Sourdough basics at 11:00 AM', 'Iniciación a la masa madre a las 11:00 a. m.')],
          [t('Last week', 'La semana pasada'), t('Booked through the booking page', 'Reservó en la página de reservas')],
        ],
      ],
      [
        'Ava Green',
        'ava@example.com',
        t('All subscribers', 'Todos los suscriptores'),
        t('Planning a breakfast for 24 guests.', 'Prepara un desayuno para 24 personas.'),
        [
          [t('Monday', 'Lunes'), t('Fall menu newsletter scheduled', 'Boletín del menú de otoño programado')],
          [t('Today', 'Hoy'), t('Catering consultation at 2:30 PM', 'Consulta de catering a las 2:30 p. m.')],
          [t('In June', 'En junio'), t('Joined through the newsletter form', 'Se registró con el formulario del boletín')],
        ],
      ],
    ],
  },
  birthdays: {
    description: t(
      'Write a personal birthday greeting once. Send it automatically on each customer’s birthday.',
      'Escribe una felicitación personal una vez. Envíala automáticamente el día del cumpleaños de cada cliente.',
    ),
    totals: [
      ['3', t('this week', 'esta semana')],
      ['17', t('this month', 'este mes')],
    ],
    examples: [
      [
        t('A free pastry for Mia', 'Un dulce gratis para Mia'),
        t('Mia Brooks · Today', 'Mia Brooks · Hoy'),
        'Sent',
        t(
          'Happy birthday, Mia! Pick out a pastry on us this week. Just show this message at the counter.',
          '¡Feliz cumpleaños, Mia! Esta semana te invitamos a un dulce. Solo tienes que mostrar este mensaje en el mostrador.',
        ),
      ],
      [
        t('Coffee on the house', 'Un café de regalo'),
        t('Leo Chen · Tomorrow', 'Leo Chen · Mañana'),
        'Scheduled',
        t(
          'Happy birthday, Leo! Your next coffee is on us. Drop by any morning this week.',
          '¡Feliz cumpleaños, Leo! Te invitamos a tu próximo café. Pasa cualquier mañana de esta semana.',
        ),
      ],
      [
        t('A wish from the team', 'Un saludo del equipo'),
        t('Ava Green · Friday', 'Ava Green · Viernes'),
        'Scheduled',
        t(
          'Wishing you a wonderful birthday, Ava! Thanks for making us part of your mornings.',
          '¡Que tengas un cumpleaños maravilloso, Ava! Gracias por dejarnos ser parte de tus mañanas.',
        ),
      ],
    ],
  },
  appointments: {
    description: t(
      'Share a booking link so customers can pick an open time. See who’s coming in next.',
      'Comparte un enlace de reserva para que tus clientes elijan un horario libre. Consulta tus próximas citas.',
    ),
    totals: [
      ['3', t('today', 'hoy')],
      ['11', t('this week', 'esta semana')],
    ],
    // The last two fields are the start and length in hours.
    examples: [
      [
        t('Cake tasting', 'Degustación'),
        'Mia Brooks · 30 min',
        t('9:00 AM', '9:00 a. m.'),
        t(
          'Wedding cake flavors. Mia would like to try lemon and pistachio.',
          'Sabores para el pastel de bodas. Mia quiere probar limón y pistacho.',
        ),
        9,
        0.5,
      ],
      [
        t('Sourdough basics', 'Masa madre'),
        'Leo Chen · 90 min',
        t('11:00 AM', '11:00 a. m.'),
        t(
          'Bread workshop. Set aside a starter jar and a proofing basket for Leo.',
          'Taller de pan. Reserva un frasco de masa madre y una cesta de fermentación para Leo.',
        ),
        11,
        1.5,
      ],
      [
        t('Catering consultation', 'Consulta de catering'),
        'Ava Green · 45 min',
        t('2:30 PM', '2:30 p. m.'),
        t(
          'Breakfast for 24 guests. Bring Ava the seasonal menu and delivery schedule.',
          'Desayuno para 24 personas. Lleva a Ava el menú de temporada y los horarios de entrega.',
        ),
        14.5,
        0.75,
      ],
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

function picture(src) {
  const image = element('img')
  image.src = src
  image.alt = ''
  return image
}

const [opens, closes] = [9, 16]
const clock = hour => (locale === 'es-US' ? `${hour}:00` : `${((hour + 11) % 12) + 1} ${hour < 12 ? 'AM' : 'PM'}`)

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
    return element(
      'article',
      'email',
      element('p', 'to', element('b', '', t('The bakery', 'La panadería')), t(' to ', ' para ') + list),
      picture(pastries),
      element('h4', '', title),
      element('p', 'body', body),
      element('p', 'note', note),
    )
  },
  contacts([name, email, list, body, history]) {
    return element(
      'article',
      'contact',
      element(
        'header',
        '',
        element(
          'span',
          'avatar',
          name
            .split(' ')
            .map(word => word[0])
            .join(''),
        ),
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
    return element(
      'article',
      'booking',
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
  $('#feature').textContent = composing ? t('New newsletter', 'Nuevo boletín') : current.textContent
}

const draft = () => [
  subject.value,
  t('All subscribers', 'Todos los suscriptores'),
  'Draft',
  message.value,
  t('Not scheduled yet.', 'Sin programar.'),
]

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

// Two links share the tour, so the open tab decides which one is current.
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
  $('#totals').replaceChildren(
    ...totals.map(([figure, label]) => element('div', '', element('dt', '', label), element('dd', '', figure))),
  )
  $('#examples').replaceChildren(
    ...examples.map(example => {
      const [title, subtitle, status] = example
      const badge = element('span', 'badge', statusLabels[status] ?? status)
      badge.dataset.status = status
      const row = element('button', 'example', element('span', '', title, element('small', '', subtitle)), badge)
      row.type = 'button'
      row.onclick = () => {
        showExample(example)
        // On a phone the preview sits below the list.
        $('#detail').scrollIntoView({ block: 'nearest' })
      }
      return row
    }),
  )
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
// Other pages link to a tab with ?show=appointments#tour.
const shown = new URLSearchParams(location.search).get('show')
selectFeature(tabs.find(tab => tab.id === shown) ?? tabs[0])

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
const number = new Intl.NumberFormat(locale)

function recommendPlan() {
  const customers = Number(picker.customers.value)
  const sends = Number(picker.sends.value)
  // Each customer has one birthday a year.
  const emails = sends ? customers * sends : Math.ceil(customers / 12)
  const fit = sends ? plans.find(plan => plan.dataset.plan !== 'Light' && emails <= plan.dataset.emails) : plans[0]
  $('#customer-count').textContent = number.format(customers)
  const total = `${sends ? '' : t('About ', 'Aprox. ')}${number.format(emails)}${t(' emails a month.', ' correos al mes.')}`
  $('#verdict').replaceChildren(
    element('strong', '', total),
    fit
      ? t(` ${fit.dataset.plan} covers it.`, ` El plan ${fit.dataset.plan} es suficiente.`)
      : t(
          ' That’s more than Pro includes. Try a smaller list or fewer newsletters.',
          ' Supera el límite de Pro. Prueba con una lista más pequeña o menos boletines.',
        ),
  )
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
      const annual = year.replace('.00', '')
      plan.querySelector('.billed').textContent = yearly
        ? t(`Billed $${annual} a year`, `Pago anual de $${annual}`)
        : t('Billed monthly', 'Facturación mensual')
    }
  }
}

const spy = new IntersectionObserver(
  entries => {
    for (const { target, isIntersecting } of entries) {
      const hash = '#' + target.id
      if (isIntersecting) section = hash
      else if (section === hash) section = undefined
    }
    markCurrent()
  },
  { rootMargin: '-45% 0px -50%' },
)
for (const hash of new Set(navLinks.map(link => link.hash))) spy.observe($(hash))

document.addEventListener('click', event => {
  const link = event.target.closest('a')
  if (link?.dataset.tab && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
    event.preventDefault()
    const tab = document.getElementById(link.dataset.tab)
    selectFeature(tab)
    if (location.hash !== link.hash) history.pushState(null, '', link.hash)
    $('#tour').scrollIntoView()
    tab.focus({ preventScroll: true })
  }
})
