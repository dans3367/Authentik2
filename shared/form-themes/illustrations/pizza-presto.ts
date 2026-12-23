const garnish = (points: number[][]) => points.map(([x, y, angle, size]) =>
  `<use href="#__scene__-basil" transform="translate(${x} ${y}) rotate(${angle}) scale(${size})"/>`).join('');

const salami = (points: number[][]) => points.map(([x, y, size]) =>
  `<use href="#__scene__-salami" transform="translate(${x} ${y}) scale(${size})"/>`).join('');

// Each strand stays anchored to the pie. Its top edge travels with the slice.
const strands = [[261,141],[296,161],[310,169],[356,197],[368,195],[396,178],[437,154],[458,141]];

export const pizzaPresto = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <g id="__scene__-salami">
      <ellipse fill="#bd2a18" rx="23" ry="14"/>
      <ellipse fill="#eb3c1c" cy="-2" rx="22" ry="12"/>
      <path fill="#ff9956" d="M-15-6L-8-9L-6-6L-12-3ZM0 5L4 2L9 5L3 8ZM8-6L15-5L12-1Z"/>
    </g>
    <g id="__scene__-basil">
      <path fill="#14783b" d="M-2 1Q-23-23 7-40Q26-14-2 1"/>
      <path fill="#5ea733" d="M-2 1Q-23-23 7-40L-2 1"/>
      <path stroke="#c8de46" fill="none" stroke-width="1.6" d="M-3 5L5-32M0-8L10-17M3-21L-4-29"/>
    </g>
    <path id="__scene__-spark" fill="#fffad1" d="M0-14Q2-1 10 0Q2 1 0 14Q-2 1-10 0Q-2-1 0-14"/>
    <linearGradient id="__scene__-crust" x2="0" y2="1">
      <stop stop-color="#ffd25c"/><stop offset=".65" stop-color="#fa8d24"/><stop offset="1" stop-color="#b74416"/>
    </linearGradient>
  </defs>
  <path fill="#973519" d="M156 202H564V218C556 302 164 302 156 218Z"/>
  <path fill="url(#__scene__-crust)" stroke="#953317" stroke-width="4"
    d="M261 132C122 148 113 234 255 260C325 279 415 266 450 263C602 243 600 160 459 132L360 195Z"/>
  <path fill="#df4216" d="M261 141C126 169 177 227 266 242Q367 265 472 237C577 206 541 153 459 141L360 198Z"/>
  <path fill="#ffcf3b" d="M266 143Q195 149 197 182Q165 212 243 222Q267 254 345 241Q390 257 462 231Q501 234 526 202Q547 161 455 143L360 198Z"/>
  <path fill="#fff0a2" d="M203 183Q253 191 239 164Q289 152 293 192Q320 184 336 213Q389 230 425 187Q473 207 466 172Q546 187 464 222Q398 239 326 230Q295 215 275 221Q220 219 203 183"/>
  <path stroke="#dc7024" stroke-width="3.5" fill="none" d="M174 197L360 199L544 197M249 246L360 199L467 247M360 199V258"/>
  ${salami([[255,166,.86],[229,206,1.08],[308,223,1.24],[394,221,.92],[457,208,1.18],[477,167,.86]])}
  ${garnish([[267,206,-33,.89],[273,209,41,.76],[331,229,-2,.66],[417,205,20,.92],[420,204,69,.58],[482,206,40,.84]])}
  <path fill="#fff0a2" d="M207 218Q219 217 237 225C225 230 238 248 225 248C215 248 227 231 207 218M400 235H453Q436 235 442 253C442 271 427 271 428 253Q430 233 420 246Q408 263 408 247Z"/>
  <path fill="none" stroke="#ae4916" stroke-linecap="round" stroke-width="6" d="M178 218L186 224M241 246L250 249M294 257L299 257M377 262H382M480 245L489 243M525 226L531 222"/>
  ${strands.map(([x,y],i)=>`
    <g transform="translate(${x} ${y}) scale(${i % 3 ? .62 : 1} 1)">
      <path class="pzp-cheese" fill="#fff1a0" d="M-11 2Q-2-4-4-22T-12-49H12Q1-46 3-24T12 2Z"/>
    </g>`).join('')}
  <g class="pzp-slice" data-effect>
    <!-- Peel, crust, sauce and toppings move as one. -->
    <path stroke="#69311e" stroke-width="19" stroke-linecap="round" d="M420 110L573 87"/>
    <path stroke="#c1682c" stroke-width="12" stroke-linecap="round" d="M447 104L573 85"/>
    <path fill="#543736" d="M245 87H478L459 119L362 156Z"/>
    <path fill="#e5c9a8" d="M253 86H483L458 114L362 151Z"/>
    <path fill="#fa9826" stroke="#a53e1b" stroke-width="3" d="M247 89Q353 40 472 89L457 107L361 157L261 107Z"/>
    <path fill="#dd3715" d="M253 91Q356 45 469 91L361 150Z"/>
    <path fill="#ffdb45" d="M263 91Q358 63 458 92L360 152Z"/>
    <path fill="#fff3a9" d="M291 105Q319 88 340 104Q367 119 373 98Q381 86 423 102Q394 124 384 124Q357 144 365 156Q351 161 350 143Q328 131 324 119Q293 132 291 105"/>
    <path fill="url(#__scene__-crust)" stroke="#b94d17" stroke-width="3.5" d="M247 100C224 66 299 64 317 62Q361 50 405 62Q489 64 474 99C453 110 441 89 413 93Q320 76 271 98Q258 107 247 100Z"/>
    <path stroke-linecap="round" fill="none" stroke="#b65719" stroke-width="6" d="M264 87L272 82M313 74L319 73M368 71H376M425 77L435 80M458 87H461"/>
    ${salami([[317,101,.85],[395,105,1],[360,126,.73]])}
    ${garnish([[354,105,-32,.82],[354,105,36,.7],[417,108,58,.56]])}
  </g>
  ${[205,497,527].map((x,i)=>`
    <g transform="translate(${x} ${157 + i * 9})">
      <path class="pzp-steam" fill="none" stroke="white" stroke-width="5" stroke-linecap="round"
        style="animation-delay:-${i * .85}s" d="M0 0C18-20-18-24 1-47"/>
    </g>`).join('')}
  ${[[193,102],[480,126],[239,57],[571,121],[303,177]].map(([x,y],i)=>`
    <g transform="translate(${x} ${y})">
      <use class="pzp-spark" href="#__scene__-spark" style="animation-delay:-${i * .65}s"/>
    </g>`).join('')}
</svg>`;
