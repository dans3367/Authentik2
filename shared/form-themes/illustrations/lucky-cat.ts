const coin = `
  <ellipse rx="13" ry="13" fill="#f39a1f"/><circle cy="-1" r="12" fill="#ffd34f"/><circle cy="-1" r="9" fill="none" stroke="#d98316" stroke-width="1.5"/>
  <path fill="#c8301f" d="M-3-4H3V2H-3Z"/><path fill="none" stroke="#fff4bd" stroke-width="2" stroke-linecap="round" d="M-9-6Q-6-11-1-11"/>`;

// Each coin has its own column and moment. Half fall behind the cat, half in front.
const shower = (columns: number[][]) => columns.map(([x, delay, size, land]) => `
  <g transform="translate(${x} ${land}) scale(${size})">
    <g class="lc-coin" style="animation-delay:${delay}s"><g class="lc-spin" style="animation-delay:${-delay * 1.7}s">${coin}</g></g>
  </g>`).join('');

const lantern = (x: number, y: number, size: number, delay: number) => `
  <g transform="translate(${x} ${y}) scale(${size})"><g class="lc-lantern" style="animation-delay:${delay}s">
    <path stroke="#4a1220" stroke-width="2" d="M0-60V4"/>
    <ellipse class="lc-glow" cy="34" rx="50" ry="52" fill="url(#__scene__-glow)"/>
    <path fill="#4a1220" d="M-12 2H12V9H-12ZM-12 60H12V67H-12Z"/>
    <path fill="url(#__scene__-paper)" d="M-13 9H13C32 14 32 55 13 60H-13C-32 55-32 14-13 9Z"/>
    <path fill="none" stroke="#e59a58" stroke-width="1.2" opacity=".8" d="M-23 19Q0 24 23 19M-27 29Q0 34 27 29M-27 40Q0 45 27 40M-23 50Q0 55 23 50"/>
    <path fill="#e0301f" d="M0 22C9 22 13 28 13 35S8 47 0 47-13 42-13 35-9 22 0 22Z"/><path fill="#ffe9b8" d="M0 27 2.5 32.5 8 33 4 37 5.2 42.5 0 39.5-5.2 42.5-4 37-8 33-2.5 32.5Z"/>
    <path stroke="#e0301f" stroke-width="3" stroke-linecap="round" d="M0 67V82M-4 69V79M4 69V79"/>
  </g></g>`;

