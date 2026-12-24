const stars = [[24,43,.6],[123,144,1],[154,123,.38],[204,45,1.2],[216,132,.7],[265,28,.42],
  [353,49,.64],[475,34,.9],[529,129,.45],[601,167,1],[652,147,.56],[692,109,.85],
  [56,199,.6],[159,244,.9],[491,250,.72],[623,211,.48],[675,292,.6]].map(([x,y,size], i) => `
  <g transform="translate(${x} ${y}) scale(${size})">
    <g class="dd-spark" style="animation-delay:-${i * .61}s">
      <circle r="23" fill="url(#__scene__-halo)"/>
      <path fill="#fff9be" d="M0-15Q2-2 12 0Q2 2 0 15Q-2 2-12 0Q-2-2 0-15"/>
    </g>
  </g>`).join('');

const mobile = [[83,59,1.06],[186,139,.68],[506,70,.78],[569,38,1.05]].map(([x, y, scale], i) => `
  <g transform="translate(${x} -4)">
    <g class="dd-swing" style="animation-delay:-${i * 1.6}s">
      <path stroke="#ffd7ab" stroke-width="1.5" stroke-dasharray="3 4" d="M0 0V${y}"/>
      <g transform="translate(0 ${y}) scale(${scale})">
        <circle r="41" fill="url(#__scene__-halo)"/>
        <use href="#__scene__-star"/>
      </g>
    </g>
  </g>`).join('');

// Local coordinates keep the bubble reflections and stars together as they rise.
const bubbles = [[91,-80,1.1],[51,-110,.53],[170,-53,.78],[88,-36,.62],[45,-77,.4],[144,-82,.95]].map(([x,y,s],i) => `
  <g class="dd-bubble" style="--dx:${x}px;--dy:${y}px;animation-delay:${.55 + i * .21}s">
    <g transform="scale(${s})">
      <circle r="44" fill="url(#__scene__-halo)"/>
      <circle r="26" fill="url(#__scene__-bubble)" stroke="#bafffa" stroke-width="1.6"/>
      <path stroke="white" stroke-width="3" fill="none" stroke-linecap="round" d="M-18-10Q-14-18-6-20M14 16l3-3"/>
      <use href="#__scene__-star" transform="scale(.76)"/>
    </g>
  </g>`).join('');

