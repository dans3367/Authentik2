const stacks = [[130,260,4,5], [568,249,6,6], [623,269,3,5]];
const coins = stacks.map(([x,y,base,extra], stack) => `
  <g transform="translate(${x} ${y})">
    ${Array.from({length: base + extra}, (_, i) => `
      <g transform="translate(0 ${-i * 12})">
        <use href="#__scene__-coin" ${i >= base ? `class="pny-extra" style="--arrive:${1.15 + stack * .18 + (i - base) * .14}s;--leave:${3.64 - (i - base) * .1}s"` : ''}/>
      </g>`).join('')}
  </g>`).join('');

export const pennyWise = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <radialGradient id="__scene__-pink" cx=".63" cy=".25" r=".8">
      <stop stop-color="#ffe0dc"/><stop offset=".57" stop-color="#ff94ac"/><stop offset=".88" stop-color="#f76489"/><stop offset="1" stop-color="#e24471"/>
    </radialGradient>
    <g id="__scene__-coin" stroke="#9b531e" stroke-width="3">
      <path fill="#eca027" d="M-43-6H43V5C43 20-43 20-43 5Z"/>
      <path stroke="#ffdf61" stroke-width="5" d="M-30-2V10M-21-1V12M15-2V13"/>
      <ellipse cy="-6" rx="43" ry="10" fill="#ffda40"/>
      <ellipse cy="-6" rx="33" ry="5" fill="#ffbb25" stroke="#ffed9e" stroke-width="2"/>
    </g>
    <clipPath id="__scene__-slot"><rect x="-44" y="-122" width="88" height="122"/></clipPath>
    <path id="__scene__-gleam" d="M0-21Q2-2 16 0Q2 2 0 21Q-2 2-16 0Q-2-2 0-21Z"/>
  </defs>
  <g stroke="#158063" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path class="pny-chart" d="M-5 199L116 132L182 152L281 97L371 136L489 105L535 119L631 49" pathLength="1" stroke-dasharray="1"/>
    <path class="pny-arrow" d="M594 46L631 49L624 84"/>
  </g>
  ${coins}
  <g transform="translate(348 273)">
    <g class="pny-hop" data-effect>
      <g stroke="#632642" stroke-width="5" stroke-linejoin="round">
        <path fill="#d84267" d="M-64-45H-32L-30-6H-58ZM57-44H90L88-7H62Z"/>
        <g transform="translate(-119 -97)">
          <path class="pny-tail" fill="none" stroke="#d34069" stroke-linecap="round" stroke-width="8" d="M0 0C-13 11-47-15-34-30C-16-50-5-13-32-14Q-51-15-55-32"/>
        </g>
        <path fill="#ed6083" d="M63-154Q108-221 109-201Q115-171 90-135Z"/>
        <path fill="url(#__scene__-pink)" d="M-128-96C-128-155-76-187 0-187C80-187 127-149 128-95Q128-55 87-30L83-3H45L41-18Q0-8-50-17L-57-2H-94L-96-33Q-128-51-128-96Z"/>
        <path fill="#ff96a5" d="M25-132Q-2-176 13-205Q21-214 69-171Z"/>
        <path fill="#d83c63" stroke="none" d="M29-148Q17-168 22-191L53-170Z"/>
        <path fill="#ff7e95" d="M112-120H135C165-120 166-61 135-61H110"/>
        <ellipse cx="136" cy="-90" rx="23" ry="30" fill="#ffacb6"/>
      </g>
      <g fill="#762741">
        <ellipse cx="129" cy="-90" rx="4" ry="10"/><ellipse cx="144" cy="-90" rx="4" ry="10"/>
        <ellipse cx="-34" cy="-174" rx="39" ry="6"/>
      </g>
      <ellipse cx="59" cy="-85" rx="20" ry="11" fill="#fd6586"/>
      <g transform="translate(79 -115)">
        <g class="pny-eye">
          <circle r="11" fill="#431c38"/><circle cx="-3" cy="-4" r="3.6" fill="white"/>
        </g>
        <path class="pny-wink" fill="none" stroke="#431c38" stroke-width="6" stroke-linecap="round" d="M-11 1Q0-12 11 1"/>
      </g>
      <g stroke-linecap="round" fill="none">
        <path stroke="#61203e" stroke-width="5" d="M77-70Q88-57 102-69"/>
        <path stroke="#ffe0de" stroke-width="10" d="M-105-108Q-101-134-77-145M-105-88V-86"/>
      </g>
    </g>
  </g>
  <g transform="translate(314 99)" clip-path="url(#__scene__-slot)">
    <g class="pny-drop">
      <g transform="translate(0 -55)">
        <g class="pny-float">
          <circle r="34" fill="#ffcd22" stroke="#98531d" stroke-width="4"/>
          <circle r="27" fill="#ffaf18" stroke="#fff28a" stroke-width="4"/>
          <path fill="none" stroke="#8a4319" stroke-width="5" stroke-linecap="round" d="M9-10C-1-17-17-9-6-2L6 2C17 9 1 17-9 10M0-17V17"/>
        </g>
      </g>
    </g>
  </g>
  ${[[82,69], [196,105], [254,48], [475,58], [527,142], [686,180]].map(([x,y], i)=>`
    <g transform="translate(${x} ${y})">
      <use class="pny-shine" href="#__scene__-gleam" fill="#fffbd7" style="animation-delay:-${i * .67}s"/>
    </g>`).join('')}
</svg>`;
