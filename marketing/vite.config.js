import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { translate } from './i18n/translate.js'
import messages from './i18n/es.json' with { type: 'json' }

const file = path => fileURLToPath(new URL(path, import.meta.url))
const read = path => fs.readFileSync(file(path), 'utf8')
const pages = ['', 'birthdays/', 'celebrations/', 'dentists/', 'forms/', 'newsletters/', 'promos/', 'real-estate/', 'restaurants/', 'salons/', 'schools/', 'support/', 'universities/']
const routes = [...pages, ...pages.map(page => 'es/' + page), 'v3/', 'v4/']

// Keep bookmarks to the promoted design working, including tour tabs and anchors.
const aliases = new Map()
for (const version of ['v1', 'v2']) {
  for (const page of pages) aliases.set(version + '/' + page, page)
}

function redirects({ middlewares }) {
  middlewares.use((req, res, next) => {
    const [path] = req.url.split('?', 1)
    const query = req.url.slice(path.length)
    const route = path.slice(1).replace(/index\.html$/, '').replace(/([^/])$/, '$1/')
    if (aliases.has(route)) return res.writeHead(302, { Location: '/' + aliases.get(route) + query }).end()
    if (!path.endsWith('/') && !path.endsWith('index.html') && routes.includes(route)) {
      return res.writeHead(302, { Location: path + '/' + query }).end()
    }
    next()
  })
}

function template(html, { path }) {
  const spanish = path.startsWith('/es/')
  const page = path.replace(/^\/(es\/)?/, '').replace(/index\.html$/, '')
  if (!pages.includes(page)) return html
  if (spanish) html = read('./' + page + 'index.html')
  html = html.replace(/<!-- footer (\.\.?\/) -->/, (_, base) =>
    read('./footer.html').replaceAll('{{base}}', base))
  if (spanish) html = translate(html, page, messages)
  const root = page ? '../' : './'
  const language = spanish
    ? `<a class="language" href="${page ? '../../' + page : '../'}" lang="en" hreflang="en" aria-label="English" title="English">EN</a>`
    : `<a class="language" href="${root}es/${page}" lang="es" hreflang="es" aria-label="Español" title="Español">ES</a>`
  return html.replace('<div class="account">', '$&\n      ' + language)
    .replace(/<!-- (bar-logo|sign-get|sign-zipp) -->/g, (_, name) =>
      read(`./assets/${name}.svg`).trim())
}

export default defineConfig(({ command }) => {
  const app = process.env.APP_ORIGIN || (command === 'serve' ? 'http://localhost:5002' : '')
  const origin = app && new URL(app).origin

  return {
    base: './',
    css: { postcss: { plugins: [] } },
    // The forms page draws the app's own form styles, and celebrations uses its holiday dates.
    server: { fs: { allow: ['.', '../shared', '../client/src/lib', '../node_modules'].map(file) } },
    build: {
      // Inlining would put every form style's artwork in the stylesheet.
      assetsInlineLimit: path => path.includes('form-themes') ? false : undefined,
      rollupOptions: {
        input: routes.map(route => file('./' + route + 'index.html')),
      },
    },
    plugins: [{
      name: 'authentik-links',
      configureServer: redirects,
      configurePreviewServer: redirects,
      generateBundle() {
        for (const [alias, page] of aliases) {
          const target = (page ? '../../' : '../') + page
          this.emitFile({
            type: 'asset', fileName: alias + 'index.html',
            source: `<!doctype html><script>location.replace('${target}' + location.search + location.hash)</script><a href="${target}">ZIPP</a>`,
          })
        }
      },
      transformIndexHtml: {
        order: 'pre',
        handler: (html, context) => template(html, context)
          .replaceAll('href="/auth', 'href="' + origin + '/auth')
          .replaceAll('{{app}}', origin)
          .replace('<!-- icons -->', () =>
            read('./v3/assets/icons.svg').replace('<svg', '<svg style="display:none"')),
      },
    }],
  }
})
