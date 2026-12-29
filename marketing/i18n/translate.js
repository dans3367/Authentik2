import { posix } from 'node:path'
import { parse, serialize } from 'parse5'

// Translate the template before Vite processes its assets. Relative navigation
// stays in /es/, while scripts, styles and images use the original source files.
export function translate(html, page, messages) {
  const document = parse(html)
  function text(value) {
    const key = value.trim()
    if (!/[a-z]/i.test(key)) return value
    if (!Object.hasOwn(messages, key)) throw new Error(`Missing Spanish translation on ${page}: ${key}`)
    return value.replace(key, () => messages[key])
  }
  function visit(node) {
    // The English hero has lettering baked into the phone screen.
    if (node.tagName === 'source' && node.attrs.some(a => a.value.endsWith('/card-phone-tall.webp'))) {
      node.attrs.find(a => a.name === 'height').value = '1956'
    }
    if (node.nodeName === '#text') node.value = text(node.value)
    for (const attr of node.attrs || []) {
      const { name, value } = attr
      if (name === 'lang') attr.value = 'es'
      if (
        ['aria-label', 'alt', 'placeholder', 'title'].includes(name) ||
        (name === 'value' && !node.attrs.some(a => a.name === 'type')) ||
        (name === 'content' && node.attrs.some(a => a.name === 'name' && a.value === 'description'))
      ) {
        attr.value = text(value)
      }
      if (['src', 'poster', 'srcset'].includes(name) || (node.tagName === 'link' && name === 'href')) {
        attr.value = value.replace(/(?:\.\.\/|\.\/)[^\s,]+/g, url => {
          const path = posix.join('/', page, url).replace('/birthdays/card-phone', '/birthdays/baker-cake')
          return path.replace(/^\/assets\/(?=newsletters\/|promos\/|form-(build|styles))/, '/assets/es/')
        })
      }
    }
    for (const child of node.childNodes || []) visit(child)
  }
  visit(document)
  return serialize(document)
}
