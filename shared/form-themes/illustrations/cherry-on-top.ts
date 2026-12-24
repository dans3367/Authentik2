// Follow the curve of the platter with a row of overlapping buttercream shells.
const piping = Array.from({ length: 17 }, (_, i) => {
  const x = (i - 8) * 15;
  const y = 205 + Math.round(20 * Math.sqrt(1 - (x / 122) ** 2));
  return `<use href="#__scene__-shell" x="${360 + x}" y="${y}"/>`;
}).join('');

const colors = ['#fa3059', '#ffb21b', '#10ad9b', '#a459cd', '#fff9dc'];
// Two fans of candy sprinkles with staggered flight times and landing points.
const shower = [-1, 1].map(side => Array.from({ length: 16 }, (_, i) => {
  const x = side * (55 + i * 13);
  const y = -65 - (i * 23 + side * 7) % 63;
  return `<g transform="translate(${360 + side * 43} 140)">
    <g class="cot-candy" fill="${colors[i % colors.length]}"
       style="--dx:${x}px;--dy:${y}px;animation-delay:${(i * 71) % 310}ms">
      ${i % 5 === 0 ? '<use href="#__scene__-heart"/>' : '<rect x="-3" y="-8" width="6" height="16" rx="3"/>'}
    </g>
  </g>`;
}).join('')).join('');

// Keep the blinking eyes outside the SVG symbol so each berry can blink independently.
function strawberry(delay: number) {
  return `<g class="cot-berry" style="animation-delay:${delay}s">
    <use href="#__scene__-strawberry"/>
    <g class="cot-open">
      <g class="cot-blink" style="animation-delay:${delay}s">
        <use href="#__scene__-eye" x="-15"/>
        <use href="#__scene__-eye" x="15"/>
      </g>
      <path d="M-6 6Q0 15 6 6" fill="none" stroke="#42132a" stroke-width="3.8"/>
    </g>
    <g class="cot-delighted" stroke="#42132a" stroke-width="4">
      <path d="M-21 2Q-15-10-9 2M9 2Q15-10 21 2" fill="none"/>
      <path d="M-7 5Q0 7 7 5C6 19-6 19-7 5Z" fill="#57172c" stroke-width="2"/>
      <path d="M-4 11Q0 8 4 11Q0 17-4 11Z" fill="#ffa896" stroke="none"/>
    </g>
  </g>`;
}

