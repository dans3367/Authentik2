import { t } from '../i18n/locale.js'
import QRCode from 'qrcode'
import buildPoster from '../assets/form-build-tall.webp'
import stylesPoster from '../assets/form-styles-tall.webp'
import buildPosterEs from '../assets/es/form-build-tall.webp'
import stylesPosterEs from '../assets/es/form-styles-tall.webp'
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
function thank(page, form, style, again) {
  const back = button('tf-button', t('Fill it in again', 'Volver a completar'))
  back.onclick = again
  const sheet = element(
    'div',
    sheetClass(style) + ' thanks',
    drawHeader(
      {
        title: t('Thank you!', '¡Gracias!'),
        description: t(`Your answers to “${form.title}” are in.`, `Recibimos tus respuestas a «${form.title}».`),
      },
      style,
      'once',
    ),
    back,
  )
  sheet.tabIndex = -1
  page.replaceChildren(sheet)
  sheet.focus({ preventScroll: true })
}

/* Opening: the same page, dressed for different shops */

const shops = [
  [
    t('Bakery', 'Panadería'),
    'fresh-bread',
    draft(
      t('Order a custom cake', 'Pide un pastel a tu gusto'),
      t('Tell us what you’d like and we’ll reply with a price.', 'Cuéntanos qué te gustaría y te enviaremos el precio.'),
      [
        ['full-name', { required: true }],
        ['email-input', { required: true }],
        [
          'select',
          {
            label: t('Flavor', 'Sabor'),
            options: [t('Lemon', 'Limón'), 'Chocolate', t('Carrot', 'Zanahoria'), t('Pistachio', 'Pistacho')],
          },
        ],
      ],
    ),
  ],
  [
    t('Newsletter', 'Boletín'),
    'fox-post',
    {
      ...draft(
        t('The Sunday Post', 'El correo del domingo'),
        t(
          'A new trail, a cabin worth the hike, and a story from the mountains. In your inbox every Sunday.',
          'Una ruta nueva, una cabaña que vale la caminata y una historia de montaña. En tu correo cada domingo.',
        ),
        [['email-input', { label: t('Email address', 'Correo electrónico'), required: true }]],
      ),
      button: t('Subscribe for free', 'Suscribirme gratis'),
    },
  ],
  [
    t('Dive club', 'Club de buceo'),
    'moon-jelly',
    {
      ...draft(
        t('The Night Dive', 'Buceo nocturno'),
        t(
          'Meet a creature of the deep every Friday, with field notes and photos from our divers.',
          'Cada viernes conoce una criatura de las profundidades con fotos y notas de nuestros buzos.',
        ),
        [['email-input', { label: t('Email address', 'Correo electrónico'), required: true }]],
      ),
      button: t('Subscribe for free', 'Suscribirme gratis'),
    },
  ],
  [
    t('Travel', 'Viajes'),
    'balloon-voyage',
    {
      ...draft(
        t('Sunrise Flights', 'Vuelos al amanecer'),
        t(
          'Float above the valleys of Cappadocia. Pick a morning and we’ll email you the available flights.',
          'Sobrevuela los valles de Capadocia. Elige una mañana y te enviaremos por correo los vuelos disponibles.',
        ),
        [
          ['datetime-picker', { label: t('Preferred flight date', 'Fecha de vuelo preferida'), required: true }],
          ['email-input', { label: t('Email address', 'Correo electrónico'), required: true }],
        ],
      ),
      button: t('Check availability', 'Consultar disponibilidad'),
    },
  ],
  [
    t('Kids', 'Infantil'),
    'dream-dragon',
    {
      ...draft(
        t('Pajama Storytime', 'Cuentos en pijama'),
        t(
          'Bring a stuffed friend to the library this Friday at 6 pm. We’ll read a dragon story under the stars.',
          'Trae tu peluche a la biblioteca este viernes a las 6 de la tarde. Leeremos un cuento de dragones bajo las estrellas.',
        ),
        [
          [
            'select',
            { label: t('How many kids are coming?', '¿Cuántos niños vienen?'), options: ['1', '2', '3', '4'], required: true },
          ],
          ['email-input', { label: t('Parent or guardian email', 'Correo del padre, madre o tutor'), required: true }],
        ],
      ),
      button: t('Save our spot', 'Reservar lugares'),
    },
  ],
  [
    t('Rail trips', 'Viajes en tren'),
    'aurora-express',
    {
      ...draft(
        t('The Northern Line', 'La línea del norte'),
        t(
          'Ride through snowy peaks in a glass-roofed carriage. Choose a date and we’ll send you the night train schedule.',
          'Atraviesa picos nevados en un vagón con techo de cristal. Elige una fecha y te enviaremos los horarios del tren nocturno.',
        ),
        [
          ['datetime-picker', { label: t('Travel date', 'Fecha del viaje'), required: true }],
          ['email-input', { label: t('Email address', 'Correo electrónico'), required: true }],
        ],
      ),
      button: t('Send me the schedule', 'Enviarme los horarios'),
    },
  ],
  [
    t('Nature club', 'Club de naturaleza'),
    'puddle-jump',
    {
      ...draft(
        t('Little Explorers', 'Pequeños exploradores'),
        t(
          'Pull on your rain boots for a Saturday pond walk. We’ll look for ducklings and count frogs along the way.',
          'Ponte las botas de lluvia para el paseo del sábado junto al estanque. Buscaremos patitos y contaremos ranas.',
        ),
        [
          [
            'select',
            {
              label: t('How many little explorers?', '¿Cuántos exploradores vienen?'),
              options: ['1', '2', '3', '4'],
              required: true,
            },
          ],
          ['email-input', { label: t('Parent or guardian email', 'Correo del padre, madre o tutor'), required: true }],
        ],
      ),
      button: t('Join the walk', 'Unirme al paseo'),
    },
  ],
  [
    t('Cosmetics', 'Cosméticos'),
    'velvet-rouge',
    {
      ...draft(
        t('Find Your Shade', 'Encuentra tu tono'),
        t(
          'Choose a product and we’ll email you available times for a shade match at our makeup counter.',
          'Elige un producto y te enviaremos los horarios disponibles para probar tonos en nuestro mostrador de maquillaje.',
        ),
        [
          [
            'select',
            {
              label: t('What would you like to try?', '¿Qué te gustaría probar?'),
              options: [t('Lipstick', 'Labial'), t('Blush', 'Rubor'), t('Foundation', 'Base'), t('Concealer', 'Corrector')],
              required: true,
            },
          ],
          ['email-input', { label: t('Email address', 'Correo electrónico'), required: true }],
        ],
      ),
      button: t('Request a shade match', 'Solicitar una prueba'),
    },
  ],
  [
    t('Doctor’s office', 'Consultorio'),
    'kind-care',
    {
      ...draft(
        t('Request a Visit', 'Solicita una cita'),
        t(
          'Tell us which day works best. We’ll check availability and email you to confirm a time.',
          'Dinos qué día te conviene. Revisaremos la disponibilidad y te confirmaremos la hora por correo.',
        ),
        [
          ['datetime-picker', { label: t('Preferred date', 'Fecha preferida'), required: true }],
          ['email-input', { label: t('Email address', 'Correo electrónico'), required: true }],
        ],
      ),
      button: t('Send visit request', 'Solicitar cita'),
    },
  ],
  [
    t('Cake shop', 'Pastelería'),
    'cherry-on-top',
    {
      ...draft(
        t('Plan your cake', 'Elige tu pastel'),
        t(
          'Pick a flavor and a pickup date. We’ll email you a quote for your celebration.',
          'Elige un sabor y una fecha de recogida. Te enviaremos un presupuesto para tu celebración.',
        ),
        [
          [
            'select',
            {
              label: t('Cake flavor', 'Sabor del pastel'),
              options: [
                t('Strawberry vanilla', 'Fresa y vainilla'),
                t('Chocolate fudge', 'Chocolate intenso'),
                t('Lemon raspberry', 'Limón y frambuesa'),
                t('Red velvet', 'Terciopelo rojo'),
              ],
              required: true,
            },
          ],
          ['datetime-picker', { label: t('Pickup date', 'Fecha de recogida'), required: true }],
          ['email-input', { label: t('Email address', 'Correo electrónico'), required: true }],
        ],
      ),
      button: t('Request a quote', 'Pedir presupuesto'),
    },
  ],
  [
    t('Donut shop', 'Tienda de donas'),
    'donut-parade',
    {
      ...draft(
        t('Pick your dozen', 'Elige tu docena'),
        t(
          'Choose a box and a pickup date. We’ll email you to confirm your order.',
          'Elige una caja y una fecha de recogida. Te confirmaremos el pedido por correo.',
        ),
        [
          [
            'select',
            {
              label: t('Donut box', 'Caja de donas'),
              options: [
                t('Assorted dozen', 'Docena surtida'),
                t('Chocolate crunch', 'Chocolate crujiente'),
                t('Berry sprinkles', 'Frutos rojos'),
                t('Mint chip', 'Menta con chocolate'),
              ],
              required: true,
            },
          ],
          ['datetime-picker', { label: t('Pickup date', 'Fecha de recogida'), required: true }],
          ['email-input', { label: t('Email address', 'Correo electrónico'), required: true }],
        ],
      ),
      button: t('Reserve my dozen', 'Reservar mi docena'),
    },
  ],
  [
    t('Candy shop', 'Dulcería'),
    'candy-carnival',
    {
      ...draft(
        t('Candy club', 'Club de dulces'),
        t(
          'Get a heads-up when your favorite sweets hit the shelves, plus an invite to our monthly tasting.',
          'Te avisaremos cuando lleguen tus dulces favoritos y te invitaremos a nuestra degustación mensual.',
        ),
        [
          [
            'select',
            {
              label: t('Favorite candy', 'Dulce favorito'),
              options: [
                t('Sour gummies', 'Gomitas ácidas'),
                t('Fruit chews', 'Caramelos de fruta'),
                t('Lollipops', 'Paletas'),
                t('Chocolate truffles', 'Trufas de chocolate'),
              ],
              required: true,
            },
          ],
          ['email-input', { label: t('Email address', 'Correo electrónico'), required: true }],
        ],
      ),
      button: t('Join the club', 'Unirme al club'),
    },
  ],
  [
    t('Donut atelier', 'Donas artesanales'),
    'vanilla-drizzle',
    {
      ...draft(
        t('Design your box', 'Diseña tu caja'),
        t(
          'Choose a glaze for six handmade donuts. We’ll email you the next pickup times.',
          'Elige un glaseado para seis donas artesanales. Te enviaremos los próximos horarios de recogida.',
        ),
        [
          [
            'select',
            {
              label: t('Signature glaze', 'Glaseado especial'),
              options: [
                t('Dark chocolate and vanilla', 'Chocolate negro y vainilla'),
                t('Rose and raspberry', 'Rosa y frambuesa'),
                t('Pistachio cream', 'Crema de pistacho'),
              ],
              required: true,
            },
          ],
          ['email-input', { label: t('Email address', 'Correo electrónico'), required: true }],
        ],
      ),
      button: t('Send me pickup times', 'Enviarme los horarios'),
    },
  ],
  [
    t('Paint studio', 'Taller de pintura'),
    'true-colors',
    {
      ...draft(
        t('The Color Letter', 'La carta del color'),
        t(
          'One bold palette and the story behind it, mixed fresh in our studio every Friday.',
          'Una paleta atrevida y su historia, recién salidas de nuestro taller cada viernes.',
        ),
        [['email-input', { label: t('Email address', 'Correo electrónico'), required: true }]],
      ),
      button: t('Send me color', 'Quiero recibirla'),
    },
  ],
  [
    t('Pet groomer', 'Peluquería de mascotas'),
    'paws',
    draft(
      t('Tell us about your pet', 'Háblanos de tu mascota'),
      t('A few details before the first bath.', 'Algunos detalles antes del primer baño.'),
      [
        [
          'text-input',
          { label: t('Pet’s name', 'Nombre de tu mascota'), placeholder: t('Biscuit', 'Galleta'), required: true },
        ],
        [
          'radio',
          {
            label: t('How do they feel about baths?', '¿Le gustan los baños?'),
            options: [t('Loves them', 'Le encantan'), t('Puts up with them', 'Los tolera'), t('Hides', 'Se esconde')],
          },
        ],
        ['email-input', { label: t('Your email', 'Tu correo'), required: true }],
      ],
    ),
  ],
  [
    t('Barbershop', 'Barbería'),
    'barbershop',
    draft(
      t('New client card', 'Ficha de cliente nuevo'),
      t('So your first cut goes the way you want it.', 'Para que tu primer corte quede como quieres.'),
      [
        ['full-name', { required: true }],
        ['email-input', { required: true }],
        [
          'text-input',
          {
            label: t('What do you usually ask for?', '¿Qué corte sueles pedir?'),
            placeholder: t('Skin fade, scissors on top', 'Degradado y tijera arriba'),
          },
        ],
      ],
    ),
  ],
  [
    t('Record shop', 'Tienda de discos'),
    'record-club',
    draft(
      t('First pick of new vinyl', 'Elige primero los nuevos vinilos'),
      t('One email every Friday, before the crates go out.', 'Un correo cada viernes antes de sacar los discos a la venta.'),
      [['email-input', { required: true }]],
    ),
  ],
  [
    t('Restaurant', 'Restaurante'),
    'night-market',
    draft(
      t('How was dinner?', '¿Qué tal la cena?'),
      t(
        'It takes a minute, and the kitchen reads every one.',
        'Solo tardarás un minuto. El equipo de cocina lee todas las respuestas.',
      ),
      [
        ['rate-scale', { label: t('Your meal', 'Tu comida') }],
        ['textarea', { label: t('What should we cook more often?', '¿Qué deberíamos cocinar más a menudo?') }],
        ['email-input', { label: t('Email (optional)', 'Correo (opcional)') }],
      ],
    ),
  ],
  [
    t('Yoga studio', 'Estudio de yoga'),
    'sun-salute',
    draft(
      t('Join a morning class', 'Únete a una clase matutina'),
      t('New here? Tell us how much you’ve practiced.', '¿Es tu primera vez aquí? Cuéntanos cuánto has practicado.'),
      [
        ['full-name', { required: true }],
        ['email-input', { required: true }],
        [
          'select',
          {
            label: t('Experience', 'Experiencia'),
            options: [
              t('Never tried it', 'Nunca lo he probado'),
              t('A few classes', 'Algunas clases'),
              t('I practice weekly', 'Practico cada semana'),
            ],
          },
        ],
      ],
    ),
  ],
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
    toggle.setAttribute('aria-label', video.paused ? t('Play video', 'Reproducir video') : t('Pause video', 'Pausar video'))
    toggle.replaceChildren(icon(video.paused ? 'play' : 'pause'))
  }
  toggle.onclick = () => {
    wanted = video.paused
    if (wanted) play()
    else video.pause()
  }
  new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) video.pause()
      else if (wanted) play()
    },
    { threshold: 0.35 },
  ).observe(video)
}
setUpClip($('#build .ad'), t(buildPoster, buildPosterEs))
setUpClip($('#styles .ad'), t(stylesPoster, stylesPosterEs))

