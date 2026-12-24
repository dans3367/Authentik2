const wheels = [-106, 111].map(x => `
  <g transform="translate(${x} 0)">
    <circle r="34" fill="#111930" stroke="#0c1325" stroke-width="4"/>
    <circle r="24" fill="#687698"/>
    <g class="rsh-wheel">
      <circle r="18" fill="none" stroke="#e5effb" stroke-width="7" stroke-dasharray="11.3 7.55"/>
      <circle r="10" fill="#152445"/><circle r="6" fill="#ffbc2f"/>
    </g>
  </g>`).join('');

export const rushDelivery = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-yellow" x2="0" y2="1">
      <stop stop-color="#ffed79"/><stop offset=".27" stop-color="#ffce33"/>
      <stop offset="1" stop-color="#f88c1c"/>
    </linearGradient>
    <radialGradient id="__scene__-lamp">
      <stop stop-color="#ffeb82" stop-opacity=".86"/><stop offset="1" stop-color="#ffaa66" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle class="rsh-lamp" cx="51" cy="55" r="47" fill="url(#__scene__-lamp)"/>
  <g class="rsh-cloud" fill="#ffc0aa">
    <path d="M102 77Q108 66 124 68Q138 50 156 64Q179 34 195 65Q212 60 221 77Z"/>
    <path d="M220 36Q228 25 242 29Q264 6 279 25Q303 21 307 36Z"/>
  </g>
  <path fill="none" stroke="#403661" stroke-width="4" stroke-linecap="round" d="M340 34Q350 32 355 41Q361 30 370 29M304 58Q314 57 318 64Q322 55 329 55"/>
  <g transform="translate(560 220)">
    <g class="rsh-box">
      <ellipse rx="56" ry="6" fill="#462e58" opacity=".5"/>
      <path fill="#e58b42" stroke="#5c2e2a" stroke-width="4" d="M-40 0V-52L-27-65H27L40-52V0Z"/>
      <path fill="#ffbf63" d="M-38-50H38V-2H-38Z"/>
      <path fill="#fdf2bd" d="M-7-64H7L10-51V-31L0-36L-10-31V-51Z"/>
      <path stroke="#833926" stroke-width="3" d="M-39-51H39"/>
      <path fill="#fff9d4" d="M7-25H33V-8H7Z"/>
      <path stroke="#6a4235" stroke-width="3" d="M11-19H28M11-14H22"/>
    </g>
    <g transform="translate(0 -113)">
      <g class="rsh-check">
        <circle r="36" fill="#008867" stroke="#eaffd4" stroke-width="5"/>
        <path stroke="white" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none" d="M-17-1L-5 12L18-13"/>
        <path stroke="#fff194" stroke-width="6" stroke-linecap="round" d="M-51-4H-68M-47-23L-61-33M51-4H68M47-23L61-33"/>
      </g>
    </g>
  </g>
  <g transform="translate(270 238)">
    <g class="rsh-drive" data-effect>
      <ellipse cy="32" rx="194" ry="11" fill="#131932" opacity=".76"/>
      <g class="rsh-body">
        <g stroke="#121e38" stroke-width="6" stroke-linejoin="round">
          <path fill="#1e2c4c" d="M-176-27H181V8H-176Z"/>
          <!-- Cargo box and cab -->
          <path fill="url(#__scene__-yellow)" d="M-179-12V-134Q-179-151-159-151H30Q48-151 48-133V-12Z"/>
          <path fill="#ffb51e" d="M49-12V-123H99Q112-123 120-110L148-61L176-52Q187-48 187-30V-12Z"/>
          <path fill="#225170" d="M67-106H104L132-61H67Z"/>
          <path fill="#f76928" d="M-179-36H48V-12H-179ZM48-36H184V-12H48Z"/>
          <path fill="#ffd032" d="M-148 0A42 42 0 0 1-64 0H-148ZM69 0A42 42 0 0 1 153 0H69Z"/>
          <rect x="-189" y="-14" width="34" height="18" rx="5" fill="#9eacc4"/>
          <rect x="159" y="-14" width="38" height="18" rx="5" fill="#9eacc4"/>
          <rect x="160" y="-42" width="27" height="17" rx="5" fill="#fff9ae" stroke-width="4"/>
          <rect x="-185" y="-56" width="13" height="24" rx="4" fill="#ee4431" stroke-width="4"/>
        </g>
        <path fill="#86cfe3" d="M70-77L94-103H103L107-96L78-64H70ZM90-64L112-89L116-82L99-64Z"/>
        <path fill="none" stroke="#fff1a1" stroke-width="6" stroke-linecap="round" d="M-166-116V-130Q-166-141-153-141H-75"/>
        <path stroke="#222045" stroke-width="6" stroke-linecap="round" d="M70-49H84"/>
        <!-- Winged parcel emblem -->
        <g transform="translate(-63 -88)" fill="#183154">
          <path d="M-34-16L0-31L34-16L0-1ZM-34-10L-3 4V38L-34 23ZM34-10L3 4V38L34 23Z"/>
          <path fill="#fff4d1" d="M-20-22L-11-26L23-11V4L15 8V-6Z"/>
          ${[-1,1].map(side=>`<path transform="scale(${side} 1)" d="M41-14H92L82-4H41ZM41 1H76L66 11H41ZM41 16H60L50 26H41Z"/>`).join('')}
        </g>
        <g class="rsh-beam">
          <path fill="#fff49b" opacity=".48" d="M187-39L276-63V-5L187-27Z"/>
          <circle cx="179" cy="-34" r="37" fill="url(#__scene__-lamp)"/>
        </g>
      </g>
      ${wheels}
    </g>
  </g>
</svg>`;