export const dreamDragon = `<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <radialGradient id="__scene__-halo">
      <stop stop-color="#fff8a8"/><stop offset=".42" stop-color="#ffb465" stop-opacity=".5"/><stop offset="1" stop-color="#ff6f91" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="__scene__-bubble">
      <stop stop-color="#8862ff" stop-opacity=".1"/><stop offset=".7" stop-color="#ff97ed" stop-opacity=".37"/><stop offset="1" stop-color="#93fffa"/>
    </radialGradient>
    <linearGradient id="__scene__-gold" x2=".15" y2="1">
      <stop stop-color="#ffffba"/><stop offset=".48" stop-color="#ffe572"/><stop offset="1" stop-color="#ff913a"/>
    </linearGradient>
    <radialGradient id="__scene__-mint" cx=".65" cy=".13" r=".9">
      <stop stop-color="#c9ffef"/><stop offset=".45" stop-color="#63f3d5"/><stop offset=".81" stop-color="#27c7c0"/><stop offset="1" stop-color="#2596b9"/>
    </radialGradient>
    <linearGradient id="__scene__-wing" x2=".45" y2=".86">
      <stop stop-color="#ffe7b5"/><stop offset=".49" stop-color="#ff95be"/><stop offset="1" stop-color="#bb5cd6"/>
    </linearGradient>
    <path id="__scene__-star" fill="url(#__scene__-gold)" stroke="#fff8af" stroke-width="1.8"
      d="M-4-14Q0-23 4-14L7-7 16-6Q24-5 17 2L12 7 13 15Q14 22 6 18L0 14-7 18Q-15 22-13 13L-12 7-18 1Q-24-6-15-6L-7-7Z"/>
  </defs>
  ${stars}
  ${mobile}
  <g class="dd-rock">
    <circle cx="366" cy="168" r="182" fill="url(#__scene__-halo)"/>
    <path fill="url(#__scene__-gold)" stroke="#fff7bd" stroke-width="3.5" stroke-linejoin="round"
      d="M327 26C197 54 193 247 325 280C403 300 482 261 497 176C440 259 317 225 295 146Q274 77 327 26Z"/>
    <path fill="#fff9b7" d="M313 35Q247 77 250 157Q253 224 312 262C223 225 208 82 313 35M454 215L483 187Q460 236 418 249Z"/>
    <g fill="#ff9d43" opacity=".74">
      <circle cx="269" cy="118" r="8"/><circle cx="280" cy="94" r="4"/><circle cx="376" cy="259" r="9"/>
      <circle cx="393" cy="250" r="4"/><circle cx="342" cy="253" r="3"/>
    </g>
    <path fill="#fff9c7" d="M313 228l3 10 9 3-9 3-3 10-3-10-9-3 9-3zm102 1 2 6 6 2-6 2-2 7-2-7-6-2 6-2z"/>
    <g class="dd-tail">
      <path fill="url(#__scene__-mint)" stroke="#17608b" stroke-width="3" d="M335 180C273 177 280 248 240 245C205 242 199 211 220 198C190 205 188 262 239 269C294 276 292 215 343 220Z"/>
      <path fill="#ffefac" d="M270 244C240 278 188 247 212 207C175 256 250 296 279 236Z"/>
      <use href="#__scene__-star" transform="translate(219 199) rotate(24) scale(.84)"/>
    </g>
    <g class="dd-breathe" stroke-linecap="round" stroke-linejoin="round">
      <path fill="url(#__scene__-mint)" stroke="#13688b" stroke-width="3"
        d="M307 146C277 209 328 227 377 227Q422 226 432 190L391 124Q342 104 307 146Z"/>
      <path fill="#fff4ba" d="M354 218Q381 197 382 162L428 180Q426 242 354 218"/>
      <path stroke="#efb873" stroke-width="2" fill="none" d="M379 190Q395 205 424 203M371 204Q387 217 412 216"/>
      <g class="dd-wing">
        <path fill="url(#__scene__-wing)" stroke="#71509b" stroke-width="3"
          d="M345 161C350 107 307 77 256 82Q287 105 267 132Q296 130 298 155Q318 146 345 161Z"/>
        <path fill="none" stroke="#fff4ae" stroke-width="3" d="M273 129Q315 120 342 157Q319 104 268 89M300 153Q316 141 339 156"/>
        <path fill="none" stroke="#72fae6" stroke-width="7" d="M259 82Q334 76 345 159"/>
        <circle fill="#fff2a4" cx="259" cy="82" r="6"/>
      </g>
      <g fill="#bbffda">
        <circle cx="309" cy="170" r="5"/><circle cx="319" cy="179" r="3"/><circle cx="305" cy="182" r="2"/>
      </g>
      <path stroke="#14668c" stroke-width="3" fill="url(#__scene__-mint)" d="M313 207C293 169 349 168 351 204C383 195 387 233 356 229Q330 227 313 207Z"/>
      <path fill="none" stroke="#15678b" stroke-width="2" d="M371 225q2-6-4-8m-5 11q2-7-4-9"/>
      <g class="dd-head">
        <!-- Two little horns, a fan of spines and a folded ear. -->
        <g fill="url(#__scene__-gold)" stroke="#d87761" stroke-width="2.5">
          <path d="M420 91Q434 74 425 49Q449 55 445 98Z"/>
          <path d="M345 143Q323 142 317 122L343 118Q316 103 325 85L360 104Z"/>
        </g>
        <path stroke="#14648b" stroke-width="3" fill="url(#__scene__-mint)"
          d="M337 128C337 66 427 52 454 98Q463 111 464 126C497 121 507 157 478 171C459 194 389 198 358 174Q335 159 337 128Z"/>
        <path fill="#d1ffe4" d="M373 83Q428 54 454 107Q420 72 373 83"/>
        <path fill="url(#__scene__-gold)" stroke="#ce745e" stroke-width="2.5" d="M367 95Q344 84 348 46Q363 68 392 80Q389 99 367 95Z"/>
        <path fill="none" stroke="#ed965d" stroke-width="2" d="M352 78q10 1 15-10m-3 23q13-2 16-17"/>
        <path fill="#49dccf" stroke="#14648b" stroke-width="3" d="M366 114Q345 86 306 92Q323 132 358 135"/>
        <path fill="url(#__scene__-wing)" d="M322 101Q346 103 357 127Q338 123 322 101"/>
        <path fill="#fff2bf" d="M401 169Q423 138 453 145Q484 151 489 136Q507 159 465 178Q424 193 385 181Z"/>
        <ellipse fill="#ff88ab" cx="383" cy="148" rx="14" ry="8" transform="rotate(12 383 148)"/>
        <path stroke="#ffe2bc" stroke-width="2.5" d="M378 145l-2 4m9-2-2 4"/>
        <path fill="none" stroke="#292051" stroke-width="4.5" d="M388 124q9 16 25 4m-21 0-6 2m-1-19 8-3"/>
        <path fill="#fffef1" stroke="#623d61" stroke-width="1.6" d="M438 167q4 17 11 1Z"/>
        <path fill="none" stroke="#332454" stroke-width="3.5" d="M425 157Q445 180 483 159M461 139l-2-2m19-2-2-1"/>
        <g fill="#1db3b7"><circle cx="429" cy="105" r="4"/><circle cx="418" cy="97" r="2.5"/><circle cx="440" cy="100" r="2"/></g>
      </g>
      <path fill="url(#__scene__-mint)" stroke="#14648b" stroke-width="3"
        d="M373 181Q372 203 407 202C419 221 445 206 435 191Q430 182 408 186L395 183"/>
      <path fill="none" stroke="#14648b" stroke-width="2" d="M419 209q3-5-2-10m12 8q2-6-3-10"/>
    </g>
    <g transform="translate(481 159)">${bubbles}</g>
  </g>
  <g class="dd-wish" data-effect>
    <path fill="url(#__scene__-gold)" d="M0 0Q-60-21-161 12Q-67-28 1-7Z"/>
    <circle r="47" fill="url(#__scene__-halo)"/>
    <use href="#__scene__-star" transform="rotate(18) scale(.92)"/>
  </g>
</svg>`;
