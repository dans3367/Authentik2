import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const file = path => fileURLToPath(new URL(path, import.meta.url))

// The pages use relative paths, so their addresses need the trailing slash.
const addSlash = ({ middlewares }) => {
  middlewares.use((req, res, next) => {
    const match = /^\/(v2(?:\/(?:forms|promos|real-estate|support))?|v3)(\?.*)?$/.exec(req.url)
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
    // The forms page draws the app's own form styles.
    server: { fs: { allow: ['.', '../shared', '../node_modules'].map(file) } },
    build: {
      // Inlining would put every form style's artwork in the stylesheet.
      assetsInlineLimit: path => path.includes('form-themes') ? false : undefined,
      rollupOptions: {
        input: ['./index.html', './v2/index.html', './v2/forms/index.html', './v2/promos/index.html', './v2/real-estate/index.html', './v2/support/index.html', './v3/index.html'].map(file),
      },
    },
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
