const toast = (side: 'left' | 'right', topping: string) => `
  <g transform="translate(${side === 'left' ? 326 : 394} 146)"><g class="ss-toast ss-${side}"><g class="ss-doze" style="animation-delay:${side === 'left' ? 0 : -1.3}s">
    <path fill="#b8662a" d="M-29-10C-39-28-22-40 0-40S39-28 29-10V34Q29 41 22 41H-22Q-29 41-29 34Z"/>
    <path fill="url(#__scene__-crumb)" d="M-23-11C-32-26-17-34 0-34S32-26 23-11V31Q23 35 19 35H-19Q-23 35-23 31Z"/>
    <g fill="#e8a552"><circle cx="-15" cy="-23" r="1.8"/><circle cx="14" cy="-26" r="1.5"/><circle cx="18" cy="18" r="1.8"/><circle cx="-17" cy="20" r="1.5"/><circle cx="3" cy="24" r="1.6"/></g>
    <g fill="#ff8a6b" opacity=".7"><ellipse cx="-16" cy="4" rx="5" ry="3"/><ellipse cx="16" cy="4" rx="5" ry="3"/></g>
    <g class="ss-asleep" fill="none" stroke="#5a2a14" stroke-width="2.8" stroke-linecap="round"><path d="M-15-4Q-10 1-5-4M5-4Q10 1 15-4"/><ellipse cx="0" cy="7" rx="2.5" ry="3" fill="#5a2a14" stroke="none"/></g>
    <g class="ss-awake"><ellipse cx="-10" cy="-5" rx="4.2" ry="5.5" fill="#5a2a14"/><ellipse cx="10" cy="-5" rx="4.2" ry="5.5" fill="#5a2a14"/><circle cx="-8.5" cy="-7" r="1.6" fill="#fff"/><circle cx="11.5" cy="-7" r="1.6" fill="#fff"/><path fill="#a3253a" stroke="#5a2a14" stroke-width="2" stroke-linejoin="round" d="M-8 3H8Q7 14 0 14T-8 3Z"/><path fill="#ff8a93" d="M-4 11Q0 7 4 11 2 13 0 13T-4 11Z"/></g>
    <g class="ss-topping">${topping}</g>
  </g></g></g>`;

const butter = '<path fill="#fff3a6" d="M-15-42 4-47 16-39-2-33Z"/><path fill="#ffd23c" d="M-15-42-2-33V-25L-15-34ZM16-39-2-33V-25L16-31Z"/><path fill="#ffe170" d="M-12-33Q-15-22-10-21T-6-29L-2-25Q0-17 4-19T6-28Z"/>';
const jam = '<path fill="#e2314b" d="M-22-32C-18-44 18-44 22-32 26-24 20-20 17-23 14-28 11-26 10-20S4-14 3-21-3-28-6-23-13-14-15-21-26-22-22-32Z"/><path fill="none" stroke="#ff9aa6" stroke-width="3" stroke-linecap="round" d="M-14-34Q-6-39 3-38"/>';

const crumbs = [[-92, -70], [-64, -108], [-34, -92], [-12, -124], [18, -112], [40, -96], [70, -110], [98, -66], [-118, -40], [122, -44], [-48, -56], [54, -62]].map(([x, y], i) =>
  `<path class="ss-crumb" fill="${i % 3 ? '#c9722b' : '#ffd489'}" style="--x:${x}px;--y:${y}px" d="M-4-2 1-5 5 0 1 4-4 3Z"/>`).join('');

