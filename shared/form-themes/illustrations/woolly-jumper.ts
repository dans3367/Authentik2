// Bands of Fair Isle, cast on at the hem. Each one appears as its row is finished.
const rows = [
  ['#b51f3a', '<path stroke="#8c1329" stroke-width="3" d="M280 0V16" /><path stroke="#8c1329" stroke-width="3" stroke-dasharray="3 5" fill="none" transform="translate(0 8)" d="M280 0H440" style="stroke-width:16px"/>'],
  ['#fff3dc', '<path fill="none" stroke="#b51f3a" stroke-width="3.5" d="M276 12 284 4 292 12 300 4 308 12 316 4 324 12 332 4 340 12 348 4 356 12 364 4 372 12 380 4 388 12 396 4 404 12 412 4 420 12 428 4 436 12 444 4"/>'],
  ['#1f5a4c', '<path stroke="#ffc23d" stroke-width="7" stroke-dasharray="7 9" d="M276.5 8H444"/>'],
  ['#d3273f', `<g fill="#fff3dc">${[288, 312, 336, 360, 384, 408, 432].map(x => `<path d="M${x} 1 ${x + 4} 6 ${x + 9} 8 ${x + 4} 10 ${x} 15 ${x - 4} 10 ${x - 9} 8 ${x - 4} 6Z"/>`).join('')}</g>`],
  ['#fff3dc', '<path stroke="#1f5a4c" stroke-width="5" stroke-dasharray="5 5" d="M277.5 5H444"/><path stroke="#1f5a4c" stroke-width="5" stroke-dasharray="5 5" d="M282.5 11H444"/>'],
  ['#ffc23d', '<path fill="none" stroke="#b51f3a" stroke-width="3" d="M276 4 284 12 292 4 300 12 308 4 316 12 324 4 332 12 340 4 348 12 356 4 364 12 372 4 380 12 388 4 396 12 404 4 412 12 420 4 428 12 436 4"/>'],
  ['#d3273f', '<path stroke="#ff8d8d" stroke-width="3" stroke-dasharray="3 13" d="M280 5H444"/><path stroke="#ff8d8d" stroke-width="3" stroke-dasharray="3 13" d="M288 12H444"/>'],
  ['#d3273f', ''],
].map(([color, pattern], i) => `<g class="wj-row" style="--i:${i}"><g transform="translate(0 ${242 - i * 16})"><path fill="${color}" d="M270-.5H450V16.5H270Z"/>${pattern}<path fill="url(#__scene__-stitch)" d="M270 0H450V16H270Z"/></g></g>`).join('');

const arm = (side: 'left' | 'right') => `
  <g class="wj-arm wj-${side}">
    <path stroke="#efdcbc" stroke-width="29" stroke-linecap="round" d="M300 170 329 194"/><path stroke="#fff8ea" stroke-width="25" stroke-linecap="round" d="M300 169 328 192"/>
    <g class="wj-sleeve" fill="none" stroke-linecap="round"><path stroke="#d3273f" stroke-width="30" d="M300 169 326 191"/><g stroke-linecap="butt"><path stroke="#fff3dc" stroke-width="30" d="M313 180 318 184"/><path stroke="#1f5a4c" stroke-width="30" d="M318 184 323 188"/><path stroke="#b51f3a" stroke-width="31" d="M329 193 337 200"/></g></g>
    <path fill="#3b2c35" d="M330 183C341 181 352 192 351 203 349 212 337 213 330 207 324 200 323 189 330 183Z"/><path stroke="#6a5360" stroke-width="2.5" stroke-linecap="round" d="M343 200 349 207"/>
  </g>`;

