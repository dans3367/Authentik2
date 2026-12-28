import { t } from '../i18n/locale.js'
import { element } from '../common.js'

// samples/ holds the source of the promos.
const files = import.meta.glob(['../assets/promos/*.webp', '../assets/es/promos/*.webp'], {
  eager: true,
  query: '?url',
  import: 'default',
})
const file = name => files[`../assets/${name.endsWith('-photo') ? '' : t('', 'es/')}promos/${name}.webp`]
const sizes = { landscape: [1500, 1000], square: [1080, 1080], portrait: [1000, 1500] }

const samples = {
  burger: {
    shop: t('Burger bar', 'Hamburguesería'),
    photo: t('A double cheeseburger on a wooden counter', 'Una hamburguesa doble con queso sobre un mostrador de madera'),
    brief: t(
      'Two burgers for $12, every Tuesday. Make it loud: tomato red, with huge cream and yellow letters and the burger up front.',
      'Dos hamburguesas por $12 todos los martes. Quiero que llame la atención, en rojo tomate, con letras enormes de color crema y amarillo y la hamburguesa en primer plano.',
    ),
    promo: t('Two for $12, every Tuesday', 'Dos por $12 cada martes'),
    email: [
      t('Tuesday is burger night', 'Los martes son de hamburguesas'),
      t(
        'Bring a friend, or don’t. Two double cheeseburgers are $12 all day Tuesday.',
        'Ven con alguien o date el gusto. Dos hamburguesas dobles con queso por $12 durante todo el martes.',
      ),
      t('See the menu', 'Ver el menú'),
    ],
  },
  headphones: {
    shop: t('Audio store', 'Tienda de audio'),
    photo: t('Black headphones on a yellow background', 'Audífonos negros sobre fondo amarillo'),
    brief: t(
      '30% off all headphones this weekend. Headline “LOUD SALE” in chunky white capitals. Violet background, with a yellow circle behind the headphones.',
      '30 % de descuento en todos los audífonos este fin de semana. Título «GRAN OFERTA» en mayúsculas blancas gruesas. Fondo violeta y un círculo amarillo detrás de los audífonos.',
    ),
    promo: t(
      'Loud sale. 30% off all headphones this weekend',
      'Gran oferta. 30 % de descuento en todos los audífonos este fin de semana',
    ),
    email: [
      t('Our loudest sale is on', 'Llegó nuestra oferta más sonora'),
      t(
        'Every pair in the shop is 30% off until we close on Sunday. Come and try a few on.',
        'Todos los audífonos tienen un 30 % de descuento hasta el cierre del domingo. Ven a probarlos.',
      ),
      t('Browse headphones', 'Ver audífonos'),
    ],
  },
  cactus: {
    shop: t('Plant shop', 'Tienda de plantas'),
    photo: t('A small cactus in a terracotta pot', 'Un cactus pequeño en una maceta de terracota'),
    brief: t(
      'Cacti from $9, for people who forget to water things. Headline: “Hard to kill.” Bubblegum pink with dark green type and an orange price sticker.',
      'Cactus desde $9 para quienes olvidan regar. Título «Duro de roer». Fondo rosa chicle con letras verde oscuro y una etiqueta naranja para el precio.',
    ),
    promo: t('Hard to kill. Cacti from $9', 'Duro de roer. Cactus desde $9'),
    email: [
      t('A plant that forgives you', 'Una planta que te perdona'),
      t(
        'New cacti are in, from $9. Water them once a month, or whenever you remember.',
        'Llegaron nuevos cactus desde $9. Riégalos una vez al mes o cuando te acuerdes.',
      ),
      t('Meet the cacti', 'Ver los cactus'),
    ],
  },
  cake: {
    shop: t('Bakery', 'Panadería'),
    photo: t('A chocolate drip cake on a white stand', 'Un pastel con cobertura de chocolate sobre una base blanca'),
    brief: t(
      'Our chocolate drip cake on a warm cream background, with elegant italic lettering. It’s $38. Order by Friday, pick up Sunday.',
      'Nuestro pastel con cobertura de chocolate sobre un fondo crema cálido, con letras elegantes en cursiva. Cuesta $38. Pídelo hasta el viernes y recógelo el domingo.',
    ),
    promo: t(
      'The drip cake, $38. Order by Friday, pick up Sunday',
      'Pastel de cacao por $38. Pide hasta el viernes y recoge el domingo',
    ),
    email: [
      t('Sunday calls for cake', 'El domingo pide pastel'),
      t(
        'We’re baking a small batch of drip cakes this weekend. Order by Friday and yours will be boxed and ready on Sunday.',
        'Este fin de semana haremos unos pocos pasteles con cobertura de chocolate. Pide el tuyo hasta el viernes y el domingo estará listo para recoger.',
      ),
      t('Order a cake', 'Pedir un pastel'),
    ],
  },
  sunglasses: {
    shop: t('Eyewear', 'Óptica'),
    photo: t('Round sunglasses on a white table', 'Gafas de sol redondas sobre una mesa blanca'),
    brief: t(
      'All sunglasses are 20% off through Sunday. Say “Squint less.” in big, friendly letters. Think beach: blue sky, sand and one big orange sun.',
      '20 % de descuento en todas las gafas de sol hasta el domingo. Escribe «Sol sin fin» en letras grandes y alegres. Ambiente de playa con cielo azul, arena y un gran sol naranja.',
    ),
    promo: t(
      'Squint less. 20% off all sunglasses through Sunday',
      'Sol sin fin. 20 % de descuento en todas las gafas de sol hasta el domingo',
    ),
    email: [
      t('Squint less this summer', 'Disfruta del sol este verano'),
      t(
        'All sunglasses are 20% off through Sunday, including the round ones everyone asks about.',
        'Todas las gafas de sol tienen un 20 % de descuento hasta el domingo, incluso las redondas que tanto nos piden.',
      ),
      t('Find your pair', 'Elige tus gafas'),
    ],
  },
  guitar: {
    shop: t('Music school', 'Escuela de música'),
    photo: t('An acoustic guitar between two chairs', 'Una guitarra acústica entre dos sillas'),
    brief: t(
      'First lesson free! Beginner guitar, Saturdays at 10. Hand-painted lettering on deep green, like an old music shop sign. Leave out the chairs.',
      '¡Primera clase gratis! Guitarra para principiantes, sábados a las 10. Letras pintadas a mano sobre verde oscuro, como un antiguo letrero de una tienda de música. Quita las sillas.',
    ),
    promo: t(
      'First lesson free. Beginner guitar, Saturdays at 10',
      'Primera clase gratis. Guitarra para principiantes, sábados a las 10',
    ),
    email: [
      t('Your first lesson is on us', 'Te regalamos la primera clase'),
      t(
        'Always meant to learn? Beginner guitar starts at 10 on Saturdays, and we’ll lend you a guitar.',
        '¿Siempre has querido aprender? Los sábados a las 10 hay clase para principiantes y te prestamos una guitarra.',
      ),
      t('Save me a spot', 'Reservar mi lugar'),
    ],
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
const promo = (name, format, alt = t('Sample promo: ', 'Ejemplo de promoción: ') + samples[name].promo) =>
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
  const image =
    view === 'photo'
      ? picture(`${sample}-photo`, 960, 640, t('The shop’s photo: ', 'Foto del negocio: ') + samples[sample].photo)
      : promo(sample, format)
  await image.decode().catch(() => {})
  // A later click wins, even if its picture loads first.
  if (turn !== draw) return false
  image.className = 'arriving'
  image.dataset.view = view
  $('#result').replaceChildren(image)
  press(
    views,
    views.find(({ dataset }) => dataset.view === view),
  )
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
      if (!(await show('photo'))) return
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
