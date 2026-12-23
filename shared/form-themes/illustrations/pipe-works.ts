const gaugeTicks = Array.from({length:13}, (_, i) =>
  `<path transform="rotate(${i * 20 - 120})" stroke="${i > 9 ? '#c73121' : '#12375b'}"
    stroke-width="${i % 3 ? 2 : 4}" d="M0-37V${i % 3 ? -31 : -26}"/>`).join('');

const splash = Array.from({length:10}, (_,i) => `
  <g transform="translate(447 208)">
    <ellipse class="pwk-splash" rx="3.5" ry="6" fill="#a0f7ff"
      style="--dx:${(i%2 ? 1 : -1)*(16+i*4)}px;--dy:-${26+i*11%34}px;animation-delay:${.98 + i*.091}s"/>
  </g>`).join('');

export const pipeWorks = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-metal">
      <stop stop-color="#496581"/><stop offset=".16" stop-color="#a4c4da"/><stop offset=".31" stop-color="#f0f9ff"/>
      <stop offset=".54" stop-color="#acc9df"/><stop offset=".83" stop-color="#5982a3"/><stop offset="1" stop-color="#c0e7f7"/>
    </linearGradient>
    <linearGradient id="__scene__-bucket">
      <stop stop-color="#13539d"/><stop offset=".23" stop-color="#42bcec"/><stop offset=".55" stop-color="#148ed7"/>
      <stop offset="1" stop-color="#184b93"/>
    </linearGradient>
    <g id="__scene__-coupler">
      <rect x="-13" y="-31" width="26" height="62" rx="5" fill="#c86c35" stroke="#192338" stroke-width="4"/>
      <path fill="#ffbd6a" d="M-10-26H10V-9H-10Z"/>
      <path fill="#8f3828" d="M-10 13H10V25H-10Z"/>
      <path stroke="#fff0a3" stroke-width="4" d="M-8-17H8"/>
    </g>
    <path id="__scene__-pipe" d="M-9 203H137Q174 203 174 165V134Q174 99 209 99H400Q447 99 447 140V146"/>
    <path id="__scene__-drop" d="M0-15Q-18 5-6 11Q0 16 6 11Q18 5 0-15"/>
  </defs>
  <g fill="none" stroke-linejoin="round">
    <use href="#__scene__-pipe" stroke="#0a2035" stroke-width="54"/>
    <use href="#__scene__-pipe" stroke="#a34324" stroke-width="45"/>
    <use href="#__scene__-pipe" stroke="#e17b3e" stroke-width="35" y="-4"/>
    <use href="#__scene__-pipe" stroke="#ffbd73" stroke-width="14" y="-11"/>
    <use href="#__scene__-pipe" stroke="#ffde9b" stroke-width="4" y="-13"/>
  </g>
  <use href="#__scene__-coupler" x="117" y="203"/>
  <use href="#__scene__-coupler" transform="translate(174 156) rotate(90)"/>
  <g transform="translate(71 90)">
    <rect x="-12" y="31" width="24" height="69" fill="url(#__scene__-metal)" stroke="#0e263a" stroke-width="4"/>
    <circle r="55" fill="url(#__scene__-metal)" stroke="#0e2239" stroke-width="5"/>
    <circle r="45" fill="#fff5d9" stroke="#354861" stroke-width="4"/>
    ${gaugeTicks}
    <g class="pwk-needle"><path fill="#dc301e" d="M-4 9L0-33L4 9Z"/></g>
    <circle r="6" fill="#122d4a"/>
    <use href="#__scene__-drop" fill="#1882b4" transform="translate(0 24) scale(.65)"/>
  </g>
  <!-- Clear inspection tube between the wheel and spout. -->
  <rect x="307" y="78" width="94" height="42" fill="#21445e"/>
  <path class="pwk-flow" fill="none" stroke="#1fcdf1" stroke-width="33" stroke-dasharray="99" d="M306 99H401"/>
  <path class="pwk-bubbles" stroke="#b7ffff" stroke-width="5" stroke-dasharray="2 14 9 20" stroke-linecap="round" d="M319 101H391"/>
  <path fill="#dbfbff" opacity=".62" d="M309 82H397V89H309Z"/>
  <use href="#__scene__-coupler" x="315" y="99"/>
  <use href="#__scene__-coupler" x="396" y="99"/>
  <g transform="translate(260 99)">
    <circle r="54" fill="#522124" stroke="#1e1d28" stroke-width="6"/>
    <g class="pwk-valve" data-effect>
      ${[0,60,120,180,240,300].map(angle=>`
        <g transform="rotate(${angle})">
          <path fill="#f35331" stroke="#941c20" stroke-width="4" d="M-18 0L-10-67H10L18 0Z"/>
          <circle cy="-68" r="15" fill="#ec321c" stroke="#991c16" stroke-width="5"/>
        </g>`).join('')}
      <circle r="65" stroke="#80151e" stroke-width="25" fill="none"/>
      <circle r="65" stroke="#ed361d" stroke-width="17" fill="none"/>
      <path stroke="#ff8b54" stroke-width="5" stroke-linecap="round" fill="none" d="M-67-8Q-56-64-4-68M32-60L44-53"/>
      <circle r="27" fill="#c61f1c" stroke="#6b151a" stroke-width="4"/>
      <path fill="url(#__scene__-metal)" stroke="#442230" stroke-width="4" d="M-18 0L-10-16H10L18 0L10 16H-10Z"/>
      <circle r="7" fill="#213d58"/>
    </g>
  </g>

  <ellipse cx="477" cy="222" rx="109" ry="24" fill="#103462" stroke="#90e2fc" stroke-width="6"/>
  <ellipse cx="477" cy="222" rx="101" ry="18" fill="#27bddd"/>
  <g transform="translate(447 222)">
    <ellipse class="pwk-ripple" rx="66" ry="12" fill="none" stroke="#d9ffff" stroke-width="3"/>
  </g>
  <g transform="translate(447 141)">
    <g class="pwk-stream">
      <path fill="#21c9fe" d="M-14 0H14L12 72Q23 88 43 86H-43Q-23 88-12 72Z"/>
      <path class="pwk-streak" fill="none" stroke="#beffff" stroke-width="5" stroke-dasharray="22 14" d="M-6 0V76M6 0V65"/>
    </g>
    <use class="pwk-drip" href="#__scene__-drop" fill="#4adcf8"/>
  </g>
  <use href="#__scene__-coupler" transform="translate(447 141) rotate(90)"/>
  ${splash}
  <g transform="translate(522 209)">
    <g class="pwk-duck">
      <path fill="#ffbf16" stroke="#99441d" stroke-width="3" d="M-33-8C-53-36-11-56 1-29Q5-19-1-11Q17 0 36-13Q37 17 1 18Q-57 19-33-8Z"/>
      <path fill="#ffed78" d="M-6-5Q8 8 26-3Q15 16-4 9Z"/>
      <path fill="#ff6524" d="M-33-22L-51-19Q-50-10-33-12Z"/>
      <circle cx="-23" cy="-26" r="4.2" fill="#241937"/>
      <circle cx="-24" cy="-27" r="1.3" fill="white"/>
    </g>
  </g>
  <path fill="none" stroke="#b0ffff" stroke-width="3" stroke-linecap="round" d="M493 226Q520 234 546 226M548 220L560 216"/>
  <path fill="url(#__scene__-bucket)" stroke="#0d2749" stroke-width="4" d="M368 222Q477 264 586 222L567 283Q477 311 387 283Z"/>
  <path fill="none" stroke="#c1f8ff" stroke-linecap="round" stroke-width="8" d="M367 220Q477 264 587 220"/>
  <path fill="none" stroke="#0f476a" stroke-width="5" d="M385 235Q478 332 568 235"/>
  <path stroke="#c4dded" stroke-width="3" fill="none" d="M385 233Q478 330 568 233"/>
  <rect x="453" y="274" rx="6" width="48" height="13" fill="#182c44"/>
</svg>`;
