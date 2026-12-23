// The tail is a tapering spiral. Both poses have the same points, so CSS can morph one into the other.
const steps = 44;
function tail(turn: number) {
  let x = 0, y = 0;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const angle = 2.7 - turn * t ** 1.3;
    const half = 13.5 * (1 - t) ** .9 + 2.5;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    const point = [[x - dy * half, y + dx * half], [x + dy * half, y - dx * half]];
    x += dx * 8.4 * (1 - t * .72);
    y += dy * 8.4 * (1 - t * .72);
    return point.map(edge => edge.map(value => value.toFixed(1)).join(' '));
  });
}
const rest = tail(9.4);
const loose = tail(7.8);

function slice(points: string[][], from: number, to: number) {
  const part = points.slice(from, to + 1);
  return `M${part.map(edge => edge[0]).join('L')}L${part.map(edge => edge[1]).reverse().join('L')}Z`;
}
const coil = (from: number, to: number, fill: string) =>
  `<path class="tc-coil" fill="${fill}" d="${slice(rest, from, to)}" style="--loose:path('${slice(loose, from, to)}')"/>`;

// Spines follow the curve of the back, tallest in the middle.
const crest = Array.from({ length: 13 }, (_, i) => {
  const at = (t: number) => [436, 398, 322, 286].reduce((sum, x, k) => sum + x * [1, 3, 3, 1][k] * t ** k * (1 - t) ** (3 - k), 0);
  const up = (t: number) => [102, 66, 66, 112].reduce((sum, y, k) => sum + y * [1, 3, 3, 1][k] * t ** k * (1 - t) ** (3 - k), 0);
  const [from, to] = [i / 13, (i + 1) / 13];
  const [dx, dy] = [at(to) - at(from), up(to) - up(from)];
  const size = (5 + 6 * Math.sin(Math.PI * (from + .04))) / Math.hypot(dx, dy);
  const tip = [at(to) - dx * .2 - dy * size, up(to) - dy * .2 + dx * size];
  return `M${[at(from), up(from) + 3]}L${tip.map(value => value.toFixed(1))} ${[at(to), up(to) + 3]}Z`;
}).join('').replace(/\d+\.\d{2,}/g, value => (+value).toFixed(1));

const leg = (skin: string, band: string) => `
  <path fill="${skin}" d="M-15-52C-24-34-14-18-9-8L-12 4Q-13 14-5 15L-2 7 1 15Q12 15 11 3L6-9C12-20 22-32 15-52Z"/>
  <path fill="${band}" d="M-16-32Q0-23 14-31L10-22Q-1-15-13-23ZM-9-9Q-1-5 7-10L9-3Q-1 2-11-2Z"/>`;

const motes = [[214, 66, .8], [262, 34, .5], [306, 92, .55], [448, 40, .8], [520, 62, .5], [548, 176, .75], [494, 214, .5], [188, 150, .5], [398, 26, .45], [590, 88, .6]];

/** The jungle is the gallery banner. This layer shares its viewBox so the chameleon stays on its branch
 * and the bug stays in reach at every form width. */