// The stylesheet holds this section by its bottom edge, so it needs the height.
const build = $('#build')
new ResizeObserver(() => build.style.setProperty('--build-height', build.offsetHeight + 'px')).observe(build)

/* AI: the requests are the app's own examples, with results prepared here */

const find = (form, type) => form.fields.find(field => field.type === type)
const insertAfter = (form, type, field) => form.fields.splice(form.fields.indexOf(find(form, type)) + 1, 0, field)

const samples = [
  {
    name: t('Workshop sign-up', 'Inscripción a un taller'),
    icon: 'form',
    style: 'plant-shop',
    prompt: t(
      'Create a workshop registration form. Put the required name and email fields on separate rows. Let guests choose a morning or afternoon session, then ask about dietary needs.',
      'Crea un formulario de inscripción a un taller. Pon el nombre y el correo en filas separadas y hazlos obligatorios. Deja que elijan entre una sesión de mañana o tarde y pregunta por restricciones alimentarias.',
    ),
    form: () =>
      draft(
        t('Save your spot', 'Reserva tu lugar'),
        t('Tell us who’s coming and which session suits you.', 'Dinos quién viene y qué sesión le conviene.'),
        [
          ['full-name', { required: true }],
          ['email-input', { required: true }],
          [
            'radio',
            { label: t('Session', 'Sesión'), options: [t('Morning', 'Mañana'), t('Afternoon', 'Tarde')], required: true },
          ],
          [
            'textarea',
            {
              label: t('Dietary needs', 'Restricciones alimentarias'),
              placeholder: t('Allergies or anything you avoid', 'Alergias o alimentos que evitas'),
            },
          ],
        ],
      ),
    changes: [
      [
        t('Add a phone number next to the email.', 'Añade un teléfono junto al correo.'),
        form => {
          find(form, 'email-input').rowLayout = 'left'
          const phone = newField('number-input', { label: t('Phone', 'Teléfono'), phone: true, rowLayout: 'right' })
          insertAfter(form, 'email-input', phone)
          return phone
        },
      ],
      [
        t('Turn dietary needs into checkboxes.', 'Usa casillas para las restricciones alimentarias.'),
        form => {
          const needs = newField('checkbox', {
            label: t('Dietary needs', 'Restricciones alimentarias'),
            options: [
              t('Vegetarian', 'Vegetariana'),
              t('Vegan', 'Vegana'),
              t('Gluten free', 'Sin gluten'),
              t('Nut allergy', 'Alergia a los frutos secos'),
            ],
          })
          form.fields[form.fields.findIndex(field => field.type === 'textarea')] = needs
          return needs
        },
      ],
      [
        t('Ask if they’re bringing a guest.', 'Pregunta si traerán acompañante.'),
        form => {
          const guest = newField('boolean-switch', { label: t('Are you bringing a guest?', '¿Traes acompañante?') })
          insertAfter(form, 'radio', guest)
          return guest
        },
      ],
    ],
  },
  {
    name: t('Customer survey', 'Encuesta de satisfacción'),
    icon: 'rate-scale',
    style: 'koi-pond',
    prompt: t(
      'Ask customers to rate their visit from 1 to 5 stars, choose which service they used, and suggest one improvement. Make email optional.',
      'Pide a los clientes que valoren su visita de 1 a 5 estrellas, elijan qué servicio usaron y sugieran una mejora. El correo debe ser opcional.',
    ),
    form: () =>
      draft(
        t('How was your visit?', '¿Qué tal tu visita?'),
        t('Your answers help us get better.', 'Tus respuestas nos ayudan a mejorar.'),
        [
          ['rate-scale', { label: t('Rate your visit', 'Valora tu visita'), required: true }],
          [
            'select',
            {
              label: t('Which service did you use?', '¿Qué servicio usaste?'),
              options: [
                t('In the shop', 'En la tienda'),
                t('Pickup', 'Recogida'),
                t('Delivery', 'Entrega'),
                t('An event', 'Un evento'),
              ],
              required: true,
            },
          ],
          ['textarea', { label: t('What’s one thing we could improve?', '¿Qué podríamos mejorar?') }],
          ['email-input', {}],
        ],
      ),
    changes: [
      [
        t('Ask how likely they are to recommend us, from 1 to 10.', 'Pregunta si nos recomendarían en una escala del 1 al 10.'),
        form => {
          const recommend = newField('rate-scale', {
            label: t('How likely are you to recommend us?', '¿Qué probabilidad hay de que nos recomiendes?'),
            rating: 'numbers',
            max: 10,
          })
          insertAfter(form, 'rate-scale', recommend)
          return recommend
        },
      ],
      [
        t('Add the date of their visit.', 'Añade la fecha de la visita.'),
        form => {
          const date = newField('datetime-picker', { label: t('When did you visit?', '¿Cuándo nos visitaste?') })
          insertAfter(form, 'select', date)
          return date
        },
      ],
      [
        t('Make email required.', 'Haz obligatorio el correo.'),
        form => Object.assign(find(form, 'email-input'), { required: true }),
      ],
    ],
  },
  {
    name: t('Email signup', 'Suscripción por correo'),
    icon: 'mail',
    style: 'airmail',
    prompt: t(
      'Invite readers to get a short Friday email with local events and early access to tickets. Keep it friendly.',
      'Invita a los lectores a recibir un correo breve los viernes con eventos locales y acceso anticipado a las entradas. Usa un tono cercano.',
    ),
    form: () =>
      draft(
        t('Your weekend starts in your inbox', 'Tu fin de semana empieza en tu correo'),
        t(
          'Get a short email every Friday with local events and early access to tickets.',
          'Recibe un correo breve cada viernes con eventos locales y acceso anticipado a las entradas.',
        ),
        [['email-input', { required: true }]],
      ),
    changes: [
      [
        t('Shorten the title.', 'Acorta el título.'),
        form => {
          form.title = t('Friday, sorted', 'Planes de viernes')
        },
      ],
      [
        t('Make the invitation warmer.', 'Haz la invitación más cercana.'),
        form => {
          form.description = t(
            'We’d love to have you. Every Friday we’ll send a short note about what’s on nearby, and you’ll hear about tickets first.',
            'Nos encantaría contar contigo. Cada viernes te enviaremos una nota breve sobre lo que pasa cerca de ti y te avisaremos antes que a nadie sobre las entradas.',
          )
        },
      ],
    ],
  },
]

