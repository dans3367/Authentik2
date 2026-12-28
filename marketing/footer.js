// Prints the footer's wordmark as halftone dots that part around the pointer.
// Adapted from Halftone Wordmark Footer by @kedhareswer:
// https://21st.dev/@kedhareswer/components/halftone-wordmark-footer

const INK = [238, 220, 255] // --lilac
const WARM = [255, 201, 61] // --yellow
const PUSH = 80 // How far the pointer reaches, in px
const RING = 900 // How long a click's shock ring lasts, in ms
const STEP = 1000 / 60

const footer = document.querySelector('footer')
const wordmark = footer.querySelector('.wordmark')
const image = wordmark.querySelector('img')
const canvas = wordmark.querySelector('canvas')
const context = canvas.getContext('2d')
const still = matchMedia('(prefers-reduced-motion: reduce)')

let dots = []
let width, height
let pointer = null
let ring = null
let frame = 0
let last = 0

// Each dot is sized by how much of its cell the letters cover.
function layout() {
  const box = canvas.getBoundingClientRect()
  const letters = image.getBoundingClientRect()
  width = box.width
  height = box.height
  if (!width || !height) return
  const scale = Math.min(devicePixelRatio || 1, 2)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  context.scale(scale, scale)

  const gap = Math.min(10, Math.max(4, width / 200))
  const columns = Math.ceil(width / gap)
  const rows = Math.ceil(height / gap)
  const mask = new OffscreenCanvas(columns * 3, rows * 3).getContext('2d', { willReadFrequently: true })
  mask.scale(3 / gap, 3 / gap)
  mask.imageSmoothingQuality = 'high'
  mask.drawImage(image, letters.left - box.left, letters.top - box.top, letters.width, letters.height)
  const { data } = mask.getImageData(0, 0, columns * 3, rows * 3)

  dots = []
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      let sum = 0
      for (let i = 0; i < 9; i++) sum += data[((row * 3 + Math.floor(i / 3)) * columns * 3 + column * 3 + i % 3) * 4 + 3]
      const coverage = sum / (9 * 255)
      if (coverage < .06) continue
      const x = (column + .5) * gap
      const y = (row + .5) * gap
      dots.push({ x, y, vx: 0, vy: 0, homeX: x, homeY: y, radius: Math.sqrt(coverage) * gap * .56 })
    }
  }
  draw()
}

function push(dot, x, y, force) {
  const distance = Math.hypot(x, y) + .001
  dot.vx += x / distance * force
  dot.vy += y / distance * force
}

// Moves every dot one step. Returns whether any is still moving.
function step(now) {
  const age = ring ? now - ring.start : RING
  if (age >= RING) ring = null
  let moving = Boolean(ring)
  for (const dot of dots) {
    if (ring) {
      const x = dot.homeX - ring.x
      const y = dot.homeY - ring.y
      const band = 1 - Math.abs(Math.hypot(x, y) - age * .9) / 26
      if (band > 0) push(dot, x, y, band * 3.2 * (1 - age / RING))
    }
    if (pointer) {
      const x = dot.x - pointer.x
      const y = dot.y - pointer.y
      const distance = Math.hypot(x, y)
      if (distance < PUSH) push(dot, x, y, (1 - distance / PUSH) * 2.6)
    }
    dot.vx = (dot.vx + (dot.homeX - dot.x) * .05) * .84
    dot.vy = (dot.vy + (dot.homeY - dot.y) * .05) * .84
    dot.x += dot.vx
    dot.y += dot.vy
    if (Math.abs(dot.vx) + Math.abs(dot.vy) > .02) moving = true
    else if (Math.abs(dot.homeX - dot.x) + Math.abs(dot.homeY - dot.y) < .5) {
      dot.x = dot.homeX
      dot.y = dot.homeY
    } else if (!pointer) moving = true // Pausing mid-swing, not at rest
  }
  return moving
}

function draw() {
  context.clearRect(0, 0, width, height)
  // Most dots are at home, so they share one path.
  const resting = new Path2D()
  for (const { x, y, homeX, homeY, radius } of dots) {
    const warmth = Math.min(1, Math.hypot(x - homeX, y - homeY) / 28)
    if (warmth < .02) {
      resting.moveTo(x + radius, y)
      resting.arc(x, y, radius, 0, 7)
      continue
    }
    context.fillStyle = `rgb(${INK.map((ink, i) => Math.round(ink + (WARM[i] - ink) * warmth))})`
    context.beginPath()
    context.arc(x, y, radius, 0, 7)
    context.fill()
  }
  context.fillStyle = `rgb(${INK})`
  context.fill(resting)
}

// Steps at a fixed rate, so the springs feel the same on a 120 Hz screen.
function animate(now) {
  let moving = true
  const steps = Math.min(3, Math.floor((now - last) / STEP))
  if (steps) {
    last = steps === 3 ? now : last + steps * STEP
    for (let i = 0; i < steps; i++) moving = step(now)
    draw()
  }
  frame = moving ? requestAnimationFrame(animate) : 0
}
function wake() {
  if (frame || still.matches) return
  last = performance.now()
  frame = requestAnimationFrame(animate)
}

const place = event => {
  const box = canvas.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}
footer.addEventListener('pointermove', event => {
  pointer = place(event)
  wake()
})
footer.addEventListener('pointerleave', () => {
  pointer = null
  wake()
})
footer.addEventListener('pointerdown', event => {
  if (event.target.closest('a')) return
  ring = { ...place(event), start: performance.now() }
  wake()
})

// Until the dots are ready, or if they can't be drawn, the plain wordmark shows.
image.decode().then(() => {
  layout()
  wordmark.classList.add('printed')
  new ResizeObserver(layout).observe(canvas)
}).catch(() => {})
