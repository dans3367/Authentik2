const star = 'M0-11 3-4 11-3.4 5 2 7 10 0 5.6-7 10-5 2-11-3.4-3-4Z';
const heart = 'M0 9C-14 0-11-11-5-10-1.6-10 0-7 0-5.6 0-7 1.6-10 5-10 11-11 14 0 0 9Z';
const flower = [0, 72, 144, 216, 288].map(angle => `<ellipse cy="-7" rx="5" ry="6.5" transform="rotate(${angle})"/>`).join('');
const card = (suit: string, fill: string) =>
  `<rect x="-13" y="-18" width="26" height="36" rx="4" fill="#fffdf4" stroke="#d6ddc9"/><path fill="${fill}" transform="scale(.9)" d="${suit}"/>`;

// Everything leaves the hat together. x and y are the top of each arc, relative to the brim.
const treats: [number, number, number, string][] = [
  [-150, -96, -300, card(heart, '#f0426e')], [146, -110, 280, card(star, '#25143d')], [-84, -152, 220, card(star, '#25143d')], [92, -150, -240, card(heart, '#f0426e')],
  [-118, -140, 200, `<g fill="#ff7fb0">${flower}</g><circle r="4.5" fill="#ffd166"/>`], [180, -62, 260, `<g fill="#ff7fb0">${flower}</g><circle r="4.5" fill="#ffd166"/>`],
  [-190, -52, -220, `<g fill="#c79bff">${flower}</g><circle r="4.5" fill="#ffd166"/>`], [120, -78, 180, `<g fill="#c79bff">${flower}</g><circle r="4.5" fill="#ffd166"/>`],
  ...[[-60, -170], [58, -174], [-168, -130], [170, -140], [-104, -66], [84, -48], [-214, -96], [214, -100], [-46, -128], [136, -168]].map(([x, y], i): [number, number, number, string] =>
    [x, y, i % 2 ? 300 : -260, `<path fill="${['#ffd166', '#ff8fbd', '#fff6d6'][i % 3]}" transform="scale(${.7 + i % 3 * .2})" d="${i % 4 ? star : heart}"/>`]),
];

const dove = `
  <path fill="#fff" d="M-26 7L-14 1C-6-9 10-11 18-5 21-8 27-7 28-2L34 1 28 3C22 14 2 16-12 9L-28 13Z"/><circle cx="24" cy="-2" r="1.6" fill="#25143d"/><path fill="#ffb03b" d="M28-2 35 1 28 3Z"/>
  <path class="hp-flap" fill="#e4f7ff" d="M8 0C6-18-6-30-20-34-20-20-12-4-2 4Z"/>`;

