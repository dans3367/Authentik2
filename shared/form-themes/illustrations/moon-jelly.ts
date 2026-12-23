// Each strand begins at the bell's rim. Stagger the wave down the skirt.
const threads = [-85, -69, -50, -34, -15, 8, 26, 43, 59, 76, 88].map((x, i) => `
  <g transform="translate(${x} 5) scale(${i % 2 ? -1 : 1} ${.72 + (i % 4) / 9})">
    <path class="mj-thread" style="animation-delay: ${i * -.56}s" stroke="${i % 3 ? '#ffcae9' : '#90fff7'}"
      stroke-width="${i % 3 ? 1.4 : 2.2}" d="M0 0C32 48-37 46-5 87Q9 106-11 138"/>
  </g>`).join('');

const frills = [-47, -16, 12, 45].map((x, i) => `
  <g transform="translate(${x} 0) scale(${i % 2 ? -1 : 1} ${[.85, 1.15, 1, .76][i]})">
    <g class="mj-frill" style="animation-delay:${-i * .83}s">
      <path fill="url(#__scene__-silk)" d="M-8-10Q-25 18-4 29C19 44-26 53-8 71S12 86-3 119C37 88 10 84 8 68S39 34 16 21Q9 15 18-10Z"/>
      <path fill="none" stroke="#ffecbf" stroke-width="1.8" d="M-8-10Q-25 18-4 29C19 44-26 53-8 71S12 86-3 119"/>
    </g>
  </g>`).join('');

// The two smaller jellies use the same anatomy at different depths.
const jelly = `
  <ellipse class="mj-halo" cy="-21" rx="197" ry="162" fill="url(#__scene__-glow)"/>
  <ellipse rx="106" ry="20" fill="#932c93"/>
  <g fill="none" opacity=".84">${threads}</g>
  ${frills}
  <g class="mj-bell">
    <path fill="url(#__scene__-bell)" stroke="#ffd6cb" stroke-width="2"
      d="M-107 0C-113-48-70-101 1-101S111-45 107 0Q-1 26-107 0Z"/>
    <path fill="#ffbb95" opacity=".58" d="M-97-26C-88-67-49-95 0-95-60-87-67-49-97-26"/>
    <path fill="none" stroke="#ffddad" stroke-width="1.6" opacity=".63"
      d="M-79 6Q-82-69-15-97M-44 10Q-50-55-7-99M61 9Q63-68 15-97M92 4Q99-57 25-97M7 11Q20-44 5-99"/>
    <path fill="none" stroke="#fff6be" stroke-width="4" stroke-linecap="round" d="M-74-68Q-51-91-15-95M-84-54l3-5"/>
    <g fill="#fff4bc">
      ${[[-66,-48,3],[-73,-36,1.5],[-40,-73,2.5],[-26,-60,4],[8,-76,2],[30,-62,3.5],[56,-50,1.8],[78,-35,3],[48,-27,3],[-46,-28,2],[-28,-36,1.5],[21,-43,2.5],[65,-39,2],[3,-30,1.6],[-6,-48,3]].map(([x,y,r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}
      <path d="M-52-65Q-51-53-42-52-51-51-52-39-53-51-62-52-53-53-52-65M54-78Q55-68 62-67 55-66 54-56 53-66 46-67 53-68 54-78"/>
    </g>
    <path fill="#b8348c" opacity=".58" d="M-105-13Q-84-20-72-8-56-21-36-7-14-19 0-6 19-20 36-8 56-23 72-10 88-23 105-13L107 0Q0 27-107 0Z"/>
    <path fill="none" stroke="#ffeeb5" stroke-width="5" stroke-linecap="round"
      d="M-106 0Q-97 14-76 4-62 20-41 10-26 24-2 12 17 24 37 10 57 20 75 5 96 14 106 0"/>
    <path fill="none" stroke="#ffeff4" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round" d="M-99-8Q-3 11 99-8"/>
  </g>`;

const sparks = Array.from({ length: 33 }, (_, i) => `
  <g transform="translate(${(i * 173 + 21) % 706} ${(i * 57 + 40) % 289}) scale(${.34 + (i % 6) / 9})">
    <g class="mj-spark" style="animation-delay:${i * -.69}s">
      ${i % 3 ? '<circle r="2.8" fill="#92fffa"/>' : '<path d="M0-11Q1-1 8 0 1 1 0 11-1 1-8 0-1-1 0-11" fill="#fff0c7"/>'}
    </g>
  </g>`).join('');

export const moonJelly = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <radialGradient id="__scene__-glow">
      <stop stop-color="#ff9dcd" stop-opacity=".86"/><stop offset=".6" stop-color="#e766fe" stop-opacity=".34"/><stop offset="1" stop-color="#fe67ad" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="__scene__-bell" cx=".45" cy=".05" r=".93">
      <stop stop-color="#fff4ae"/><stop offset=".42" stop-color="#ff9e92"/><stop offset=".81" stop-color="#fa5798"/><stop offset="1" stop-color="#df64d8"/>
    </radialGradient>
    <linearGradient id="__scene__-silk" x2="0" y2="1">
      <stop stop-color="#ff749c"/><stop offset=".4" stop-color="#ffad8e"/><stop offset=".75" stop-color="#f986e1"/><stop offset="1" stop-color="#ac9bff" stop-opacity=".2"/>
    </linearGradient>
  </defs>
  <g class="mj-shoal">
    ${[[520,218,.85],[565,238,.55],[484,195,.52],[562,205,.58]].map(([x,y,size]) => `
      <g transform="translate(${x} ${y}) rotate(9) scale(${size})">
        <path fill="#ffad53" d="M0 0Q15-16 35-2L47-11 44 0 47 10 35 2Q15 14 0 0"/>
        <path fill="#fff7a8" d="M0 0Q15-16 35-2L47-11 44-1Q24-6 0 0"/><circle cx="9" cy="-1" r="2" fill="#3d2758"/>
      </g>`).join('')}
  </g>
  <g transform="translate(172 107) rotate(-19) scale(.41)" style="filter:hue-rotate(-132deg)">
    <g class="mj-drift" style="animation-delay:-1.8s">${jelly}</g>
  </g>
  <g transform="translate(554 153) rotate(23) scale(.32)" style="filter:hue-rotate(-67deg)">
    <g class="mj-drift" style="animation-delay:-3.4s">${jelly}</g>
  </g>
  <g transform="translate(365 148)">
    <g class="mj-pulse" data-effect fill="none" stroke="#9dfbff">
      <circle r="123" stroke-width="3"/><circle r="112" stroke-width="1.5" stroke-dasharray="4 9"/>
      <circle r="166" stroke-width="1"/><circle r="88" fill="url(#__scene__-glow)" stroke="#ffbdcc" stroke-width="4"/>
    </g>
    <g class="mj-drift"><g transform="rotate(12)">${jelly}</g></g>
  </g>
  ${sparks}
  ${[68,125,221,252,468,513,599,658].map((x,i) => `
    <g transform="translate(${x} ${168 + (i * 71) % 145}) scale(${.4 + i % 3 * .27})">
      <g class="mj-bubble" style="animation-delay:${i * -1.37}s">
        <circle r="7" fill="#84ebff" fill-opacity=".18" stroke="#8de2ff"/><path d="M-4-1Q-4-4 0-5" fill="none" stroke="#e6ffff" stroke-width="2"/>
      </g>
    </g>`).join('')}
</svg>`;
