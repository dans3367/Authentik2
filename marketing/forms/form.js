import { t, spanish } from '../i18n/locale.js'
// Draws a form with the same class names, row rules and style ids as the app.
import { formStyleClass } from '../../shared/form-themes/index.ts'
import { createAnimation, formAnimation } from '../../shared/form-themes/illustrations/animated.ts'
import { formRows } from '../../shared/formLayout.ts'
import pastries from '../assets/pastries.webp'
import { element } from '../common.js'

// The field types in the app's editor, with the text a new one starts with.
const fieldTypes = {
  'text-input': { name: t('Text input', 'Campo de texto'), label: t('Short answer', 'Respuesta breve') },
  'full-name': { name: t('Full name', 'Nombre completo'), label: t('Name', 'Nombre') },
  'email-input': {
    name: t('Email', 'Correo'),
    icon: 'mail',
    label: t('Email', 'Correo'),
    placeholder: t('you@example.com', 'tu@ejemplo.com'),
  },
  textarea: {
    name: t('Text area', 'Área de texto'),
    label: t('Anything else we should know?', '¿Algo más que debamos saber?'),
  },
  'number-input': { name: t('Number', 'Número'), label: t('How many people?', '¿Cuántas personas?') },
  'datetime-picker': {
    name: t('Date and time', 'Fecha y hora'),
    icon: 'calendar',
    label: t('Which day suits you?', '¿Qué día te viene bien?'),
  },
  select: {
    name: t('Dropdown', 'Lista'),
    label: t('Size', 'Tamaño'),
    options: [t('Small', 'Pequeño'), t('Medium', 'Mediano'), t('Large', 'Grande')],
  },
  radio: {
    name: t('Radio buttons', 'Opción única'),
    label: t('Pickup or delivery?', '¿Recogida o entrega?'),
    options: [t('Pickup', 'Recogida'), t('Delivery', 'Entrega')],
  },
  checkbox: {
    name: t('Checkboxes', 'Casillas'),
    label: t('Any allergies?', '¿Alguna alergia?'),
    options: [t('Nuts', 'Frutos secos'), t('Dairy', 'Lácteos'), 'Gluten'],
  },
  'rate-scale': { name: t('Rating', 'Puntuación'), label: t('How did we do?', '¿Cómo lo hicimos?'), rating: 'stars', max: 5 },
  'boolean-switch': { name: t('Yes/no switch', 'Interruptor sí/no'), label: t('Is this a gift?', '¿Es un regalo?') },
  label: { name: t('Heading', 'Encabezado'), label: t('A few details', 'Algunos detalles') },
  image: { name: t('Image', 'Imagen'), label: t('Image', 'Imagen') },
}

let count = 0
export const newField = (type, details) => ({ ...fieldTypes[type], ...details, type, id: `field-${++count}` })

export const draft = (title, description, fields, compact = false) => ({
  title,
  description,
  compact,
  fields: fields.map(([type, details]) => newField(type, details)),
})

function control(tag, className, attributes) {
  const node = element(tag, className)
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined && value !== false) node.setAttribute(name, value === true ? '' : value)
  }
  return node
}

const input = (field, type, extra) =>
  control('input', 'tf-input', { type, name: field.id, required: field.required, placeholder: field.placeholder, ...extra })

export function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use')
  use.setAttribute('href', '#' + id)
  svg.setAttribute('aria-hidden', 'true')
  svg.append(use)
  return svg
}

function rating(field) {
  const buttons = Array.from({ length: field.max }, (_, index) => {
    const star = field.rating === 'stars'
    const button = control('button', star ? 'rate-star' : 'rate-number', {
      type: 'button',
      'aria-label': `${index + 1} ${t('out of', 'de')} ${field.max}`,
      'aria-pressed': 'false',
    })
    button.append(star ? icon('rate-scale') : index + 1)
    button.onclick = () => {
      buttons.forEach((other, position) => {
        other.dataset.active = position <= index
        other.setAttribute('aria-pressed', position === index)
      })
    }
    return button
  })
  return element('div', 'rates', ...buttons)
}

function toggle(field) {
  const button = control('button', '', { type: 'button', role: 'switch', 'aria-checked': 'false', 'aria-label': field.label })
  button.append(element('span'))
  button.onclick = () => button.setAttribute('aria-checked', button.getAttribute('aria-checked') !== 'true')
  return element('div', 'switch', button)
}

const choices = (field, type) =>
  element(
    'div',
    'choice-list',
    ...field.options.map(option =>
      element(
        'label',
        'choice',
        control('input', 'tf-choice', { type, name: field.id, value: option, required: type === 'radio' && field.required }),
        option,
      ),
    ),
  )

