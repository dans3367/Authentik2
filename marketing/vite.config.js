import { defineConfig } from 'vite'

export default defineConfig(({ command }) => {
  const app = process.env.APP_ORIGIN || (command === 'serve' ? 'http://localhost:5002' : '')
  const origin = app && new URL(app).origin

  return {
    base: './',
    css: { postcss: { plugins: [] } },
    plugins: [{
      name: 'authentik-links',
      transformIndexHtml: html => html.replaceAll('href="/auth', 'href="' + origin + '/auth'),
    }],
  }
})
