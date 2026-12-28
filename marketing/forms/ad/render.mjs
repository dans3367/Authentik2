// Renders the forms page clips to marketing/assets, each wide and also tall for phones.
// Needs ffmpeg, cwebp and the running dev server: node marketing/forms/ad/render.mjs
// Name one, such as form-styles-tall, to render only that. Add --poster for only its poster.
// With STILLS=directory it saves a picture every half second there, and no video.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const url = process.env.PAGE_URL || 'http://localhost:5176/forms/ad/clips.html'
const spanish = process.argv.includes('--es')
const assets = fileURLToPath(new URL('../../assets/' + (spanish ? 'es/' : ''), import.meta.url))
const stills = process.env.STILLS
const fps = stills ? 2 : 60
const workers = 4
// Width, height, page options, and the moment to use as the still picture.
const sizes = {
  'form-build': [1280, 720, '', 4.54],
  'form-build-tall': [720, 960, '&tall', 4.54],
  'form-styles': [1280, 720, '&clip=styles', 3.1],
  'form-styles-tall': [720, 960, '&clip=styles&tall', 3.1],
}
const posterOnly = process.argv.includes('--poster')
const only = process.argv.slice(2).find(name => name in sizes)

const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' })
const browser = await chromium.launch()
try {
  for (const [name, [width, height, query, posterAt]] of Object.entries(sizes)) {
    if (only && name !== only) continue
    const frames = fs.mkdtempSync(path.join(os.tmpdir(), name + '-'))
    const file = index => path.join(frames, String(index).padStart(5, '0') + '.png')
    const open = async () => {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1.5 })
      page.on('pageerror', error => { throw error })
      // Without this, saving any source file reloads the page in the middle of a render.
      await page.routeWebSocket(/./, () => {})
      await page.goto(url + '?still' + query + (spanish ? '&es' : ''))
      await page.waitForFunction(() => window.ad)
      // Visit every scene once, so its artwork has loaded before it is saved.
      await page.evaluate(async () => {
        for (let time = 0; time < ad.duration; time += .25) {
          ad.seek(time)
          await new Promise(requestAnimationFrame)
        }
      })
      await page.waitForLoadState('networkidle')
      return page
    }
    const save = async (page, time, target) => {
      await page.evaluate(time => ad.seek(time), time)
      await page.screenshot({ path: target })
    }
    const pages = await Promise.all(Array.from({ length: posterOnly ? 1 : workers }, open))
    const count = posterOnly ? 0 : Math.round(await pages[0].evaluate(() => ad.duration) * fps)
    let next = 0
    await Promise.all(pages.map(async page => {
      while (next < count) {
        const index = next++
        await save(page, index / fps, file(index))
      }
    }))
    if (stills) {
      ffmpeg('-i', path.join(frames, '%05d.png'), '-vf', `scale=${width / 2}:-1,tile=6x8`, '-frames:v', '1', path.join(stills, name + '.png'))
    } else {
      if (!posterOnly) ffmpeg('-framerate', String(fps), '-i', path.join(frames, '%05d.png'), '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
        '-movflags', '+faststart', path.join(assets, name + '.mp4'))
      const poster = path.join(frames, 'poster.png')
      await save(pages[0], posterAt, poster)
      execFileSync('cwebp', ['-quiet', '-q', '86', poster, '-o', path.join(assets, name + '.webp')])
    }
    await Promise.all(pages.map(page => page.close()))
    fs.rmSync(frames, { recursive: true })
    console.log(name, count, 'frames')
  }
} finally {
  await browser.close()
}
