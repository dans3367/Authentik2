const sides = (art: string) => [-1, 1].map(side =>
  `<g transform="scale(${side} 1)">${art}</g>`).join('');

const stars = [[57,60],[195,78],[494,60],[506,226],[239,214],[656,162],[316,27]];

const glints = [[246,99],[424,52],[294,188],[449,165],[310,45],[249,160],[393,191],[457,105],[281,70],[416,151]];

export const fluffBuff = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <radialGradient id="__scene__-coat" cy=".36" r=".65">
      <stop offset=".58" stop-color="#fffdf5"/><stop offset=".87" stop-color="#f9e9ee"/><stop offset="1" stop-color="#d9bfdf"/>
    </radialGradient>
    <path id="__scene__-star" d="M0-18Q2-2 14 0Q2 2 0 18Q-2 2-14 0Q-2-2 0-18"/>
  </defs>
  <g transform="translate(350 133)" stroke="#412846" stroke-width="4.5" stroke-linejoin="round">
    <path fill="url(#__scene__-coat)" d="M-73 131Q-112 123-92 91Q-104 63-76 53Q-65 22 0 30Q65 22 76 53Q104 63 92 91Q112 123 73 131Z"/>
    ${sides(`
      <path fill="url(#__scene__-coat)" d="M39 135C27 115 45 91 63 102Q84 88 94 107Q115 109 104 134Q72 146 39 135Z"/>
      <path stroke-width="3" fill="none" d="M61 137Q59 130 63 124M83 137Q87 129 82 124"/>`)}
    <g class="ffb-head" data-effect>
      <g class="ffb-tilt">
        ${sides(`
          <g transform="translate(69 -51)">
            <g class="ffb-ear">
              <path fill="#c27040" d="M-18 5C-6-31 46-16 50 14Q76 28 60 51Q76 84 45 89Q16 110 4 78L-18 30Z"/>
              <path fill="#ed9952" stroke="none" d="M0-7Q30-22 45 15Q71 30 54 49Q65 65 54 76Q49 36 0-7"/>
              <path stroke="#914433" fill="none" stroke-linecap="round" d="M34 26Q48 37 42 55"/>
            </g>
          </g>`)}
        <g class="ffb-coat">
          <path fill="url(#__scene__-coat)" d="M-87-17Q-100-50-73-63Q-66-96-33-89Q-11-117 16-95Q53-111 66-73Q95-70 89-34Q111-14 94 6Q116 39 86 50Q82 78 51 74Q34 96 10 83Q-9 102-35 81Q-65 88-75 63Q-108 60-96 27Q-114 5-87-17Z"/>
          <path fill="#e1c5de" stroke="none" d="M-49-54Q-39-78-15-69Q4-88 26-64Q7-74-12-57Q-34-68-49-54"/>
        </g>
        ${sides(`
          <ellipse fill="#ffb0ac" stroke="none" cx="60" cy="15" rx="15" ry="9"/>
          <g transform="translate(39 -9)">
            <g class="ffb-eye" stroke="none">
              <ellipse rx="12" ry="15" fill="#2d2036"/>
              <circle cx="-4" cy="-5" r="4.5" fill="#fff"/>
              <circle cx="5" cy="6" r="2" fill="#ffe3c7"/>
            </g>
          </g>
          <path d="M29-35Q40-42 50-34" fill="none" stroke-width="4" stroke-linecap="round"/>`)}
        <path fill="#462338" d="M-24 26Q0 15 24 26Q24 61 0 62Q-24 61-24 26Z"/>
        <g transform="translate(0 34)">
          <g class="ffb-tongue">
            <path fill="#ff7891" d="M-16 0Q0-7 16 0V14C16 36-16 36-16 14Z" stroke-width="3"/>
            <path stroke="#cf365a" stroke-width="3" d="M0 0V13"/>
          </g>
        </g>
        <path fill="#fff8e5" d="M0 25C-11 44-42 35-38 15Q-32-6 0 4Q32-6 38 15C42 35 11 44 0 25Z" stroke-width="3.5"/>
        <path fill="#302134" d="M-16 6C-23-9 23-9 16 6Q0 29-16 6Z"/>
        <ellipse fill="white" stroke="none" cx="-6" cy="2" rx="5" ry="2.5"/>
      </g>
    </g>
    <g transform="translate(0 103)">
      ${sides(`
        <path fill="#08a4a3" d="M3 0Q67-51 55 8Q65 56 3 13Z"/>
        <path fill="#74edcf" stroke="none" d="M12 2Q47-23 51-12L49 0Z"/>
        <path fill="#03666f" stroke="none" d="M10 8L42 6L31 15Z"/>`)}
      <circle cy="6" r="16" fill="#ffca38"/>
      <circle cx="-4" r="5" fill="#fff6ae" stroke="none"/>
    </g>
  </g>
  <!-- The nozzle pivots toward the pup. -->
  <g transform="translate(601 103) rotate(-9)">
    <g class="ffb-dryer" stroke="#482847" stroke-width="5" stroke-linejoin="round">
      <path fill="#f45078" d="M-4 23H29L35 103Q23 116 3 107Z"/>
      <path fill="none" stroke="#462344" stroke-width="8" d="M-2 63H15"/>
      <path fill="#624895" d="M-59-18L-102-25V25L-59 18Z"/>
      <path fill="#fc5a76" d="M-65-24L14-45C91-58 91 58 14 45L-65 24Z"/>
      <path fill="none" stroke="#ffb1b2" stroke-width="8" stroke-linecap="round" d="M-50-14L8-30"/>
      <circle cx="24" r="32" fill="#ffc5c2"/>
      <path stroke="#613b62" stroke-linecap="round" stroke-width="6" d="M12-13V13M24-19V19M36-13V13"/>
      <g class="ffb-wind" fill="none" stroke="white" stroke-width="5" stroke-linecap="round">
        <path d="M-115-15Q-167-45-195-26M-114 0H-205M-115 15Q-161 39-183 26"/>
      </g>
    </g>
  </g>
  ${stars.map(([x,y],i)=>`
    <g transform="translate(${x} ${y})">
      <use href="#__scene__-star" class="ffb-star" fill="${i % 2 ? '#ffdf64' : 'white'}" stroke="white" stroke-width="2"
        style="animation-delay:-${i * .58}s"/>
    </g>`).join('')}
  ${glints.map(([x,y],i)=>`
    <g transform="translate(${x} ${y})">
      <use class="ffb-shine" href="#__scene__-star" fill="#ffda33" stroke="#fff" stroke-width="2"
        style="animation-delay:${2.02+i*.078}s"/>
    </g>`).join('')}
</svg>`;