const controls = {
  'text-input': field => input(field, 'text'),
  'email-input': field => input(field, 'email'),
  'number-input': field => input(field, field.phone ? 'tel' : 'number', field.phone ? {} : { min: 0 }),
  'datetime-picker': field => input(field, 'date'),
  textarea: field =>
    control('textarea', 'tf-input', { name: field.id, required: field.required, placeholder: field.placeholder, rows: 3 }),
  'full-name': field =>
    element(
      'div',
      'names',
      input(field, 'text', {
        name: `${field.id}-first`,
        placeholder: t('First name', 'Nombre'),
        'aria-label': t('First name', 'Nombre'),
      }),
      input(field, 'text', {
        name: `${field.id}-last`,
        placeholder: t('Last name', 'Apellido'),
        'aria-label': t('Last name', 'Apellido'),
      }),
    ),
  select(field) {
    const node = control('select', 'tf-input', { name: field.id, required: field.required })
    node.append(new Option(t('Choose one', 'Elige una opción'), ''), ...field.options.map(option => new Option(option)))
    return node
  },
  radio: field => choices(field, 'radio'),
  checkbox: field => choices(field, 'checkbox'),
  'rate-scale': rating,
  'boolean-switch': toggle,
}

const single = new Set(['text-input', 'email-input', 'number-input', 'datetime-picker', 'textarea', 'select'])

export function drawField(field) {
  if (field.type === 'label') return element('div', 'tf-field section-title', field.label)
  if (field.type === 'image') {
    const image = control('img', 'tf-field', { src: pastries, alt: '', draggable: 'false' })
    return image
  }
  const isSingle = single.has(field.type)
  const label = element(isSingle ? 'label' : 'div', 'tf-label', field.label)
  if (field.required) label.append(element('span', 'text-red-500', ' *'))
  const answer = controls[field.type](field)
  const node = element('div', 'tf-field', label, answer)
  // The same form can be on the page twice, so each copy needs its own ids.
  const id = `answer-${++count}`
  if (isSingle) {
    label.htmlFor = id
    answer.id = id
  } else {
    label.id = id
    node.setAttribute('role', 'group')
    node.setAttribute('aria-labelledby', id)
  }
  return node
}

/** The ids of the fields that share a row, by the app's rules. */
const pairedIds = form =>
  new Set(
    formRows(form.fields, form.compact)
      .filter(row => row.length === 2)
      .flat()
      .map(field => field.id),
  )

// The shared artwork supplies English control labels. Localize the controls
// here so the application and the original English demos keep their defaults.
const actions = {
  'fox-post': 'Haz volar al zorro',
  'moon-jelly': 'Ilumina el arrecife',
  'balloon-voyage': 'Despega con el oso',
  'dream-dragon': 'Sopla burbujas de estrellas',
  'aurora-express': 'Haz que el tren cruce el puente',
  'puddle-jump': 'Salpica en el charco',
  'velvet-rouge': 'Dibuja un corazón con labial',
  'kind-care': 'Dibuja un corazón en el monitor',
  'cherry-on-top': 'Haz saltar la fresa sobre el pastel',
  'donut-parade': 'Haz rodar las donas por el mostrador',
  'candy-carnival': 'Haz saltar los dulces de la bolsa',
  'vanilla-drizzle': 'Decora la dona con glaseado de vainilla',
  'true-colors': 'Alimenta al camaleón',
}

function illustration(style, animation, mode) {
  if (!spanish) return createAnimation(animation, mode)
  const scene = createAnimation({ ...animation, action: actions[style] || 'Activar efecto' }, mode)
  const toggle = scene.querySelector('.tf-motion-toggle')
  if (toggle) {
    const label = () => {
      toggle.title = scene.dataset.paused === 'true' ? 'Reproducir animación' : 'Pausar animación'
      toggle.setAttribute('aria-label', toggle.title)
    }
    label()
    toggle.addEventListener('click', label)
  }
  return scene
}

export function drawHeader({ title, description }, style, mode) {
  const header = element('div', 'tf-header', element('div', 'tf-title', title || t('Untitled form', 'Formulario sin título')))
  const animation = formAnimation(style)
  if (animation) header.prepend(illustration(style, animation, mode))
  if (description) header.append(element('p', 'tf-description', description))
  return header
}

export const sheetClass = style => `tf-editor tf-sheet ${formStyleClass(style)}`
export const pageClass = style => `tf-background ${formStyleClass(style)}`

/** A form a visitor can fill in. The answers go nowhere. */
export function drawForm(form, style, onSubmit) {
  const paired = pairedIds(form)
  const fields = element(
    'div',
    'fields',
    ...form.fields.map(field => {
      const node = drawField(field)
      node.classList.toggle('half', paired.has(field.id))
      node.dataset.id = field.id
      return node
    }),
  )
  const button = element('button', 'tf-button', form.button ?? t('Submit', 'Enviar'))
  const node = element('form', '', fields, button)
  node.setAttribute('aria-label', form.title)
  node.onsubmit = event => {
    event.preventDefault()
    onSubmit()
  }
  return element('div', sheetClass(style), drawHeader(form, style), node)
}
