const flake = 'M0-5V5M-4.3-2.5 4.3 2.5M-4.3 2.5 4.3-2.5';

// A gentle fall while the globe rests. Positions are spread so a still frame looks like snowfall too.
const falling = Array.from({ length: 22 }, (_, i) => `
  <g transform="translate(${256 + (i * 83) % 208} ${40 + (i * 47) % 160}) scale(${.5 + (i % 4) * .17})">
    <circle class="sg-fall" r="3.4" style="animation-delay:${(i * -1.37).toFixed(2)}s;animation-duration:${6 + i % 4}s"/>
  </g>`).join('');

// Two rings of flakes turn at different speeds when the globe is shaken.
const ring = (count: number, seed: number) => Array.from({ length: count }, (_, i) => {
  const angle = i * 2.4 + seed;
  const radius = 24 + 88 * Math.sqrt((i + .5) / count);
  const at = [360 + Math.cos(angle) * radius, 140 + Math.sin(angle) * radius].map(value => value.toFixed(0)).join(' ');
  return i % 4 ? `<circle r="${1.6 + i % 3}" transform="translate(${at})"/>`
    : `<path fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" transform="translate(${at}) rotate(${i * 20}) scale(1.2)" d="${flake}"/>`;
}).join('');

const pine = (x: number, y: number, size: number) => `
  <g transform="translate(${x} ${y}) scale(${size})">
    <path fill="#3b3f9e" d="M-4 0V-12H4V0ZM-34-10Q-14-24-10-38L-24-36Q-8-52-6-64L-16-62Q-3-78 0-96 3-78 16-62L6-64Q8-52 24-36L10-38Q14-24 34-10 0-2-34-10Z"/>
    <path fill="#fff" d="M0-96Q3-78 16-62 6-66 2-72-4-64-16-62-3-78 0-96ZM-24-36Q-13-45-9-54-4-46 4-49 10-46 24-36 12-40 6-36-2-43-10-36-16-39-24-36ZM-34-10Q-20-19-14-28-6-20 2-24 12-20 18-24 26-16 34-10 22-15 14-11 4-18-6-11-18-17-34-10Z"/>
  </g>`;

const penguin = `
  <g class="sg-waddle">
    <ellipse cx="-11" cy="-2" rx="11" ry="5" fill="#ff9a3c"/><ellipse cx="11" cy="-2" rx="11" ry="5" fill="#ff9a3c"/>
    <path fill="url(#__scene__-coat)" d="M-24-4C-36-28-31-82 0-83 31-82 36-28 24-4Q0 4-24-4Z"/>
    <path fill="#fff" d="M-17-5C-27-24-21-46-13-49-23-60-15-73-6-70Q0-67 6-70C15-73 23-60 13-49 21-46 27-24 17-5Q0 1-17-5Z"/>
    <path fill="#dcd8fb" d="M-17-5C-20-12-21-18-21-24-12-12 12-12 21-24 21-18 20-12 17-5Q0 1-17-5Z"/>
    <g fill="#1d1f58"><circle cx="-8" cy="-59" r="3.4"/><circle cx="8" cy="-59" r="3.4"/></g><g fill="#fff"><circle cx="-7" cy="-60.3" r="1.1"/><circle cx="9" cy="-60.3" r="1.1"/></g>
    <path fill="#ff9a3c" d="M-6-55Q0-59 6-55 3-48 0-47-3-48-6-55Z"/><path fill="#e0722a" d="M-6-55Q0-52 6-55 3-48 0-47-3-48-6-55Z"/>
    <g fill="#ff8fa8" opacity=".7"><ellipse cx="-14" cy="-52" rx="4" ry="2.6"/><ellipse cx="14" cy="-52" rx="4" ry="2.6"/></g>
    <g class="sg-wing"><path fill="#2c3290" d="M-25-46C-40-38-46-24-42-14-34-16-26-24-23-34Z"/></g>
    <g class="sg-wave"><path fill="#2c3290" d="M25-46C42-50 52-62 52-73 42-74 30-64 23-54Z"/></g>
    <path fill="#e02a50" d="M-25-46Q0-34 25-46L26-37Q0-25-26-37Z"/><path class="sg-scarf" fill="#c21a42" d="M12-37L22-39 27-17 23-20 20-15 16-19 13-15Z"/>
    <path fill="#e02a50" d="M-24-68C-22-94 22-94 24-68Q0-78-24-68Z"/><path fill="#fff" d="M-26-66Q0-79 26-66L24-60Q0-72-24-60Z"/><circle cx="0" cy="-92" r="7" fill="#fff"/>
  </g>`;