/** The shop is the gallery banner. The cat, its cushion and the lanterns share its viewBox. */
export const luckyCat = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-fur" x2="0" y2="1"><stop stop-color="#fffdf7"/><stop offset=".6" stop-color="#fff3e2"/><stop offset="1" stop-color="#f0d0b8"/></linearGradient>
    <linearGradient id="__scene__-gold" x2="1" y2="1"><stop stop-color="#ffec97"/><stop offset=".5" stop-color="#ffc435"/><stop offset="1" stop-color="#e88c18"/></linearGradient>
    <linearGradient id="__scene__-paper" x2="0" y2="1"><stop stop-color="#fff6d8"/><stop offset=".6" stop-color="#ffd98c"/><stop offset="1" stop-color="#ffb35e"/></linearGradient>
    <radialGradient id="__scene__-glow"><stop stop-color="#ffe48c" stop-opacity=".75"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>
    <clipPath id="__scene__-head"><path d="M296 124C290 92 292 58 302 44 316 44 332 56 342 68Q360 64 378 68C388 56 404 44 418 44 428 58 430 92 424 124 420 156 394 172 360 172S300 156 296 124Z"/></clipPath>
    <clipPath id="__scene__-torso"><path d="M320 158C296 184 286 232 298 270 326 284 394 284 422 270 434 232 424 184 400 158Z"/></clipPath>
  </defs>
  ${lantern(208, 62, .95, -1)}${lantern(512, 58, 1, -2.6)}
  <circle class="lc-halo" data-effect cx="360" cy="146" r="121" fill="none" stroke="#fff0b0" stroke-width="7"/>
  <g fill="#fff8d8">${[[262, 92, .9], [282, 196, .6], [474, 176, .7], [462, 78, .55], [246, 150, .5], [488, 132, .5]].map(([x, y, size], i) => `
    <g transform="translate(${x} ${y}) scale(${size})"><path class="lc-spark" style="animation-delay:${i * -.7}s" d="M0-13Q1-1 11 0 1 1 0 13-1 1-11 0-1-1 0-13"/></g>`).join('')}
  </g>
  ${shower([[262, .38, .9, 262], [292, .7, .75, 262], [444, .5, .85, 262], [470, .16, .95, 262], [238, 1, .8, 262], [494, .92, .75, 262], [214, .55, .8, 262], [452, 1.1, .8, 262], [280, .1, .85, 262], [518, .22, .8, 262]])}
  <path fill="#1b2563" d="M272 274C262 262 276 256 296 258H424C444 256 458 262 448 274 458 288 444 294 424 291H296C276 294 262 288 272 274Z"/>
  <path fill="#4059bd" d="M274 270C268 260 280 257 296 259H424C440 257 452 260 446 270 400 279 320 279 274 270Z"/>
  <path fill="none" stroke="#ffc64f" stroke-width="2.5" stroke-linecap="round" d="M276 278Q360 290 444 278M270 288l-7 9M272 290l-3 10M450 288l7 9M448 290l3 10"/>
  <g class="lc-cat">
    <g class="lc-tail"><path fill="none" stroke="#f0892b" stroke-width="17" stroke-linecap="round" d="M308 262C276 266 262 244 272 224"/><path fill="none" stroke="#4a2430" stroke-width="17" stroke-linecap="round" d="M270.5 230Q270 226 272 224"/></g>
    <path fill="url(#__scene__-fur)" d="M320 158C296 184 286 232 298 270 326 284 394 284 422 270 434 232 424 184 400 158Z"/>
    <g clip-path="url(#__scene__-torso)"><path fill="#ff9a35" d="M284 204C306 202 322 218 316 240 310 256 296 254 284 256Z"/><path fill="#4a2430" d="M436 222C416 222 404 238 412 256 420 262 430 260 438 260Z"/></g>
    <g fill="#fffaf0" stroke="#e3bda6" stroke-width="1.5"><path d="M298 272C294 254 316 250 332 256 346 260 348 276 336 278 322 281 302 281 298 272ZM422 272C426 254 404 250 388 256 374 260 372 276 384 278 398 281 418 281 422 272Z"/><path fill="none" stroke-linecap="round" d="M308 270v6M318 271v6M402 271v6M412 270v6"/></g>
    <!-- The gold koban sits under the lower paw. -->
    <g transform="translate(364 241) rotate(7) scale(.84)">
      <ellipse rx="27" ry="37" fill="#c96f12"/><ellipse cx="-2" cy="-2" rx="26" ry="36" fill="url(#__scene__-gold)"/><ellipse cx="-2" cy="-2" rx="20.5" ry="30" fill="none" stroke="#d98316" stroke-width="1.8"/>
      <path fill="none" stroke="#c96f12" stroke-width="2" stroke-linecap="round" d="M-12-15H8M-14-8H10M-15 6H11M-13 13H9M-9 20H5"/><circle cx="-2" cy="-1" r="6" fill="#e0301f"/>
      <path fill="none" stroke="#fffbd9" stroke-width="3" stroke-linecap="round" d="M-22-12Q-18-27-9-32"/>
    </g>
    <path fill="#fff8ec" stroke="#e3bda6" stroke-width="1.5" d="M314 180C298 202 304 226 326 236 342 242 354 236 352 224 350 214 338 216 332 206 328 198 332 190 336 184Z"/>
    <path fill="none" stroke="#e3bda6" stroke-width="1.5" stroke-linecap="round" d="M344 224l7 3M340 230l5 5"/>
    <g class="lc-paw">
      <path fill="#fffaf0" stroke="#e3bda6" stroke-width="1.5" d="M392 184C420 188 432 160 434 124 424 106 436 84 456 84S488 106 477 124C478 176 462 214 416 222Z"/>
      <path fill="#fffaf0" d="M388 180L420 186 418 220 390 218Z"/>
      <path fill="#ff8fa3" d="M456 107C465 107 469 115 466 120 462 125 450 125 446 120 443 115 447 107 456 107Z"/><g fill="#ff8fa3"><ellipse cx="443" cy="103" rx="4" ry="5" transform="rotate(-24 443 103)"/><ellipse cx="452" cy="96" rx="4" ry="5.5"/><ellipse cx="462" cy="96" rx="4" ry="5.5" transform="rotate(10 462 96)"/><ellipse cx="470" cy="104" rx="4" ry="5" transform="rotate(28 470 104)"/></g>
    </g>
    <g class="lc-collar">
      <path fill="#d3202a" d="M312 160Q360 190 408 160L411 173Q360 206 309 173Z"/><path fill="none" stroke="#ffc64f" stroke-width="2.5" stroke-dasharray="1 9" stroke-linecap="round" d="M313 168Q360 198 407 168"/>
      <g class="lc-bell"><circle cx="360" cy="196" r="13" fill="#c96f12"/><circle cx="359" cy="195" r="12" fill="url(#__scene__-gold)"/><path fill="none" stroke="#8a3f10" stroke-width="2.2" stroke-linecap="round" d="M349 196H370M360 199V204"/><circle cx="360" cy="199.5" r="2.5" fill="#8a3f10"/></g>
    </g>
    <g class="lc-head">
      <path fill="url(#__scene__-fur)" d="M296 124C290 92 292 58 302 44 316 44 332 56 342 68Q360 64 378 68C388 56 404 44 418 44 428 58 430 92 424 124 420 156 394 172 360 172S300 156 296 124Z"/>
      <g clip-path="url(#__scene__-head)"><path fill="#ff9a35" d="M286 36H346C352 66 346 92 326 98 308 102 296 96 286 104Z"/><path fill="#4a2430" d="M434 36H384C378 60 384 80 400 84 416 88 424 82 436 92Z"/></g>
      <path fill="#ffb0b4" d="M304 84C300 70 303 58 306 53 316 56 326 64 331 71 320 74 310 78 304 84ZM416 84C420 70 417 58 414 53 404 56 394 64 389 71 400 74 410 78 416 84Z"/>
      <g class="lc-smile" fill="none" stroke="#3a1420" stroke-width="4.5" stroke-linecap="round"><path d="M318 124Q331 106 344 124M376 124Q389 106 402 124"/></g>
      <g class="lc-wide"><ellipse cx="331" cy="118" rx="12" ry="14" fill="#3a1420"/><ellipse cx="389" cy="118" rx="12" ry="14" fill="#3a1420"/><path fill="#ffd34f" d="M331 107Q332 117 340 118 332 119 331 129 330 119 322 118 330 117 331 107M389 107Q390 117 398 118 390 119 389 129 388 119 380 118 388 117 389 107"/></g>
      <path fill="#f0566d" d="M353 130Q360 126 367 130 366 137 360 139 354 137 353 130Z"/><path fill="none" stroke="#3a1420" stroke-width="3" stroke-linecap="round" d="M346 143Q354 151 360 142 366 151 374 143"/>
      <g fill="#ff8f8f" opacity=".6"><ellipse cx="312" cy="138" rx="10" ry="6"/><ellipse cx="408" cy="138" rx="10" ry="6"/></g>
      <path fill="none" stroke="#a8685a" stroke-width="1.8" stroke-linecap="round" d="M304 130L276 126M304 138 277 141M306 146 282 154M416 130 444 126M416 138 443 141M414 146 438 154"/>
    </g>
  </g>
  ${shower([[318, .56, 1.05, 292], [410, .82, 1.1, 294], [222, .24, 1.05, 292], [500, .64, 1.1, 292], [452, 1.06, 1, 296], [276, 1.12, 1, 294], [188, .74, 1, 290], [540, .36, 1, 290], [248, .05, 1.1, 296], [476, .42, 1.15, 298], [204, 1.2, 1, 294], [522, 1.15, 1.05, 294], [156, .46, .9, 288], [572, .85, .95, 290]])}
  <g fill="#ffd7df">${[[168, -20, .9], [96, -10, .7], [610, -16, .8], [560, -6, .6]].map(([x, y, size], i) => `
    <g transform="translate(${x} ${y}) scale(${size})"><path class="lc-petal" style="animation-delay:${i * -2.9}s" d="M0 0C-7-4-8-13-3-16L0-13 3-16C8-13 7-4 0 0Z"/></g>`).join('')}
  </g>
</svg>`;
