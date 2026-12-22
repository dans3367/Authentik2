import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const file = path => fileURLToPath(new URL(path, import.meta.url))

// The pages use relative paths, so /v2 and /v3 need their trailing slash.
const addSlash = ({ middlewares }) => {
  middlewares.use((req, res, next) => {
    const match = /^\/(v2|v3)(\?.*)?$/.exec(req.url)
    if (!match) return next()
    res.writeHead(302, { Location: `/${match[1]}/${match[2] || ''}` }).end()
  })
}

export default defineConfig(({ command }) => {
  const app = process.env.APP_ORIGIN || (command === 'serve' ? 'http://localhost:5002' : '')
  const origin = app && new URL(app).origin

  return {
    base: './',
    css: { postcss: { plugins: [] } },
    build: { rollupOptions: { input: [file('./index.html'), file('./v2/index.html'), file('./v3/index.html')] } },
    plugins: [{
      name: 'authentik-links',
      configureServer: addSlash,
      configurePreviewServer: addSlash,
      transformIndexHtml: {
        order: 'pre',
        handler: html => html
          .replaceAll('href="/auth', 'href="' + origin + '/auth')
          .replaceAll('{{app}}', origin)
          .replace('<!-- icons -->', () =>
            fs.readFileSync(file('./v3/assets/icons.svg'), 'utf8').replace('<svg', '<svg style="display:none"')),
      },
    }],
  }
})