let sample
let version
let previous
let pending

function drawDraft(fresh) {
  const page = element('div', pageClass(sample.style) + ' page')
  const show = () =>
    page.replaceChildren(drawForm(version.form, sample.style, () => thank(page, version.form, sample.style, show)))
  show()
  $('#draft').replaceChildren(page)
  const nodes = [...page.querySelectorAll('.fields > *')]
  if (fresh === 'all')
    nodes.forEach((node, index) => {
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
  $('#changes').replaceChildren(
    ...sample.changes.map(([text], index) => {
      const ask = button('change', icon('plus'), text)
      ask.disabled = !!pending || version.applied.includes(index)
      ask.onclick = () =>
        run(t('Updating the form…', 'Actualizando el formulario…'), () => {
          previous = version
          version = { form: structuredClone(version.form), applied: [...version.applied, index] }
          drawDraft(sample.changes[index][1](version.form))
        })
      return ask
    }),
  )
  $('#undo-change').disabled = !!pending || !previous
  $('#generate').disabled = !!pending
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
    status.textContent = t('Generate a new draft', 'Generar otro borrador')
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
    run(t('Building your form…', 'Creando tu formulario…'), generate)
  }
  return pick
})
$('#samples').append(...sampleButtons)
$('#generate').onclick = () => run(t('Building your form…', 'Creando tu formulario…'), generate)
$('#undo-change').onclick = () => {
  version = previous
  previous = undefined
  drawDraft()
  drawChanges()
}