export const cherryOnTop = `<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-stand">
      <stop stop-color="#147782"/><stop offset=".25" stop-color="#48c3bb"/><stop offset=".4" stop-color="#92f0d7"/>
      <stop offset=".63" stop-color="#36bfb6"/><stop offset="1" stop-color="#11717e"/>
    </linearGradient>
    <linearGradient id="__scene__-cake">
      <stop stop-color="#ef995e"/><stop offset=".12" stop-color="#ffd794"/><stop offset=".34" stop-color="#fff1bc"/>
      <stop offset=".6" stop-color="#ffedb2"/><stop offset=".87" stop-color="#ffc574"/><stop offset="1" stop-color="#e78553"/>
    </linearGradient>
    <linearGradient id="__scene__-icing" x2=".2" y2="1">
      <stop stop-color="#ffb8c2"/><stop offset=".52" stop-color="#ff7897"/><stop offset="1" stop-color="#eb3261"/>
    </linearGradient>
    <radialGradient id="__scene__-cream" cx=".33" cy=".26" r=".8">
      <stop stop-color="#fff"/><stop offset=".65" stop-color="#fff7d8"/><stop offset="1" stop-color="#ffbe8c"/>
    </radialGradient>
    <radialGradient id="__scene__-fruit" cx=".35" cy=".22" r=".78">
      <stop stop-color="#ff7963"/><stop offset=".5" stop-color="#ff2745"/><stop offset="1" stop-color="#bf0642"/>
    </radialGradient>
    <path id="__scene__-star" d="M0-16Q2-2 13 0Q2 2 0 16Q-2 2-13 0Q-2-2 0-16"/>
    <path id="__scene__-heart" d="M0 9C-22-5-6-14 0-6C6-14 22-5 0 9Z"/>
    <g id="__scene__-shell">
      <path d="M-11 0C-12-9-4-12 4-8L13-2C17 6-9 13-11 0Z" fill="url(#__scene__-cream)" stroke="#d56d55" stroke-width="1.8"/>
      <path d="M-6 2Q-6-5 3-6" fill="none" stroke="white" stroke-width="3"/>
    </g>
    <g id="__scene__-swirl" stroke-linejoin="round" stroke-linecap="round">
      <ellipse cy="1" rx="25" ry="6" fill="#bf274b" opacity=".5"/>
      <path d="M-19-18C-21-30-3-29 4-44Q20-38 17-23Q25-20 23-12C35 2 8 6-3 2C-26 6-36-8-19-18Z"
            fill="url(#__scene__-cream)" stroke="#a94b40" stroke-width="2.6"/>
      <path d="M-19-17Q9-14 17-24M-6-6Q11-5 22-13M-15-1Q-20-6-16-11" stroke="#f5aa77" stroke-width="3.4" fill="none"/>
      <path d="M-11-22Q-2-23 5-30M-7-11L2-12" fill="none" stroke="white" stroke-width="4"/>
    </g>
    <g id="__scene__-strawberry" stroke-linejoin="round" stroke-linecap="round">
      <path d="M0-29C-22-38-44-21-34 5C-29 20-12 36 0 36S29 20 34 5C44-21 22-38 0-29Z"
            fill="url(#__scene__-fruit)" stroke="#971536" stroke-width="3.5"/>
      <path d="M-30-9Q-29-16-23-19" stroke="#ffb1a0" fill="none" stroke-width="4"/>
      <path d="M-29 1l1 2m9-20 1 3m16-1v2m20-4-1 3m12 9-1 3m-45 19 2 2m8 5 1 2m13-2-1 2m10-10-2 2"
            fill="none" stroke="#ffe99a" stroke-width="3.2"/>
      <path d="M0-32Q-12-44-27-38L-17-30Q-25-28-29-20Q-13-18-6-25L1-16L9-25Q19-18 30-21Q27-29 18-31L26-39Q13-43 6-35L3-46Q-5-43 0-32Z"
            fill="#65cf55" stroke="#195b3d" stroke-width="3"/>
      <path d="M-16-34-5-30M11-31l6-4" stroke="#c5f77a" stroke-width="3"/>
      <g fill="#ff9999">
        <ellipse cx="-22" cy="10" rx="6.5" ry="3.7"/>
        <ellipse cx="22" cy="10" rx="6.5" ry="3.7"/>
      </g>
    </g>
    <g id="__scene__-eye">
      <ellipse rx="7" ry="8.5" fill="#381326"/>
      <circle cx="-2.3" cy="-3.3" r="3" fill="white"/>
      <circle cx="2.5" cy="2.9" r="1.5" fill="#fff6cd"/>
    </g>
  </defs>
  <g stroke-linejoin="round" stroke-linecap="round">
    <!-- The pedestal and sponge stay still as the strawberries bounce. -->
    <ellipse cx="360" cy="289" rx="122" ry="13" fill="#a6374d" opacity=".24"/>
    <g stroke="#235568" stroke-width="3.5" fill="url(#__scene__-stand)">
      <path d="M332 235C356 273 290 263 287 282C283 300 437 300 433 282C430 263 364 273 388 235Z"/>
      <path d="M295 282Q358 294 425 282" fill="none" stroke="#afffe2" stroke-width="3"/>
      <ellipse cx="360" cy="249" rx="33" ry="12"/>
      <path d="M206 216V226C206 261 514 261 514 226V216Z"/>
      <ellipse cx="360" cy="216" rx="154" ry="25" fill="#acffe0"/>
      <ellipse cx="360" cy="216" rx="144" ry="20" stroke="#fffdd9" stroke-width="3" fill="#57cfb9"/>
    </g>
    <ellipse cx="360" cy="218" rx="127" ry="15" fill="#12696c" opacity=".5"/>
    <g>
      <path fill="url(#__scene__-cake)" stroke="#802f3b" stroke-width="4"
            d="M236 108H484V205C484 233 236 233 236 205Z"/>
      <path d="M238 159C238 187 482 187 482 159V179C482 207 238 207 238 179Z" fill="#fff6d6"/>
      <path d="M238 165C238 193 482 193 482 165V173C482 201 238 201 238 173Z" fill="#f04a65"/>
      ${piping}
      <path fill="url(#__scene__-icing)" stroke="#962442" stroke-width="3.5"
            d="M232 108C232 74 488 74 488 108V136C488 151 468 152 468 135C468 125 454 127 454 139V151C454 170 431 170 431 151V144C431 130 411 132 411 144C411 154 393 155 393 145C393 135 377 134 377 149C377 172 349 172 349 148C349 137 331 138 331 145C331 156 314 156 314 144C314 131 292 132 292 145V152C292 169 269 168 269 151V138C269 125 255 126 255 137C255 163 232 153 232 139Z"/>
      <ellipse cx="360" cy="107" rx="122" ry="20" fill="#ffabb4"/>
      <path d="M242 113Q253 122 291 124M302 126l8 1M240 130v9M277 144v8M357 147v4M439 142v9M475 133v4"
            stroke="#ffd7c5" stroke-width="5" fill="none"/>
      <g stroke-width="5">
        <path d="M262 113l6-3m113 8 6-4m30 4 5-3" stroke="#fffbd4"/>
        <path d="M285 121l6 1m73-3 5 4m79-8 7-1" stroke="#129b94"/>
        <path d="M302 115l-5-4m39 9 6-2m60 4 4-4" stroke="#d63059"/>
        <path d="M317 122l5-4m62 11 4-2m47-17 4 4" stroke="#ffda49"/>
      </g>
      <use href="#__scene__-swirl" transform="translate(253 102) scale(.67)"/>
      <use href="#__scene__-swirl" transform="translate(467 102) scale(-.67 .67)"/>
      <use href="#__scene__-swirl" transform="translate(360 108) scale(1.37 1.05)"/>
      <g transform="translate(294 79) rotate(-11) scale(.76)">${strawberry(-1.3)}</g>
      <g transform="translate(426 79) rotate(11) scale(.76)">${strawberry(-2.8)}</g>
      <g transform="translate(360 56)">
        <g class="cot-toss" data-effect>${strawberry(0)}</g>
      </g>
    </g>
    ${shower}
    <g fill="#fffdeb">
      ${[[45,73, .6], [170,97, .85], [198,168,1.1], [140,277,.6], [260,264,.77], [471,270,.52], [509,85, .8], [529,130,.53], [577,86,1], [678,272,.8]].map(([x,y,s], i) =>
        `<g transform="translate(${x} ${y}) scale(${s})"><use href="#__scene__-star" class="cot-star" style="animation-delay:-${i * 430}ms"/></g>`).join('')}
    </g>
  </g>
</svg>`;
