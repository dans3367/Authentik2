const sides = (art: string) => [-1, 1].map(side =>
  `<g transform="scale(${side} 1)">${art}</g>`).join('');

const clippings = Array.from({length:12}, (_,i) => `
  <g transform="translate(${i < 6 ? 459 : 431} ${i < 6 ? 98 - i * 6 : 45})">
    <path class="dpm-lock" fill="${i % 2 ? '#ff9938' : '#9f3d1a'}" style="animation-delay:${.52 + i * .135}s;--drift:${(i < 6 ? 34 : 102) + i % 4 * 16}px"
      d="M0 0Q5 7 19-4Q14 13 0 0"/>
  </g>`).join('');

export const dapperMane = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <clipPath id="__scene__-tube"><rect x="-31" y="-59" width="62" height="118" rx="6"/></clipPath>
    <pattern id="__scene__-stripe" width="90" height="80" patternUnits="userSpaceOnUse" patternTransform="skewY(-28)">
      <rect width="90" height="80" fill="#fff7dd"/>
      <rect width="90" height="20" fill="#e73431"/>
      <rect y="40" width="90" height="20" fill="#1968b0"/>
    </pattern>
    <linearGradient id="__scene__-gold">
      <stop stop-color="#864524"/><stop offset=".27" stop-color="#fff5b6"/><stop offset=".46" stop-color="#ffca62"/>
      <stop offset=".8" stop-color="#a56228"/><stop offset="1" stop-color="#ffdb80"/>
    </linearGradient>
    <linearGradient id="__scene__-mane" x2="0" y2="1">
      <stop stop-color="#e87823"/><stop offset=".62" stop-color="#ac381b"/><stop offset="1" stop-color="#67201b"/>
    </linearGradient>
    <pattern id="__scene__-cape" width="22" height="12" patternUnits="userSpaceOnUse">
      <rect width="22" height="12" fill="#fbefcf"/><path fill="#c6372e" d="M0 0H10V12H0Z"/>
    </pattern>
  </defs>
  <!-- Move a full stripe repeat behind the fixed glass. -->
  <g transform="translate(81 101)">
    <g clip-path="url(#__scene__-tube)">
      <rect class="dpm-spin" x="-31" y="-140" width="62" height="202" fill="url(#__scene__-stripe)"/>
      <path fill="#220e20" opacity=".25" d="M15-61H31V61H15Z"/>
      <path stroke="white" stroke-width="7" opacity=".64" d="M-19-60V60"/>
    </g>
    <g fill="url(#__scene__-gold)" stroke="#251923" stroke-width="3">
      <path d="M-32-55C-32-96 32-96 32-55ZM-32 55C-32 96 32 96 32 55Z"/>
      <rect x="-38" y="-65" width="76" height="14" rx="6"/><rect x="-38" y="51" width="76" height="14" rx="6"/>
    </g>
  </g>
  <g transform="translate(360 145)" stroke="#351b20" stroke-width="5" stroke-linejoin="round">
    <path fill="url(#__scene__-cape)" d="M-160 174Q-157 115-75 98H75Q157 115 160 174"/>
    <g class="dpm-head">
      <g class="dpm-trim">
        <path fill="url(#__scene__-mane)" d="M-114-15Q-145-88-67-98Q-38-137 0-109Q54-135 75-95Q143-72 114-18L132 22L111 18Q119 76 61 93Q40 119 0 132Q-40 119-61 93Q-119 76-111 18L-132 22Z"/>
        ${sides(`
          <path fill="#72231c" stroke="none" d="M93-47Q139-28 98 3L110-14Q97-6 93 18Q118 34 77 65L86 43Q75 65 54 81L81 23Z"/>
          <path fill="#fda439" d="M47-47C43-99 120-104 95-40Q89-29 76-24Z"/>
          <circle cx="76" cy="-60" r="13" fill="#9c3d27" stroke="none"/>`)}
      </g>
      <path fill="#ffb345" d="M0-75Q92-76 80-7L88 12L79 10Q73 73 0 85Q-73 73-79 10L-88 12L-80-7Q-92-76 0-75Z"/>
      <path fill="#ffe1a0" stroke="none" d="M-21-17L-9-57H10L20-15L28 33H-28Z"/>
      <path fill="#fff0c3" d="M-47 19Q-34 4 0 14Q34 4 47 19Q68 49 24 61Q0 84-24 61Q-68 49-47 19Z"/>
      ${sides(`
        <path d="M20-26Q36-44 55-32" fill="none" stroke-width="8" stroke-linecap="round"/>
        <g transform="translate(37 -9)">
          <g class="dpm-eye">
            <ellipse rx="9" ry="12" fill="#20151b" stroke="none"/>
            <circle cx="-2" cy="-4" r="3.6" fill="white" stroke="none"/>
          </g>
        </g>
        <g class="dpm-curl">
          <path fill="#45231f" stroke-width="3" d="M0 31C22-10 60 59 66 13C86 47 28 59 0 31Z"/>
          <path fill="#90442b" stroke="none" d="M9 27Q20 11 40 29Q23 23 9 27"/>
        </g>`)}
      <path fill="#2b1820" d="M-17 10C-21 2 21 2 17 10Q0 33-17 10"/>
      <path fill="none" stroke-linecap="round" d="M-10 50Q0 57 10 50"/>
      <g transform="translate(0 -55)">
        <g class="dpm-quiff">
          <path fill="url(#__scene__-mane)" d="M-77 21Q-97-44-23-56Q60-96 88-35C98-4 60 16 25 6Q-51-11-77 21Z"/>
          <path fill="#fe9e32" stroke="none" d="M-64-12Q12-82 63-48Q35-98-58-32ZM-40-8Q12-42 47-25Q72-14 79-39Q85-4 50-10Q2-21-40-8Z"/>
        </g>
      </g>
    </g>
    ${sides('<path fill="#102c3a" d="M0 126Q57 79 57 109V150Q54 174 0 136Z"/><path fill="#35606a" stroke="none" d="M19 127L47 111V126Z"/>')}
    <rect x="-14" y="116" width="28" height="30" rx="8" fill="url(#__scene__-gold)"/>
  </g>
  <!-- Both blades rotate about the brass pivot. -->
  <g transform="translate(556 91)">
    <g class="dpm-shears" data-effect>
      <g transform="rotate(37)">
        ${[-1,1].map(dir=>`
          <g transform="scale(1 ${dir})">
            <g class="dpm-blade">
              <path fill="#ddeef3" stroke="#192336" stroke-width="3" d="M-97 0Q-76-12-9-8L50 0L48 9L-12 4Z"/>
              <path fill="#8ba0b4" d="M-85-1L-2-6V1Z"/>
              <ellipse cx="63" rx="23" ry="17" stroke="#ffca5b" stroke-width="9" fill="none"/>
            </g>
          </g>`).join('')}
        <circle r="9" fill="url(#__scene__-gold)" stroke="#4a2722" stroke-width="3"/>
      </g>
    </g>
  </g>
  ${clippings}
  ${[[161,56],[226,177],[500,177],[440,50],[142,111],[561,210]].map(([x,y],i)=>`
    <g transform="translate(${x} ${y})">
      <path class="dpm-star" fill="#ffdf81" style="animation-delay:-${i*.62}s" d="M0-17Q2-2 13 0Q2 2 0 17Q-2 2-13 0Q-2-2 0-17"/>
    </g>`).join('')}
</svg>`;