/* Responses */

const responses = [
  [
    'Mia Brooks',
    t('Order a custom cake', 'Pide un pastel a tu gusto'),
    t('Today at 9:42 AM', 'Hoy a las 9:42 a. m.'),
    [
      [t('Name', 'Nombre'), 'Mia Brooks'],
      [t('Email', 'Correo'), 'mia@example.com'],
      [t('When do you need it?', '¿Para cuándo lo necesitas?'), t('Saturday', 'Sábado')],
      [t('Flavor', 'Sabor'), t('Lemon', 'Limón')],
    ],
  ],
  [
    'Leo Chen',
    t('How was your visit?', '¿Qué tal tu visita?'),
    t('Yesterday at 4:15 PM', 'Ayer a las 4:15 p. m.'),
    [
      [t('Rate your visit', 'Valora tu visita'), '5 / 5'],
      [t('Which service did you use?', '¿Qué servicio usaste?'), t('An event', 'Un evento')],
      [
        t('What’s one thing we could improve?', '¿Qué podríamos mejorar?'),
        t('Run the bread class on weekday evenings too.', 'Ofrezcan también la clase de pan entre semana por la tarde.'),
      ],
      [t('Email', 'Correo'), 'leo@example.com'],
    ],
  ],
  [
    'ava@example.com',
    t('Friday, sorted', 'Planes de viernes'),
    t('Monday at 8:03 AM', 'Lunes a las 8:03 a. m.'),
    [[t('Email', 'Correo'), 'ava@example.com']],
  ],
]

function showResponse(response, row) {
  const [, title, time, answers] = response
  press(document.querySelectorAll('#responses button'), row)
  $('#response').replaceChildren(
    element(
      'article',
      'arriving',
      element('p', 'to', time),
      element('h4', '', title),
      element(
        'dl',
        '',
        ...answers.map(([question, answer]) => element('div', '', element('dt', '', question), element('dd', '', answer))),
      ),
    ),
  )
}

const rows = responses.map(response => {
  const row = button('example', element('span', '', response[0], element('small', '', response[1])))
  row.onclick = () => showResponse(response, row)
  return row
})
$('#responses').replaceChildren(...rows)
showResponse(responses[0], rows[0])

QRCode.toCanvas($('#qr'), location.origin + location.pathname, { width: 440, margin: 2, color: { dark: '#14151c' } })

sampleButtons[0].click()