const lamb = (x: number, color: string, stripe: string, delay: number) => `
  <g transform="translate(${x} 184)"><g class="wj-lamb" style="--late:${delay}">
    <path fill="#fff8ea" d="M0 16A10.8 10.8 0 0 1 16.7 21.1A9.8 9.8 0 0 1 25.6 34.2A9.4 9.4 0 0 1 22.5 49A10.4 10.4 0 0 1 8.9 58.7A11 11 0 0 1 -8.9 58.7A10.4 10.4 0 0 1 -22.5 49A9.4 9.4 0 0 1 -25.6 34.2A9.8 9.8 0 0 1 -16.7 21.1A10.8 10.8 0 0 1 0 16Z"/><path fill="${color}" d="M-24 28Q0 18 24 28V66H-24Z"/><path stroke="${stripe}" stroke-width="6" d="M-24 38H24"/>
    <path fill="#4a3842" d="M-14-4Q-34-10-34 1-28 9-13 5ZM14-4Q34-10 34 1 28 9 13 5Z"/><path fill="#ff9fb0" d="M-17 0Q-28-4-29 1-25 5-16 3ZM17 0Q28-4 29 1 25 5 16 3Z"/>
    <path fill="#4a3842" d="M0-16C16-16 17-2 15 8 13 20 7 25 0 25S-13 20-15 8C-17-2-16-16 0-16Z"/><path fill="#fff8ea" d="M0 -21A8.2 8.2 0 0 1 11.7 -18A5 5 0 0 1 14.6 -11.2A6.6 6.6 0 0 1 6.5 -5.8A8.9 8.9 0 0 1 -6.5 -5.8A6.6 6.6 0 0 1 -14.6 -11.2A5 5 0 0 1 -11.7 -18A8.2 8.2 0 0 1 0 -21Z"/>
    <path fill="${color}" d="M-17-12C-17-34 17-34 17-12Z"/><path fill="none" stroke="${stripe}" stroke-width="7" stroke-linecap="round" d="M-15-12Q0-17 15-12"/><circle cy="-32" r="7.5" fill="${stripe}"/>
    <g fill="#fff"><circle cx="-6.5" cy="3" r="4.6"/><circle cx="6.5" cy="3" r="4.6"/></g><g fill="#241a20"><circle cx="-5.5" cy="3" r="2.6"/><circle cx="5.5" cy="3" r="2.6"/></g>
    <path fill="#ff9fb0" d="M-3 11H3L0 14Z"/><path fill="none" stroke="#ff9fb0" stroke-width="2" stroke-linecap="round" d="M-5 17Q0 21 5 17"/>
    <path fill="#3b2c35" d="M-21 24Q-14 20-11 26V36H-22ZM21 24Q14 20 11 26V36H22Z"/>
  </g></g>`;

const hearts = [[-104, -40], [-78, -92], [-34, -70], [34, -74], [80, -96], [106, -44]].map(([x, y], i) =>
  `<path class="wj-heart" fill="${['#d3273f', '#ffc23d', '#fff8ea'][i % 3]}" style="--x:${x}px;--y:${y}px" d="M0 9C-17-2-11-13-4-11-1-10 0-7 0-6 0-7 1-10 4-11 11-13 17-2 0 9Z"/>`).join('');