/** The kitchen is the gallery banner. The toaster stands on its counter and shares its viewBox. */
export const sunnySide = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-crumb" x2="0" y2="1"><stop stop-color="#ffe3a6"/><stop offset="1" stop-color="#f9bf6a"/></linearGradient>
    <linearGradient id="__scene__-body" x2="0" y2="1"><stop stop-color="#4fb0f2"/><stop offset=".45" stop-color="#2380d2"/><stop offset="1" stop-color="#135294"/></linearGradient>
    <linearGradient id="__scene__-chrome" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".45" stop-color="#d5e4ec"/><stop offset=".55" stop-color="#9fb8c6"/><stop offset="1" stop-color="#eef6fa"/></linearGradient>
    <radialGradient id="__scene__-heat"><stop stop-color="#ffd257"/><stop offset=".5" stop-color="#ff7a2b" stop-opacity=".75"/><stop offset="1" stop-color="#ff5a2b" stop-opacity="0"/></radialGradient>
    <clipPath id="__scene__-slot"><path d="M180-200H540V178H180Z"/></clipPath>
  </defs>
  <!-- Clock and utensils. -->
  <g transform="translate(102 62)">
    <circle cx="2" cy="4" r="34" fill="#e7a51d" opacity=".5"/><circle r="34" fill="#ff5a3c"/><circle r="27" fill="#fffdf4"/>
    <path stroke="#1c3f63" stroke-width="3" stroke-linecap="round" d="M0-22V-20M22 0H20M0 22V20M-22 0H-20"/><path stroke="#1c3f63" stroke-width="4" stroke-linecap="round" d="M0 0-11-8"/>
    <path class="ss-minute" stroke="#1c3f63" stroke-width="3" stroke-linecap="round" d="M0 0V-18"/><circle r="3.5" fill="#ff5a3c"/>
  </g>
  <g fill="none" stroke-linecap="round">
    <g transform="translate(584 66) scale(.84)"><g class="ss-hang"><path stroke="#1a5f9e" stroke-width="3" d="M0 0V8"/><path stroke="#ff5a3c" stroke-width="7" d="M0 12V44"/><path stroke="#8fa9b8" stroke-width="3.5" d="M0 46V62"/><path fill="#c5d6df" stroke="#8fa9b8" stroke-width="1.5" d="M-12 62H12L14 94Q0 100-14 94Z"/><path stroke="#8fa9b8" stroke-width="3" d="M-6 71V87M0 71V89M6 71V87"/></g></g>
    <g transform="translate(618 66) scale(.84)"><g class="ss-hang" style="animation-delay:-1.4s"><path stroke="#1a5f9e" stroke-width="3" d="M0 0V8"/><path stroke="#ff5a3c" stroke-width="7" d="M0 12V40"/><path stroke="#8fa9b8" stroke-width="2.2" d="M0 42C-20 62-16 92 0 94 16 92 20 62 0 42M0 42C-9 62-8 90 0 94 8 90 9 62 0 42"/></g></g>
    <g transform="translate(652 66) scale(.84)"><g class="ss-hang" style="animation-delay:-2.5s"><path stroke="#1a5f9e" stroke-width="3" d="M0 0V8"/><path stroke="#ff5a3c" stroke-width="7" d="M0 12V44"/><path stroke="#8fa9b8" stroke-width="3.5" d="M0 46V70"/><path fill="#c5d6df" stroke="#8fa9b8" stroke-width="1.5" d="M-15 72H15Q15 92 0 92T-15 72Z"/></g></g>
  </g>
  <g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"><path class="ss-steam" d="M582 188C574 180 590 174 582 164"/><path class="ss-steam" style="animation-delay:-1.8s" d="M614 186C605 177 623 171 614 160"/></g>
  <g class="ss-ding" fill="none" stroke="#fffdf4" stroke-width="6" stroke-linecap="round"><path d="M262 128 238 112M252 156 224 152M458 128 482 112M468 156 496 152M284 104 270 82M436 104 450 82"/></g>
  <g class="ss-toaster" data-effect>
    <path fill="#123f70" d="M282 262H312V272H282ZM408 262H438V272H408Z"/>
    <path fill="url(#__scene__-chrome)" d="M274 178C276 162 288 156 302 156H418C432 156 444 162 446 178Z"/><rect x="288" y="161" width="144" height="17" rx="8" fill="#17324e"/>
    <ellipse class="ss-heat" cx="360" cy="166" rx="92" ry="34" fill="url(#__scene__-heat)"/>
    <g clip-path="url(#__scene__-slot)">${toast('left', butter)}${toast('right', jam)}</g>
    <path fill="url(#__scene__-body)" d="M266 196C266 180 276 173 292 173H428C444 173 454 180 454 196L460 246Q461 264 444 264H276Q259 264 260 246Z"/>
    <path fill="url(#__scene__-chrome)" d="M280 170H440Q450 171 452 181H268Q270 171 280 170Z"/>
    <path fill="none" stroke="#a8dcff" stroke-width="6" stroke-linecap="round" opacity=".8" d="M278 200Q276 222 274 238"/>
    <path fill="url(#__scene__-chrome)" d="M261 246H459Q461 264 444 264H276Q259 264 261 246Z"/>
    <!-- The heart glows while the bread browns. -->
    <path fill="#0f477f" d="M360 236C326 214 332 188 348 190 356 191 360 199 360 202 360 199 364 191 372 190 388 188 394 214 360 236Z"/><path class="ss-heart" fill="#ff8a2b" d="M360 232C331 212 336 193 348 194 356 195 360 203 360 207 360 203 364 195 372 194 384 193 389 212 360 232Z"/>
    <g transform="translate(426 214)"><circle r="12" fill="url(#__scene__-chrome)"/><path class="ss-dial" stroke="#1c3f63" stroke-width="3" stroke-linecap="round" d="M0 0V-8"/></g>
    <path fill="#0f477f" d="M456 190H462L466 240H460Z"/>
    <g class="ss-lever"><rect x="450" y="190" width="28" height="12" rx="6" fill="#ff5a3c"/><rect x="454" y="192" width="16" height="3.5" rx="1.7" fill="#ffb09f"/></g>
  </g>
  <g transform="translate(360 164)">${crumbs}</g>
  <g fill="#1c3f63"><path class="ss-snore" d="M432 112H444L436 122H445V126H430L438 116H432Z"/><path class="ss-snore" style="animation-delay:-1.6s" d="M432 112H444L436 122H445V126H430L438 116H432Z"/></g>
</svg>`;
