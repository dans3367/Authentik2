const blossoms = [[-72,-50,29,'#ffae21'], [76,-48,30,'#f95647'], [4,-62,31,'#fff9d6']] as const;
const flowers = blossoms.map(([x,y,r,color], i) => `
  <g class="clb-stem" style="animation-delay:${.78 + i * .13}s">
    <path fill="none" stroke="#224e3c" stroke-width="7" stroke-linecap="round" d="M0 2Q${x * .6} 0 ${x} ${y}"/>
    <g transform="translate(${x} ${y})">
      <g class="clb-petals" style="animation-delay:${.78 + i * .13}s">
        ${Array.from({ length: 8 }, (_, petal) => `
          <ellipse transform="rotate(${petal * 45})" cy="-16" rx="9" ry="${r - 16}" fill="${color}"/>`).join('')}
        <circle r="12" fill="#953f2c"/><circle r="8" fill="#ffd657"/>
      </g>
    </g>
  </g>`).join('');

const motif = Array.from({ length: 8 }, (_, i) => `
  <ellipse transform="rotate(${i * 45})" cy="-20" rx="7" ry="14"/>`).join('');

export const clayBloom = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-clay">
      <stop stop-color="#9d4027"/><stop offset=".3" stop-color="#df582d"/>
      <stop offset=".72" stop-color="#ff9056"/><stop offset="1" stop-color="#cb5429"/>
    </linearGradient>
    <linearGradient id="__scene__-blue">
      <stop stop-color="#162760"/><stop offset=".55" stop-color="#224ec0"/><stop offset=".87" stop-color="#3268d6"/><stop offset="1" stop-color="#19327f"/>
    </linearGradient>
    <path id="__scene__-jar" d="M-50-71C-38-47-105-53-105 2Q-105 48-56 71Q0 81 56 71Q105 48 105 2C105-53 38-47 50-71Z"/>
    <clipPath id="__scene__-body"><use href="#__scene__-jar"/></clipPath>
    <clipPath id="__scene__-glaze">
      <path class="clb-pour" d="M-125-298H125V-18Q101 26 83-6T48 0Q28 62 13 4T-26-7Q-45 45-67 4T-97 0Q-110 30-125-5Z"/>
    </clipPath>
    <g id="__scene__-pattern" fill="#fff3cf">
      ${motif}
      <circle r="10" fill="#ffd357"/>
      <g transform="translate(-79 -4) scale(.62 .83)">${motif}</g>
      <g transform="translate(79 -4) scale(.62 .83)">${motif}</g>
      <path d="M-43-2Q-66-25-39-31Q-28-18-43-2M-43 4Q-68 18-48 29Q-32 23-43 4M43-2Q66-25 39-31Q28-18 43-2M43 4Q68 18 48 29Q32 23 43 4"/>
      <path stroke="#ffcb54" stroke-width="6" fill="none" d="M-114-51Q0-29 114-51M-114 33Q0 62 114 33"/>
    </g>
  </defs>
  <g class="clb-cloud" fill="#fff8dc">
    <path d="M169 66Q174 54 188 56Q204 22 228 53Q248 50 254 66Z"/>
    <path d="M448 71Q459 60 473 63Q486 43 504 62Q518 57 527 71Z"/>
  </g>
  <g transform="translate(360 184)">
    <!-- Turntable and foot -->
    <path fill="#603728" d="M-91 81H91V94Q86 119 0 119Q-86 119-91 94Z"/>
    <path fill="#ad6543" d="M-151 65H151V80C151 121-151 121-151 80Z"/>
    <ellipse cy="65" rx="151" ry="32" fill="#ffd48a"/>
    <ellipse cy="65" rx="139" ry="25" fill="none" stroke="#d89250" stroke-width="3"/>
    <ellipse cy="69" rx="94" ry="18" fill="#b8673e"/>
    <path fill="#963c25" d="M-55 62H55V77Q0 87-55 77Z"/>
    <use href="#__scene__-jar" fill="url(#__scene__-clay)"/>
    <g clip-path="url(#__scene__-body)">
      <use href="#__scene__-pattern"/>
      <g clip-path="url(#__scene__-glaze)">
        <rect x="-111" y="-80" width="222" height="160" fill="url(#__scene__-blue)"/>
        <use href="#__scene__-pattern"/>
      </g>
      <path fill="none" stroke="#fff" stroke-linecap="round" opacity=".46" stroke-width="7" d="M68-33Q90-22 91-6M91 6L89 14"/>
    </g>
    <g transform="translate(0 -72)">
      <rect x="-59" y="-9" width="118" height="18" rx="9" fill="#ff9652"/>
      <rect class="clb-rim" data-effect x="-59" y="-9" width="118" height="18" rx="9" fill="#224cbe"/>
      <ellipse cy="-3" rx="50" ry="5" fill="#582d2c"/>
      <g transform="translate(0 -4)">
        <g class="clb-leaves">
          <path fill="#18503c" d="M0 0Q-29-47-109-18Q-57 13 0 0M0 0Q44-41 108-13Q41 10 0 0"/>
          <path fill="#498339" d="M0 0Q-50-28-44-84Q-7-58 0 0M0 0Q3-64 45-81Q52-36 0 0"/>
        </g>
        ${flowers}
      </g>
    </g>
    ${[[-151,-68],[-126,6],[139,-38],[117,-106]].map(([x,y],i)=>`
      <g transform="translate(${x} ${y})">
        <path class="clb-spark" style="animation-delay:-${i * .74}s" fill="#fff9cd" d="M0-19Q2-2 14 0Q2 2 0 19Q-2 2-14 0Q-2-2 0-19"/>
      </g>`).join('')}
  </g>
</svg>`;