/** The hills are the gallery banner. The sheep stands on the grass and shares its viewBox. */
export const woollyJumper = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-wool" x2="0" y2="1"><stop stop-color="#fffdf6"/><stop offset=".6" stop-color="#fff3dd"/><stop offset="1" stop-color="#e5cfab"/></linearGradient>
    <radialGradient id="__scene__-yarn" cx=".35" cy=".3" r=".8"><stop stop-color="#f0485c"/><stop offset="1" stop-color="#b51f3a"/></radialGradient>
    <pattern id="__scene__-stitch" width="8" height="8" patternUnits="userSpaceOnUse"><path fill="none" stroke="#3a0713" stroke-width="1.2" opacity=".2" d="M0 1 4 6 8 1"/></pattern>
    <clipPath id="__scene__-jumper"><path d="M330 134C306 140 291 154 287 178 283 204 286 232 294 252Q360 266 426 252C434 232 437 204 433 178 429 154 414 140 390 134 372 146 348 146 330 134Z"/></clipPath>
    <clipPath id="__scene__-wall"><path d="M0 0H720V214H0Z"/></clipPath>
  </defs>
  <!-- Clouds drift past, and lambs hide behind the wall. -->
  <g fill="#fffaf0"><path class="wj-cloud" d="M84 62Q86 46 104 48 114 30 134 40 152 36 156 52 170 52 168 64 166 70 158 70H94Q82 70 84 62Z"/><path class="wj-cloud" style="animation-delay:-8s" d="M520 48Q522 36 536 38 546 24 562 33 576 30 580 42 592 42 590 51 588 56 582 56H528Q518 56 520 48Z"/></g>
  <g clip-path="url(#__scene__-wall)">${lamb(174, '#1f7a68', '#ffc23d', 0)}${lamb(536, '#ef9a1a', '#b51f3a', 1)}</g>
  <g transform="translate(242 206)"><g class="wj-robin"><path stroke="#5a3a26" stroke-width="2" d="M-3 5V12M3 5V12"/><path fill="#80573a" d="M-13-6C-13-20 9-22 12-8L26-2 13 4C8 9-13 8-13-6Z"/><path fill="#e4532a" d="M-13-8C-12-14-2-14 0-5 0 4-8 7-11 3Z"/><path fill="#d99412" d="M-12-11-20-8-12-6Z"/><circle cx="-7" cy="-12" r="1.8" fill="#241a20"/></g></g>
  <ellipse class="wj-shadow" cx="360" cy="286" rx="78" ry="9" fill="#33451c" opacity=".45"/>
  <!-- One strand runs from the ball to the needles. -->
  <path class="wj-strand" fill="none" stroke="#d3273f" stroke-width="3" stroke-linecap="round" d="M362 212C376 262 420 246 440 270S470 290 482 276"/>
  <g transform="translate(486 266)"><ellipse cy="19" rx="24" ry="5" fill="#33451c" opacity=".45"/><g class="wj-ball"><circle r="21" fill="url(#__scene__-yarn)"/><path fill="none" stroke="#ff8d8d" stroke-width="2.2" stroke-linecap="round" d="M-18-8Q-2-20 14-14M-20 1Q0-15 20-4M-17 10Q3-6 20 5M-4 20Q-14 2-8-18M5 20Q-5 2 2-20"/></g></g>
  <g transform="translate(360 104)">${hearts}</g>
  <g class="wj-sheep" data-effect>
    <path stroke="#3b2c35" stroke-width="17" stroke-linecap="round" d="M336 244V272M384 244V272"/><path fill="#241a20" d="M325 272H347L349 285H323ZM373 272H395L397 285H371Z"/><path stroke="#6a5360" stroke-width="2" d="M336 275V285M384 275V285"/>
    <g class="wj-breathe">
      <path fill="url(#__scene__-wool)" d="M360 144A19.4 19.4 0 0 1 390.7 150.2A18.1 18.1 0 0 1 414.3 167.3A16.5 16.5 0 0 1 425.5 191.5A16.1 16.1 0 0 1 421.7 217.1A17.3 17.3 0 0 1 403.8 238.4A18.9 18.9 0 0 1 375.8 250.4A19.6 19.6 0 0 1 344.2 250.4A18.9 18.9 0 0 1 316.2 238.4A17.3 17.3 0 0 1 298.3 217.1A16.1 16.1 0 0 1 294.5 191.5A16.5 16.5 0 0 1 305.7 167.3A18.1 18.1 0 0 1 329.3 150.2A19.4 19.4 0 0 1 360 144Z"/>
      <g fill="none" stroke="#dcc49c" stroke-width="3" stroke-linecap="round"><path d="M304 212Q300 200 311 200 320 202 316 211M404 214Q400 202 411 202 420 204 416 213M322 236Q318 226 328 226 336 228 333 235M386 238Q382 228 392 228 400 230 397 237M350 228Q346 217 357 217 366 219 362 228"/></g>
      <g class="wj-jumper"><g clip-path="url(#__scene__-jumper)">${rows}</g><g class="wj-collar"><path fill="none" stroke="#b51f3a" stroke-width="15" stroke-linecap="round" d="M330 139Q360 156 390 139"/><path fill="none" stroke="#8c1329" stroke-width="13" stroke-dasharray="2.5 4.5" d="M330 139Q360 156 390 139"/></g></g>
      <g class="wj-head">
        <g class="wj-ear"><path fill="#3b2c35" d="M333 92C312 78 288 86 287 97 292 112 318 114 334 106Z"/><path fill="#f58ea0" d="M325 96Q306 88 296 97 304 106 326 103Z"/></g>
        <g transform="matrix(-1 0 0 1 720 0)"><g class="wj-ear" style="animation-delay:-1.3s"><path fill="#3b2c35" d="M333 92C312 78 288 86 287 97 292 112 318 114 334 106Z"/><path fill="#f58ea0" d="M325 96Q306 88 296 97 304 106 326 103Z"/></g></g>
        <path fill="#3b2c35" d="M360 66C389 66 394 88 391 106 389 126 383 150 360 150S331 126 329 106C326 88 331 66 360 66Z"/>
        <path fill="#5b4652" d="M360 120C376 120 382 128 379 137 376 146 369 150 360 150S344 146 341 137C338 128 344 120 360 120Z"/>
        <path fill="url(#__scene__-wool)" d="M360 61A13 13 0 0 1 379.3 65A9.5 9.5 0 0 1 389.5 75A7.9 7.9 0 0 1 386 86.5A11.5 11.5 0 0 1 370.3 94A13.5 13.5 0 0 1 349.7 94A11.5 11.5 0 0 1 334 86.5A7.9 7.9 0 0 1 330.5 75A9.5 9.5 0 0 1 340.7 65A13 13 0 0 1 360 61Z"/><path fill="none" stroke="#dcc49c" stroke-width="2.5" stroke-linecap="round" d="M346 78Q343 70 351 70 358 72 355 78M368 80Q365 72 373 72 379 74 376 79"/>
        <g class="wj-focus"><g fill="#fff"><ellipse cx="346" cy="107" rx="8" ry="9"/><ellipse cx="374" cy="107" rx="8" ry="9"/></g><g fill="#241a20"><circle cx="347.5" cy="111" r="4.3"/><circle cx="372.5" cy="111" r="4.3"/></g><path fill="#3b2c35" d="M337 97H355V105Q346 101 337 105ZM365 97H383V105Q374 101 365 105Z"/><path fill="none" stroke="#ffb7c0" stroke-width="2.5" stroke-linecap="round" d="M353 138Q360 142 367 138"/></g>
        <g class="wj-joy"><path fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" d="M338 109Q346 99 354 109M366 109Q374 99 382 109"/><path fill="#7d1629" d="M348 134H372Q371 148 360 148T348 134Z"/><path fill="#ff8a93" d="M353 144Q360 138 367 144 364 148 360 148T353 144Z"/></g>
        <path fill="#f58ea0" d="M354 125H366L360 131Z"/>
        <g fill="none" stroke="#ffc23d" stroke-width="2.6"><circle cx="346" cy="108" r="12"/><circle cx="374" cy="108" r="12"/><path d="M358 106Q360 104 362 106M334 106 328 102M386 106 392 102"/></g>
      </g>
      <!-- Needles and the first few rows. -->
      <g class="wj-knitting">
        <path fill="#d3273f" d="M340 196H380L377 226H343Z"/><path fill="url(#__scene__-stitch)" d="M340 196H380L377 226H343Z"/><path stroke="#fff3dc" stroke-width="4" stroke-dasharray="4 4" d="M344 209H378"/>
        <g class="wj-needle"><path stroke="#a96a24" stroke-width="5" stroke-linecap="round" d="M330 212 392 172"/><path stroke="#f0bd6d" stroke-width="2" stroke-linecap="round" d="M332 210 391 172"/><circle cx="328" cy="213" r="5" fill="#1f7a68"/></g>
        <g class="wj-needle wj-other"><path stroke="#a96a24" stroke-width="5" stroke-linecap="round" d="M390 212 328 172"/><path stroke="#f0bd6d" stroke-width="2" stroke-linecap="round" d="M388 210 329 172"/><circle cx="392" cy="213" r="5" fill="#1f7a68"/></g>
      </g>
      ${arm('left')}<g transform="matrix(-1 0 0 1 720 0)">${arm('right')}</g>
    </g>
  </g>
</svg>`;
