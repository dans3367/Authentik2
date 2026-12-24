// With npm --prefix marketing run dev running, run
// node marketing/v2/forms/ad/render-showcase.mjs
// Pass "wide" or "tall" for one layout, or --proof for contact sheets.
// Writes to ad/preview/ only. The embedded form-ad assets stay untouched.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const out = process.env.OUTPUT || fileURLToPath(new URL('./preview/', import.meta.url))
const url = process.env.PAGE_URL || 'http://localhost:5176/v2/forms/ad/index.html'
const proof = process.argv.includes('--proof')
const samples = [1.3, 2.4, 3.9, 4.31, 6.05, 7.8, 8.96, 9.99, 10.76, 11.84, 12.27, 12.88, 14.44, 15.82, 16.6, 17.6, 18.53, 20.18, 20.95, 22.85]
const fps = 30
const only = process.argv.find(arg => ['wide','tall'].includes(arg))
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], {stdio:'inherit'})
mkdirSync(out, {recursive:true})
const browser = await chromium.launch()
try {
  for (const [layout, width, height] of [['wide',1280,720], ['tall',720,960]]) {
    if (only && only !== layout) continue
    const name = join(out, 'authentik-forms-' + layout)
    const dir = mkdtempSync(join(tmpdir(), 'forms-frames-'))
    try {
      const open = async () => {
        const page = await browser.newPage({viewport:{width,height}, deviceScaleFactor:proof ? 1 : 1.5})
        page.on('pageerror', error => { throw error })
        await page.routeWebSocket(/./, () => {})
        await page.goto(url + '?still' + (layout === 'tall' ? '&tall' : ''))
        await page.waitForFunction(() => window.ad)
        await page.evaluate(async () => {
          await import('./showcase.js')
          for (const t of [1, 8.32, 10.7, 16, 22]) {
            showcase.seek(t)
            await new Promise(requestAnimationFrame)
          }
          await document.fonts.ready
        })
        await page.waitForLoadState('networkidle')
        return page
      }
      const pages = await Promise.all(Array.from({length:proof ? 2 : 6}, open))
      const count = proof ? samples.length : fps * await pages[0].evaluate(() => showcase.duration)
      let next = 0
      const capture = async (page, t, path) => {
        await page.evaluate(t => showcase.seek(t), t)
        await page.screenshot({path})
      }
      await Promise.all(pages.map(async page => {
        while (next < count) {
          const i = next++
          await capture(page, proof ? samples[i] : i/fps, join(dir, String(i).padStart(4,'0')+'.png'))
          if (i % 120 === 0) console.log(layout, i, '/', count)
        }
      }))
      const pattern = join(dir, '%04d.png')
      if (proof) {
        ffmpeg('-i', pattern, '-vf', `scale=${layout==='wide'?416:264}:-1,tile=4x5`, '-frames:v','1',name+'.jpg')
      } else {
        const poster = join(dir, 'poster.png')
        await capture(pages[0], 8.95, poster)
        execFileSync('cwebp', ['-quiet','-q','90',poster,'-o',name+'.webp'])
        ffmpeg('-framerate',String(fps),'-i',pattern,'-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
          '-c:v','libx264','-preset','slow','-crf','17','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',name+'.mp4')
        ffmpeg('-i', name+'.mp4', '-vf', `scale=${width}:${height}:flags=lanczos,format=yuv420p`,
          '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-movflags', '+faststart', name+'-web.mp4')
      }
      await Promise.all(pages.map(page=>page.close()))
    } finally {
      rmSync(dir, {recursive:true,force:true})
    }
  }
} finally {
  await browser.close()
}