/** The window sill is the gallery banner. The globe sits on it and shares its viewBox. */
export const snowGlobe = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-sky" x2="0" y2="1"><stop stop-color="#3a3aa6"/><stop offset=".45" stop-color="#8568e2"/><stop offset=".8" stop-color="#ffb3cf"/><stop offset="1" stop-color="#ffe0d2"/></linearGradient>
    <linearGradient id="__scene__-coat" x2="1"><stop stop-color="#4149b4"/><stop offset="1" stop-color="#23276f"/></linearGradient>
    <linearGradient id="__scene__-base" x2="1"><stop stop-color="#8f1237"/><stop offset=".3" stop-color="#ee3f63"/><stop offset=".65" stop-color="#cf2147"/><stop offset="1" stop-color="#7a0d30"/></linearGradient>
    <linearGradient id="__scene__-gold" x2="1"><stop stop-color="#d98a2b"/><stop offset=".35" stop-color="#ffe9a3"/><stop offset=".7" stop-color="#ffc24d"/><stop offset="1" stop-color="#c06f1f"/></linearGradient>
    <radialGradient id="__scene__-glass"><stop offset=".78" stop-color="#fff" stop-opacity="0"/><stop offset=".95" stop-color="#d8d4ff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity=".85"/></radialGradient>
    <clipPath id="__scene__-ball"><circle cx="360" cy="140" r="119"/></clipPath>
  </defs>
  <!-- Lights along the window. -->
  <path fill="none" stroke="#4b4aa8" stroke-width="2" d="M0 18Q92 62 180 20 268 58 360 18 452 58 540 20 628 62 720 18"/>
  ${[[30, 31], [68, 38], [110, 39], [150, 31], [212, 30], [250, 35], [470, 35], [508, 31], [570, 31], [610, 39], [652, 38]].map(([x, y], i) => `
    <g transform="translate(${x} ${y})"><circle class="sg-bulb" r="13" cy="7" fill="${['#ff8fa8', '#ffd166', '#9ff0ea'][i % 3]}" opacity=".35" style="animation-delay:${(i * -.8).toFixed(1)}s"/><path fill="#4b4aa8" d="M-3-2H3V2H-3Z"/><path fill="${['#ff4f78', '#ffc13d', '#4fd6cf'][i % 3]}" d="M-3 2H3C7 7 5 14 0 16-5 14-7 7-3 2Z"/></g>`).join('')}
  <g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7">
    <path class="sg-steam" d="M96 178C86 166 104 158 95 144"/><path class="sg-steam" style="animation-delay:-1.9s" d="M118 176C108 162 128 154 117 136"/>
  </g>
  <g class="sg-globe" data-effect>
    <g clip-path="url(#__scene__-ball)">
      <path fill="url(#__scene__-sky)" d="M236 16H484V264H236Z"/>
      <g fill="#fff"><circle cx="300" cy="62" r="1.8"/><circle cx="332" cy="44" r="1.3"/><circle cx="372" cy="56" r="1.7"/><circle cx="278" cy="98" r="1.4"/><circle cx="342" cy="86" r="1.2"/><circle cx="440" cy="118" r="1.5"/></g>
      <path fill="#fff3cf" d="M428 60A22 22 0 1 0 446 92 18 18 0 0 1 428 60Z"/>
      <path fill="#b79bf0" d="M230 186 278 128 304 158 338 112 378 162 410 134 490 196V230H230Z"/><path fill="#f6eeff" d="M278 128 294 147 283 143 276 150 266 143ZM338 112 358 137 346 132 338 141 330 131 320 136ZM410 134 428 148 416 147 408 152 398 145Z"/>
      ${pine(268, 208, .72)}${pine(456, 206, .74)}${pine(432, 200, .5)}
      <!-- Cabin. -->
      <g fill="#fff" opacity=".8"><circle class="sg-smoke" cx="336" cy="136" r="5"/><circle class="sg-smoke" cx="336" cy="136" r="6" style="animation-delay:-1.4s"/><circle class="sg-smoke" cx="336" cy="136" r="5" style="animation-delay:-2.8s"/></g>
      <path fill="#7a2f4e" d="M330 140H342V162H330Z"/><path fill="#fff" d="M328 137H344V143H328Z"/>
      <path fill="#a8405a" d="M284 172H346V212H284Z"/><path fill="#8c2f4d" d="M284 180H346V183H284ZM284 191H346V194H284ZM284 202H346V205H284Z"/>
      <path class="sg-window" fill="#ffd766" d="M293 182H309V198H293Z"/><path fill="none" stroke="#fff4e4" stroke-width="2" d="M293 182H309V198H293ZM301 182V198M293 190H309"/><path fill="#5a1f3e" d="M320 184H336V212H320Z"/><circle cx="332" cy="199" r="1.4" fill="#ffd766"/>
      <path fill="#fff" d="M315 144 356 174Q354 182 346 178 340 184 332 178 324 184 315 178 306 184 298 178 290 184 284 178 276 182 274 174Z"/><path fill="#d9cffb" d="M315 144 356 174Q354 182 346 178L315 154Z"/>
      <path fill="#fff" d="M230 214Q290 188 356 206 420 190 490 214V270H230Z"/><path fill="#e2dafc" d="M230 234Q300 214 372 230 430 218 490 234V270H230Z"/>
      <g fill="#fff">${falling}</g>
      <g transform="translate(392 226)">
        <ellipse class="sg-shadow" rx="30" ry="5" fill="#a99be6" opacity=".6"/>
        <g class="sg-tumble">${penguin}</g>
      </g>
      <g class="sg-storm" fill="#fff"><g class="sg-swirl">${ring(56, 0)}</g><g class="sg-swirl sg-slow">${ring(46, 1.3)}</g></g>
    </g>
    <circle cx="360" cy="140" r="120" fill="url(#__scene__-glass)"/><circle cx="360" cy="140" r="120" fill="none" stroke="#fff" stroke-width="2" opacity=".9"/>
    <path fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".75" d="M262 116Q276 66 318 46"/><path fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75" d="M258 140v3"/><path fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5" d="M458 176Q446 208 420 226"/>
    <path fill="url(#__scene__-base)" d="M292 242H428C430 258 446 268 450 286Q451 294 442 294H278Q269 294 270 286C274 268 290 258 292 242Z"/>
    <path fill="url(#__scene__-gold)" d="M286 236Q360 248 434 236Q439 242 434 248 360 260 286 248 281 242 286 236ZM272 281Q360 292 448 281L450 288Q360 299 270 288Z"/>
    <path fill="url(#__scene__-gold)" d="M360 256 364.5 265.5 375 266.5 367 273 369.5 283 360 277.5 350.5 283 353 273 345 266.5 355.5 265.5Z"/>
  </g>
</svg>`;
