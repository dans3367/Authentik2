// Draws a form with the same class names, row rules and style ids as the app.
import { formStyleClass } from '../../../shared/form-themes/index.ts'
import { createAnimation, formAnimation } from '../../../shared/form-themes/illustrations/animated.ts'
import { formRows } from '../../../shared/formLayout.ts'
import pastries from '../assets/pastries.webp'
import { element } from '../common.js'

// The field types in the app's editor, with the text a new one starts with.
export const fieldTypes = {
  'text-input': { name: 'Text input', label: 'Short answer' },
  'full-name': { name: 'Full name', label: 'Name' },
  'email-input': { name: 'Email', icon: 'mail', label: 'Email', placeholder: 'you@example.com' },
  textarea: { name: 'Text area', label: 'Anything else we should know?' },
  'number-input': { name: 'Number', label: 'How many people?' },
  'datetime-picker': { name: 'Date and time', icon: 'calendar', label: 'Which day suits you?' },
  select: { name: 'Dropdown', label: 'Size', options: ['Small', 'Medium', 'Large'] },
  radio: { name: 'Radio buttons', label: 'Pickup or delivery?', options: ['Pickup', 'Delivery'] },
  checkbox: { name: 'Checkboxes', label: 'Any allergies?', options: ['Nuts', 'Dairy', 'Gluten'] },
  'rate-scale': { name: 'Rating', label: 'How did we do?', rating: 'stars', max: 5 },
  'boolean-switch': { name: 'Yes/no switch', label: 'Is this a gift?' },
  label: { name: 'Heading', label: 'A few details' },
  image: { name: 'Image', label: 'Image' },
}

export const isQuestion = field => field.type !== 'label' && field.type !== 'image'

let count = 0
export const newField = (type, details) => ({ ...fieldTypes[type], ...details, type, id: `field-${++count}` })

export const draft = (title, description, fields, compact = false) =>
  ({ title, description, compact, fields: fields.map(([type, details]) => newField(type, details)) })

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
  const value = control('input', '', { type: 'hidden', name: field.id })
  const buttons = Array.from({ length: field.max }, (_, index) => {
    const star = field.rating === 'stars'
    const button = control('button', star ? 'rate-star' : 'rate-number', { type: 'button', 'aria-label': `${index + 1} out of ${field.max}`, 'aria-pressed': 'false' })
    button.append(star ? icon('rate-scale') : index + 1)
    button.onclick = () => {
      value.value = index + 1
      buttons.forEach((other, position) => {
        other.dataset.active = position <= index
        other.setAttribute('aria-pressed', position === index)
      })
    }
    return button
  })
  return element('div', 'rates', value, ...buttons)
}

function toggle(field) {
  const value = control('input', '', { type: 'hidden', name: field.id, value: 'No' })
  const button = control('button', '', { type: 'button', role: 'switch', 'aria-checked': 'false', 'aria-label': field.label })
  button.append(element('span'))
  button.onclick = () => {
    const on = button.getAttribute('aria-checked') !== 'true'
    button.setAttribute('aria-checked', on)
    value.value = on ? 'Yes' : 'No'
  }
  return element('div', 'switch', value, button)
}

const choices = (field, type) => element('div', 'choice-list', ...field.options.map(option =>
  element('label', 'choice', control('input', 'tf-choice', { type, name: field.id, value: option, required: type === 'radio' && field.required }), option)))

const controls = {
  'text-input': field => input(field, 'text'),
  'email-input': field => input(field, 'email'),
  'number-input': field => input(field, field.phone ? 'tel' : 'number', field.phone ? {} : { min: 0 }),
  'datetime-picker': field => input(field, 'date'),
  textarea: field => control('textarea', 'tf-input', { name: field.id, required: field.required, placeholder: field.placeholder, rows: 3 }),
  'full-name': field => element('div', 'names',
    input(field, 'text', { name: `${field.id}-first`, placeholder: 'First name', 'aria-label': 'First name' }),
    input(field, 'text', { name: `${field.id}-last`, placeholder: 'Last name', 'aria-label': 'Last name' })),
  select(field) {
    const node = control('select', 'tf-input', { name: field.id, required: field.required })
    node.append(new Option('Choose one', ''), ...field.options.map(option => new Option(option)))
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
export const pairedIds = form =>
  new Set(formRows(form.fields, form.compact).filter(row => row.length === 2).flat().map(field => field.id))

export function drawHeader({ title, description }, style, miniature = false) {
  const header = element('div', 'tf-header', element('div', 'tf-title', title || 'Untitled form'))
  const animation = formAnimation(style)
  if (animation) header.prepend(createAnimation(animation, miniature))
  if (description) header.append(element('p', 'tf-description', description))
  return header
}

export const sheetClass = style => `tf-editor tf-sheet ${formStyleClass(style)}`
export const pageClass = style => `tf-background ${formStyleClass(style)}`

/** A form a visitor can fill in. onSubmit gets [label, answer] pairs. */
export function drawForm(form, style, onSubmit) {
  const paired = pairedIds(form)
  const fields = element('div', 'fields', ...form.fields.map(field => {
    const node = drawField(field)
    node.classList.toggle('half', paired.has(field.id))
    node.dataset.id = field.id
    return node
  }))
  const button = element('button', 'tf-button', form.button ?? 'Submit')
  const node = element('form', '', fields, button)
  node.setAttribute('aria-label', form.title)
  node.onsubmit = event => {
    event.preventDefault()
    const data = new FormData(node)
    onSubmit(form.fields.filter(isQuestion).map(field => {
      const answer = field.type === 'full-name'
        ? [data.get(`${field.id}-first`), data.get(`${field.id}-last`)].filter(Boolean).join(' ')
        : data.getAll(field.id).filter(Boolean).join(', ')
      return [field, field.type === 'rate-scale' && answer ? `${answer} / ${field.max}` : answer]
    }))
  }
  return element('div', sheetClass(style), drawHeader(form, style), node)
}