export const trueColors = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-skin" x2="0" y2="1">
      <stop stop-color="#7be36a"/><stop offset=".45" stop-color="#1fbd72"/><stop offset="1" stop-color="#078a68"/>
    </linearGradient>
    <linearGradient id="__scene__-head" x2=".3" y2="1">
      <stop stop-color="#8dea68"/><stop offset=".6" stop-color="#25c072"/><stop offset="1" stop-color="#0b9a6a"/>
    </linearGradient>
    <linearGradient id="__scene__-bark" x2="0" y2="1">
      <stop stop-color="#8a2a62"/><stop offset=".5" stop-color="#5c1553"/><stop offset="1" stop-color="#360b3d"/>
    </linearGradient>
    <clipPath id="__scene__-eye"><circle cx="476" cy="117.5" r="15"/></clipPath>
    <clipPath id="__scene__-body"><path d="M436 102C398 66 322 66 286 112 270 132 262 146 250 158L262 188C294 184 316 194 350 196 392 200 426 186 452 160Z"/></clipPath>
  </defs>
  <g fill="#fffbe0">
    ${motes.map(([x, y, size], i) => `
      <g transform="translate(${x} ${y}) scale(${size})"><circle class="tc-mote" r="4" style="animation-delay:${i * -1.3}s"/></g>`).join('')}
  </g>
  <!-- The bug is drawn first, so it disappears into the mouth. -->
  <g class="tc-prey">
    <g class="tc-hover"><g transform="translate(634 128)">
      <g fill="#fffdf2" stroke="#ffc9a8" stroke-width=".8"><path class="tc-wing" d="M0-6C-20-34-2-38 5-26 8-18 5-10 0-6Z"/><path class="tc-wing" d="M2-6C6-32 28-32 24-20 20-12 10-8 2-6Z"/></g>
      <path fill="#3d4be0" d="M-14 1C-14-9 12-11 15 0 12 11-13 11-14 1Z"/><path fill="#ffc02e" d="M-5-7Q-1 0-5 8L0 9Q4 0 0-8ZM6-7Q10 0 6 7L10 5Q14 0 10-5Z"/>
      <circle cx="-14" cy="0" r="6.5" fill="#35103d"/><circle cx="-16" cy="-2" r="1.8" fill="#fff"/>
      <path d="M-17-5Q-20-12-26-12M-14-6Q-15-13-20-17" fill="none" stroke="#35103d" stroke-width="1.6" stroke-linecap="round"/>
    </g></g>
  </g>
  <g class="tc-bough">
    <path fill="url(#__scene__-bark)" d="M-10 232C90 214 150 236 246 224 340 212 420 228 520 214 600 204 650 208 730 190V206C650 224 604 220 524 230 424 244 344 230 250 241 150 252 90 234-10 254Z"/>
    <path fill="none" stroke="#c64a7c" stroke-width="2" stroke-linecap="round" d="M20 232Q80 222 140 232M286 224Q340 218 384 224M462 224Q510 220 556 213M610 209Q650 206 690 199"/>
    <path fill="url(#__scene__-bark)" d="M520 216C548 200 552 184 580 174L584 179C562 190 556 208 540 222Z"/>
    <g fill="#fff0cf"><path d="M578 176C580 152 598 146 616 146 614 166 600 178 578 176Z"/><path fill="#ffb03b" d="M580 177C596 168 612 174 622 186 606 194 590 190 580 177Z"/></g>
    <g class="tc-lizard">
      <!-- Far legs sit behind the body. -->
      <g class="tc-flush" style="--turn:3">
        <g transform="translate(338 212) rotate(-8) scale(.92)">${leg('#067257', '#0a8d6c')}</g>
        <g transform="translate(442 208) rotate(-14) scale(.92)">${leg('#067257', '#0a8d6c')}</g>
      </g>
      <g transform="translate(268 169)"><g class="tc-tail">
        <g class="tc-sway"><g class="tc-flush" style="--turn:4">
          ${coil(0, steps, '#12a56d')}
          ${[6, 13, 20, 27, 34].map((at, i) => coil(at, at + 3, i % 2 ? '#ffd23f' : '#0ccabd')).join('')}
        </g></g>
      </g></g>
      <g class="tc-breath">
        <g class="tc-flush" style="--turn:2">
          <path fill="#ffb62e" d="${crest}"/>
          <path fill="url(#__scene__-skin)" d="M436 102C398 66 322 66 286 112 270 132 262 146 250 158L262 188C294 184 316 194 350 196 392 200 426 186 452 160Z"/>
          <g clip-path="url(#__scene__-body)">
            <path fill="#d6f27c" d="M262 190C300 176 330 184 362 182S424 172 452 150V206H262Z"/>
            <g class="tc-flush" style="--turn:3">
              <path fill="#0ccabd" d="M404 70C414 104 408 136 392 164 388 136 390 104 380 68ZM350 62C356 100 350 140 336 172 330 140 334 100 326 70ZM302 82C308 112 302 142 290 170 284 146 286 120 280 104Z"/>
              <path fill="#ffd23f" d="M394 70C401 100 398 118 392 138 390 114 392 96 387 70ZM342 68C347 100 343 122 337 146 334 118 338 96 333 68ZM296 92C301 114 297 132 290 150 289 130 290 116 287 100Z"/>
            </g>
            <g fill="#eaffb0" opacity=".8"><circle cx="366" cy="112" r="4"/><circle cx="374" cy="130" r="2.8"/><circle cx="362" cy="146" r="3.2"/><circle cx="314" cy="120" r="3.4"/><circle cx="320" cy="138" r="2.4"/><circle cx="310" cy="152" r="2.8"/><circle cx="418" cy="118" r="3"/><circle cx="414" cy="140" r="3.4"/></g>
          </g>
        </g>
      </g>
      <g class="tc-flush" style="--turn:3">
        <g transform="translate(296 218) rotate(6) scale(1.08)">${leg('#17ac6d', '#ffd23f')}</g>
        <g transform="translate(404 212) rotate(4) scale(1.02)">${leg('#17ac6d', '#ffd23f')}</g>
      </g>
      <g class="tc-nod"><g class="tc-head">
        <!-- The tongue lies along its own axis, so stretching it never bends the tip. -->
        <g transform="translate(518 143) rotate(-7)">
          <path class="tc-tongue" data-effect fill="#ff4f86" d="M0-4.5H100V4.5H0Z"/>
          <g class="tc-tip"><path fill="#ff2f71" d="M-8-6Q2-14 9-7 14 0 9 7 2 14-8 6Z"/><path fill="#ffa3bf" d="M-3-6Q3-9 6-5 1-5-3-3Z"/></g>
        </g>
        <g class="tc-flush" style="--turn:0">
          <path fill="#ffd23f" d="M396 62C410 58 420 62 430 68L444 82 426 128Z"/>
          <path fill="url(#__scene__-head)" d="M396 62C432 62 468 76 494 104 508 118 526 126 531 136 534 146 524 152 514 156 498 174 466 186 440 180 418 174 412 150 418 126 422 104 412 82 396 62Z"/>
          <path fill="#d6f27c" d="M527 144C500 154 470 152 446 142 436 154 434 168 440 180 466 186 498 174 514 156 522 153 529 150 531 144Z"/>
          <path fill="#0ccabd" d="M412 72C442 78 462 88 478 102 456 96 436 94 422 98 420 88 417 80 412 72ZM424 118Q432 126 446 128L440 138Q428 136 421 130Z"/>
          <path fill="none" stroke="#07664f" stroke-width="3.2" stroke-linecap="round" d="M526 143C500 154 470 152 447 138"/>
          <circle cx="517" cy="131" r="1.8" fill="#07664f"/>
          <circle cx="474" cy="119" r="23" fill="#0b9a6a"/><circle cx="475" cy="118" r="19.5" fill="#ffd23f"/><circle cx="476" cy="117.5" r="15" fill="#25c072"/>
        </g>
        <g class="tc-gaze"><circle cx="478" cy="117" r="10.5" fill="#fffbe8"/><circle cx="480" cy="117" r="7" fill="#35103d"/><circle cx="482.5" cy="114" r="2.3" fill="#fff"/></g>
        <g class="tc-flush" style="--turn:0" clip-path="url(#__scene__-eye)">
          <path class="tc-lid" fill="#1aad6b" stroke="#07664f" stroke-width="2.4" d="M457 97H494L495 113Q476 121 456 113Z"/>
        </g>
        <ellipse cx="458" cy="150" rx="9" ry="5" fill="#ff7f8e" opacity=".55"/>
      </g></g>
    </g>
  </g>
</svg>`;
