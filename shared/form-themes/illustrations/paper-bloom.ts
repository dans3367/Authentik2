// Build each flower around a local origin so the petals can open independently of the stems.
const flower = (x: number, y: number, scale: number, color: string, shade: string, petals: number, delay: number) => `
  <g transform="translate(${x} ${y}) scale(${scale})">
    <g class="pbm-flower" style="animation-delay:${delay}s">
      ${Array.from({ length: petals }, (_, i) => `
        <g transform="rotate(${360 * i / petals})">
          <path fill="${i % 2 ? color : shade}" d="${petals > 8
            ? 'M0 1C-13-15-12-42 0-42S13-15 0 1'
            : 'M0 2C-17-12-33-44-10-42Q-1-51 7-43C30-47 25-17 0 2'}"/>
          <path stroke="#fff7d8" opacity=".42" stroke-width="1.4" fill="none" d="M0-9Q-3-20 0-32"/>
        </g>`).join('')}
      <circle r="13" fill="${petals > 8 ? '#ed9729' : '#492433'}"/>
      ${Array.from({ length: 9 }, (_, i) => `<circle transform="rotate(${i * 40})" cy="-10" r="1.7" fill="#ffe38d"/>`).join('')}
      <circle r="6" fill="${petals > 8 ? '#ffc453' : '#291e2b'}"/>
    </g>
  </g>`;

const butterfly = (x: number, y: number, direction: number, color: string, delay: number) => `
  <g transform="translate(${x} ${y}) scale(${direction} 1)">
    <g class="pbm-trip">
      <g class="pbm-float" style="animation-delay:${delay}s">
        <g transform="rotate(22)">
          ${[-1, 1].map(side => `
            <g transform="scale(${side} 1)">
              <g class="pbm-wing">
                <path fill="${color}" stroke="#213a40" stroke-width="2.3" d="M0 3C7-29 40-32 24-7L18 0C35 15 10 28 0 3Z"/>
                <path fill="#263741" d="M21-22Q37-26 24-6L15 1Q24-11 21-22M16 5Q26 13 14 16L10 15Z"/>
                <circle fill="#fff9dc" cx="24" cy="-15" r="2"/>
              </g>
            </g>`).join('')}
          <path stroke="#213a40" stroke-width="3" stroke-linecap="round" d="M0-7V10"/>
          <path stroke="#213a40" stroke-width="1.5" fill="none" d="M0-6Q-1-14-7-14M0-6Q1-14 7-14"/>
        </g>
      </g>
    </g>
  </g>`;

const halfBook = `
  <path fill="#842c27" d="M5 9Q-81-20-222-2V-11L-175-90Q-81-107 0-75Z"/>
  <path fill="#ee5a3a" d="M0 3Q-81-27-222-9L-175-95Q-81-112 0-76Z"/>
  <path fill="#e2b376" d="M0 0Q-68-28-208-14L-169-95Q-65-116 0-76Z"/>
  <path fill="none" stroke="#fff0c7" stroke-width="2" d="M-205-18Q-79-36 0-5M-202-24Q-71-46 0-10"/>
  <path fill="url(#__scene__-page)" d="M0-5Q-79-52-199-27L-167-102Q-74-127 0-76Z"/>
  <path fill="#fffae9" d="M0-9Q-74-63-189-36L-159-110Q-68-136 0-76Z"/>
  <g fill="none" stroke="#c8ad83" stroke-width="2" opacity=".7">
    <path d="M-150-92Q-92-105-51-90M-155-83Q-90-96-45-79M-159-73Q-114-83-83-80M-164-61Q-80-78-33-47M-169-51Q-108-64-69-54"/>
  </g>`;

const dust = Array.from({ length: 17 }, (_, i) => `
  <g transform="translate(${143 + i * 131 % 442} ${62 + i * 83 % 156})">
    <path class="pbm-dust" fill="#fffbe5" style="animation-delay:${-i * .67}s" d="M0-7Q1-1 5 0Q1 1 0 7Q-1 1-5 0Q-1-1 0-7"/>
  </g>`).join('');

export const paperBloom = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-page" x2=".85" y2=".5">
      <stop stop-color="#fff8d8"/><stop offset=".68" stop-color="#f8e0af"/><stop offset="1" stop-color="#d8ac76"/>
    </linearGradient>
    <g id="__scene__-leaf">
      <path fill="currentColor" d="M0 0Q-24-56 12-83Q43-26 0 0"/>
      <path fill="#fff5ba" opacity=".25" d="M0 0Q-24-56 12-83L0 0"/>
      <path fill="none" stroke="#fff6b1" stroke-width="1.6" d="M0 0 10-69M4-31 19-50M6-40-3-58"/>
    </g>
  </defs>
  <g transform="translate(360 273)">
    ${halfBook}<g transform="scale(-1 1)">${halfBook}</g>
    <path fill="#8c302f" d="M-24 1Q0 8 24 1V8Q0 21-24 8Z"/>
    <path fill="#f15138" d="M89-25L70 25 87 18 96 28 113-29Z"/>
    <g class="pbm-page">
      <path fill="url(#__scene__-page)" d="M0-9Q-74-63-189-36L-159-110Q-68-136 0-76Z"/>
      <path fill="none" stroke="#c99e68" opacity=".7" stroke-width="2" d="M-147-95Q-103-103-53-91M-152-86Q-103-94-66-86M-166-54Q-98-71-39-49"/>
      <path fill="#88a678" d="M-109-63q-18-19-34-10 12 12 34 10-5-25-22-23 3 14 22 23 16-23 36-13-5 9-36 13"/>
    </g>
  </g>
  <g transform="translate(360 239)">
    <g class="pbm-garden" data-effect>
      <g class="pbm-sway">
        <g fill="none" stroke="#27634a" stroke-width="4.5" stroke-linecap="round">
          <path d="M0 0Q-58-99-156-101M0 0Q-7-121-85-144M0 0Q30-101 4-166M0 0Q36-119 111-139M0 0Q67-78 159-82"/>
        </g>
        ${[[-36,-50,-54,.95],[-78,-87,-22,.87],[20,-64,49,1.03],[56,-77,13,.83],[84,-63,55,.82],[-8,-69,-18,1.04],[23,-19,67,.94],[-19,-15,-69,1.12],[-52,-23,-88,.87],[61,-30,84,.88]].map(([x,y,r,s],i) => `
          <use href="#__scene__-leaf" color="${['#136551','#72a35a','#28916b'][i % 3]}" transform="translate(${x} ${y}) rotate(${r}) scale(${s})"/>`).join('')}
        ${flower(-151,-101,.64,'#fffff3','#ffefca',12,.13)}
        ${flower(-85,-145,.98,'#ff7652','#ed422c',7,.26)}
        ${flower(9,-168,.91,'#ffcb37','#ff9f20',13,.02)}
        ${flower(111,-139,.88,'#fffef5','#ffefd0',12,.31)}
        ${flower(156,-80,.64,'#ffa5b4','#d74a72',7,.08)}
        ${flower(64,-84,1.08,'#ff6541','#d72f23',7,.21)}
        ${flower(-36,-82,.82,'#ffb0b5','#ef6788',8,.42)}
        ${flower(-101,-48,.44,'#ffcb37','#ff9f20',12,.17)}
      </g>
    </g>
  </g>
  ${butterfly(167,67,1,'#fc9837',-.6)}
  ${butterfly(544,81,-1,'#8f85e8',-2.4)}
  ${dust}
</svg>`;
