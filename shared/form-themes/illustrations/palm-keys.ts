const confetti = Array.from({ length: 26 }, (_, i) => `
  <g transform="translate(${148 + (i * 101) % 440} ${8 + (i * 71) % 65})">
    <path class="pmk-confetti" fill="${['#fff4be','#f64a30','#05a3a9','#ffd937'][i % 4]}"
      style="animation-delay:${.62 + (i % 7) * .12}s" d="M-4-6H4V6H-4Z"/>
  </g>`).join('');

export const palmKeys = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <g class="pmk-birds" fill="none" stroke="#14495a" stroke-width="3" stroke-linecap="round">
    <path d="M175 39Q187 36 193 45Q196 36 209 33M217 56Q226 54 231 62Q234 54 243 53M220 21Q226 19 230 25Q235 17 243 18"/>
  </g>
  <g fill="#ffda78" class="pmk-lights">
    <path d="M164 158H205V226H164ZM211 158H253V226H211ZM259 158H300V226H259ZM419 158H457V226H419ZM463 158H498V226H463Z"/>
    <path fill="#e98146" d="M165 220V211H175V201Q189 194 204 200V226H165ZM211 199H252V226H211ZM259 211H277V226H259Z"/>
    <path stroke="#a44c38" stroke-width="3" d="M279 163V225"/>
    <path fill="#fff6af" d="M261 188L270 167H288L297 188Z"/>
  </g>
  <!-- A double-sided panel suspended from the timber post. -->
  <path fill="#557951" d="M631 284L691 302L663 307L607 284Z"/>
  <path fill="#f3cea2" d="M608 109H631V284H608Z"/>
  <path fill="#fffce2" d="M608 109H624V284H608Z"/>
  <path fill="#18464a" d="M603 110V104L619 90L635 104V110Z"/>
  <path fill="#e7b385" d="M474 122H651V141H474Z"/>
  <path fill="#fff9dd" d="M474 122H651V135H474Z"/>
  <path stroke="#28433e" stroke-width="5" stroke-linecap="round" d="M501 137V160M579 137V160"/>
  <g transform="translate(540 155)">
    <g class="pmk-sway">
      <g transform="translate(0 42)">
        <g class="pmk-panel" data-effect>
          <rect x="-64" y="-42" width="128" height="89" rx="6" fill="#173c42"/>
          <rect x="-64" y="-42" width="128" height="84" rx="6" fill="#fffce6"/>
          <rect x="-59" y="-37" width="118" height="74" rx="3" fill="#d9422d"/>
          <g fill="#fffce6" font-family="Arial,sans-serif" font-weight="900" text-anchor="middle">
            <text y="-7" font-size="25" letter-spacing="4">FOR</text>
            <text y="26" font-size="35">SALE</text>
            <g class="pmk-sold">
              <rect x="-59" y="-37" width="118" height="74" rx="3" fill="#00665d"/>
              <path fill="none" stroke="#ffd268" stroke-width="3" d="M-30-24H30M-30 24H30"/>
              <text y="11" font-size="35">SOLD</text>
            </g>
          </g>
        </g>
      </g>
    </g>
  </g>
  <g transform="translate(330 63)">
    <g class="pmk-key">
      <g transform="rotate(-25)" stroke="#80411c" stroke-width="4" stroke-linejoin="round">
        <path fill="#ffa724" d="M-22-9H70V17H59V7H48V20H36V8H-22Z"/>
        <path fill="#ffed8f" stroke="none" d="M-20-7H67V0H-20Z"/>
        <circle cx="-41" r="31" fill="#ffca35"/>
        <circle cx="-41" r="20" fill="#ffec8a" stroke="#ed8a19"/>
        <path fill="#aa4d1b" stroke="none" d="M-57 0L-41-14L-25 0H-29V11H-38V2H-44V11H-53V0Z"/>
      </g>
      <path fill="#fff" d="M-64-36Q-62-20-48-18Q-62-17-64 0Q-66-17-80-18Q-66-20-64-36M75-7Q77 5 87 7Q77 9 75 21Q73 9 63 7Q73 5 75-7"/>
    </g>
  </g>
  ${confetti}
  ${[[56,289],[136,262],[180,279],[523,298],[653,262],[704,231]].map(([x,y],i)=>`
    <g transform="translate(${x} ${y})">
      <g class="pmk-bloom" style="animation-delay:-${i * .46}s">
        <path fill="#ff7360" d="M0 0Q-25-7-19-18Q-8-17 0 0Q-11-24 2-30Q13-23 0 0Q10-22 23-19Q21-6 0 0"/>
        <circle cy="-4" r="4" fill="#ffda66"/>
      </g>
    </g>`).join('')}
</svg>`;