/** The stage is the gallery banner. The hat stands on its table and shares its viewBox. */
export const hocusPocus = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-felt" x2="1"><stop stop-color="#120a26"/><stop offset=".3" stop-color="#4b2f7d"/><stop offset=".6" stop-color="#2a1850"/><stop offset="1" stop-color="#0f0820"/></linearGradient>
    <linearGradient id="__scene__-band" x2="1"><stop stop-color="#c22460"/><stop offset=".3" stop-color="#ff7fa8"/><stop offset=".65" stop-color="#ef3f78"/><stop offset="1" stop-color="#a5174e"/></linearGradient>
    <linearGradient id="__scene__-fur" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".65" stop-color="#fdf6ff"/><stop offset="1" stop-color="#d9cdf2"/></linearGradient>
    <radialGradient id="__scene__-glow"><stop stop-color="#fff4c2" stop-opacity=".95"/><stop offset=".5" stop-color="#ffd166" stop-opacity=".4"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient>
    <radialGradient id="__scene__-smoke"><stop stop-color="#fff"/><stop offset=".55" stop-color="#efe2ff" stop-opacity=".85"/><stop offset="1" stop-color="#cfa9ff" stop-opacity="0"/></radialGradient>
    <clipPath id="__scene__-opening"><path d="M200-120H520V203H434A74 11 0 0 1 286 203H200Z"/></clipPath>
  </defs>
  <g fill="#f4ffe0">${[[262, 60, .7], [300, 150, .5], [446, 98, .7], [424, 44, .5], [286, 100, .4], [474, 214, .5], [240, 220, .5], [166, 160, .7], [196, 190, .4]].map(([x, y, size], i) => `
    <g transform="translate(${x} ${y}) scale(${size})"><path class="hp-spark" style="animation-delay:${(i * -.83).toFixed(2)}s" d="M0-13Q1-1 11 0 1 1 0 13-1 1-11 0-1-1 0-13"/></g>`).join('')}
  </g>
  <ellipse class="hp-flash" cx="360" cy="176" rx="150" ry="140" fill="url(#__scene__-glow)"/>
  <g transform="translate(360 150)"><g class="hp-dove hp-left"><g transform="scale(-1 1)">${dove}</g></g><g class="hp-dove hp-right">${dove}</g></g>
  <g fill="url(#__scene__-smoke)">${[[300, 184, 44, -78, -30], [326, 168, 52, -46, -70], [362, 160, 60, 4, -86], [398, 168, 50, 52, -66], [424, 186, 42, 84, -24]].map(([x, y, r, dx, dy]) =>
    `<circle class="hp-puff" cx="${x}" cy="${y}" r="${r}" style="--x:${dx}px;--y:${dy}px;transform-origin:${x}px ${y}px"/>`).join('')}
  </g>
  <g class="hp-hat">
    <ellipse cx="360" cy="204" rx="97" ry="18" fill="#1a0f33"/><ellipse cx="360" cy="201" rx="97" ry="18" fill="url(#__scene__-felt)"/>
    <ellipse cx="360" cy="201" rx="76" ry="12" fill="#0c0618"/>
    <g clip-path="url(#__scene__-opening)">
      <g class="hp-rabbit"><g class="hp-breath">
        <g class="hp-ear"><path fill="url(#__scene__-fur)" d="M334 90C314 66 306 26 322 14 342 10 356 50 356 84Z"/><path fill="#ff9fc0" d="M336 78C323 58 317 33 324 25 336 26 346 56 347 78Z"/></g>
        <g class="hp-ear hp-flop"><path fill="url(#__scene__-fur)" d="M364 84C364 48 380 10 400 14 416 26 404 68 386 90Z"/><path fill="#ff9fc0" d="M373 79C374 54 386 27 397 26 404 35 396 62 384 80Z"/></g>
        <path fill="url(#__scene__-fur)" d="M322 146C308 168 304 196 304 232H416C416 196 412 168 398 146Z"/>
        <path fill="#6d35d6" d="M306 196C310 178 316 164 324 156L352 232H304ZM414 196C410 178 404 164 396 156L368 232H416Z"/><path fill="#ffd166" d="M324 156L334 158 356 226 352 232ZM396 156L386 158 364 226 368 232Z"/>
        <path fill="url(#__scene__-fur)" d="M310 122C308 96 330 76 360 76S412 96 410 122C409 148 386 160 360 160S311 148 310 122Z"/>
        <g class="hp-eyes"><ellipse cx="340" cy="116" rx="8" ry="10" fill="#25143d"/><ellipse cx="380" cy="116" rx="8" ry="10" fill="#25143d"/><circle cx="343" cy="112" r="3" fill="#fff"/><circle cx="383" cy="112" r="3" fill="#fff"/><circle cx="338" cy="120" r="1.5" fill="#fff"/><circle cx="378" cy="120" r="1.5" fill="#fff"/></g>
        <path fill="none" stroke="#ffd166" stroke-width="2.5" d="M380 102A14 14 0 1 1 379.9 102M392 124Q404 142 398 162"/>
        <path fill="#fffdf6" stroke="#cbbde8" stroke-width="1" d="M353 140H367V148Q367 151 363.5 151 360 151 360 148 360 151 356.5 151 353 151 353 148ZM360 140V148"/>
        <path fill="#fff" d="M360 132C354 145 340 143 340 134 341 128 352 126 360 129 368 126 379 128 380 134 380 143 366 145 360 132Z"/><path fill="none" stroke="#7a5f9e" stroke-width="2" stroke-linecap="round" d="M344 139Q353 145 360 135 367 145 376 139"/>
        <path fill="#ff6f9c" d="M353 126Q360 122 367 126 366 132 360 134 354 132 353 126Z"/>
        <g fill="#ff9fc0" opacity=".6"><ellipse cx="324" cy="133" rx="8" ry="5"/><ellipse cx="396" cy="133" rx="8" ry="5"/></g>
        <path fill="#ef3f78" d="M360 169C346 156 334 156 334 170S346 184 360 171C374 184 386 184 386 170S374 156 360 169Z"/><path fill="#a5174e" d="M338 168Q348 166 356 170 347 172 339 173ZM382 168Q372 166 364 170 373 172 381 173Z"/><rect x="354" y="163" width="12" height="14" rx="4" fill="#ff7fa8"/>
      </g></g>
      <g class="hp-shade"><path fill="#0c0618" opacity=".28" d="M286 194Q360 218 434 194V216H286Z"/></g>
    </g>
    <path fill="url(#__scene__-felt)" d="M286 205Q360 224 434 205C433 230 440 250 448 264Q360 288 272 264C280 250 287 230 286 205Z"/>
    <path fill="none" stroke="#1a0f33" stroke-width="7" d="M264 206.5C286 224 434 224 456 206.5"/><path fill="none" stroke="#7a56b8" stroke-width="2.5" stroke-linecap="round" d="M268 206C292 220 428 220 452 206"/>
    <path fill="url(#__scene__-band)" d="M286 216Q360 236 434 216L436 236Q360 257 284 236Z"/><path fill="#ffd166" transform="translate(360 238) scale(1.15)" d="${star}"/>
    <path fill="none" stroke="#b9a0e8" stroke-width="4" stroke-linecap="round" opacity=".4" d="M296 246Q292 256 288 262"/>
    <g class="hp-paws" fill="#fff" stroke="#cbbde8" stroke-width="1.5"><path d="M300 208C297 194 306 187 317 188S332 197 330 210C326 220 304 219 300 208ZM420 208C423 194 414 187 403 188S388 197 390 210C394 220 416 219 420 208Z"/><path fill="none" stroke-linecap="round" d="M310 207v7M320 208v7M400 208v7M410 207v7"/></g>
  </g>
  <g transform="translate(360 190)">${treats.map(([x, y, turn, art]) => `
    <g class="hp-treat" style="--x:${x}px;--y:${y}px;--turn:${turn}deg">${art}</g>`).join('')}
  </g>
  <!-- The wand's tip points at the brim. -->
  <g transform="translate(486 142)"><g class="hp-wand" data-effect><g class="hp-float">
    <circle class="hp-tip" cx="-24" cy="30" r="24" fill="url(#__scene__-glow)"/>
    <path stroke="#1a0f33" stroke-width="9" stroke-linecap="round" d="M-22 28 24-34"/><path stroke="#5b3d92" stroke-width="2.5" stroke-linecap="round" d="M-18 19 19-31"/>
    <path stroke="#fffdf4" stroke-width="9" stroke-linecap="round" d="M-24 30-17 21M18-26 24-34"/>
    <path fill="#fff6c9" transform="translate(-26 33) scale(1.1)" d="${star}"/>
  </g></g></g>
  <!-- Footlights. -->
  ${[30, 82, 134, 586, 638, 690].map((x, i) => `<g transform="translate(${x} 302)"><circle class="hp-bulb" r="19" fill="url(#__scene__-glow)" style="animation-delay:${i * -.55}s"/><path fill="#d98f2b" d="M-10 2H10L8 10H-8Z"/><circle r="6.5" cy="-1" fill="#fff1b0"/></g>`).join('')}
</svg>`;
