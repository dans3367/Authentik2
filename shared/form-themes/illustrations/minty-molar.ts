const bubbles = [[64,163,23],[104,97,7],[238,183,12],[474,239,8],[642,168,16],[609,93,7],[271,290,9],[225,332,18],[684,285,32],[52,331,14],[503,327,24],[169,261,5]];
const stars = [[78,93,14],[235,64,20],[478,116,13],[613,198,20],[464,216,11],[219,222,9]];

export const mintyMolar = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <radialGradient id="__scene__-enamel" cx=".4" cy=".31" r=".71">
      <stop offset=".43" stop-color="white"/><stop offset=".76" stop-color="#e5fcff"/><stop offset=".9" stop-color="#b7e7ff"/><stop offset="1" stop-color="#8cc9fa"/>
    </radialGradient>
    <linearGradient id="__scene__-paste" x2="1" y2="0">
      <stop stop-color="#cfebff"/><stop offset=".33" stop-color="white"/><stop offset=".65" stop-color="white"/><stop offset="1" stop-color="#a8d8f2"/>
    </linearGradient>
    <g id="__scene__-bubble" stroke="white">
      <circle r="15" stroke-width="1.65" fill="#fff" fill-opacity=".24"/>
      <path d="M-10-4Q-8-9-4-10" fill="none" stroke-linecap="round" stroke-width="3.5"/>
      <circle cx="7" cy="8" r="1.4" fill="white"/>
    </g>
    <path id="__scene__-star" d="M0-16Q2-2 13 0Q2 2 0 16Q-2 2-13 0Q-2-2 0-16"/>
  </defs>

  <ellipse cx="350" cy="271" rx="99" ry="10" fill="#147899" opacity=".18"/>
  <!-- Striped toothpaste with a curl of gel on the nozzle. -->
  <g transform="translate(147 137) rotate(-19)">
    <g class="mm-paste" stroke="#104975" stroke-width="4.5" stroke-linejoin="round">
      <path fill="url(#__scene__-paste)" d="M-15 1H15L38 25L48 143H-48L-38 25Z"/>
      <path fill="#1c8bf2" stroke="none" d="M-36 32Q-5 51 37 25L44 109Q12 128-43 111Z"/>
      <path fill="#0b59c3" stroke="none" d="M-42 96Q-6 115 42 77L44 109Q6 128-43 111Z"/>
      <path fill="#aff9f7" d="M-49 138H49V149H-49Z"/>
      <path fill="white" stroke="none" d="M-22 67Q-24 45 0 54Q24 45 22 67C18 88 8 103 5 84Q0 67-5 84C-8 103-18 88-22 67"/>
      <path fill="#f9ffff" d="M-15 0V-21H15V0ZM-20-17H20V-10H-20Z"/>
      <path fill="#39debd" d="M-14-21C-35-47 23-44 15-70C36-57 32-41 14-21Z"/>
      <path stroke="white" fill="none" stroke-linecap="round" d="M-6-27Q-8-33 7-39T23-55"/>
    </g>
  </g>

  <g transform="translate(350 150)">
    <g class="mm-hover">
      <g class="mm-tooth">
        <path fill="url(#__scene__-enamel)" stroke="#104975" stroke-width="6" stroke-linejoin="round"
          d="M0-87C-85-130-131-50-96 23C-77 62-83 107-51 107C-22 107-26 42 0 42C26 42 22 107 51 107C83 107 77 62 96 23C131-50 85-130 0-87Z"/>
        <path fill="none" stroke="#bfe6f8" stroke-width="6" stroke-linecap="round" d="M-6-86Q15-74 32-83M-86-36Q-81-68-53-72"/>
        ${[-1,1].map(side => `
          <g transform="translate(${side * 44} -12)">
            <ellipse cx="${side * 18}" cy="21" rx="16" ry="9" fill="#ff99a1"/>
            <g class="mm-blink">
              <ellipse rx="10.5" ry="14.5" fill="#10345b"/>
              <circle cx="-3" cy="-5" r="3.6" fill="white"/>
            </g>
          </g>`).join('')}
        <path fill="#123763" d="M-23 2Q0 10 23 2C22 37-22 37-23 2"/>
        <path fill="#ff707c" d="M-14 19Q0 10 14 19Q0 33-14 19"/>
      </g>
    </g>
  </g>
  ${bubbles.map(([x,y,r],i)=>`
    <g transform="translate(${x} ${y}) scale(${r / 15})">
      <use href="#__scene__-bubble" class="mm-bubble" style="animation-delay:-${i * .85}s"/>
    </g>`).join('')}

  <!-- The head turns bristles-down as it reaches the crown. -->
  <g transform="translate(531 91)">
    <g class="mm-brush" data-effect>
      <g class="mm-rock">
        <g transform="rotate(-22)" stroke="#104975" stroke-linejoin="round" stroke-width="4.5">
          <path fill="white" d="M-7-31H-39V-17L-34-15L-39-12V1L-34 4L-39 7V21L-35 23L-39 26V33H-7Z"/>
          <path stroke="#74c9f6" stroke-width="3.5" d="M-30-23H0M-33-6H-4M-33 14H0M-30 26H0"/>
          <path fill="#ff6c66" d="M-11-29Q-11-42 0-42T11-30V34C11 83 23 92 23 139V182C23 211-21 211-21 182V135C-21 91-11 83-11 34Z"/>
          <path fill="none" stroke="#ffb99a" stroke-width="5" stroke-linecap="round" d="M-3-30V30M-12 130V178"/>
          <path fill="#eb4054" stroke="none" d="M-8 131C-8 107 14 107 14 131V169C14 193-8 193-8 169Z"/>
          <path stroke="#ffb0a1" stroke-width="4" stroke-linecap="round" d="M0 133H7M0 145H7M0 157H7"/>
        </g>
      </g>
    </g>
  </g>
  ${Array.from({length:18},(_,i)=>`
    <g transform="translate(${302 + i * 47 % 97} 62)">
      <circle class="mm-foam" style="animation-delay:${.7 + i * .082}s;--drift:${(i % 2 ? 1 : -1) * (16 + i * 17 % 70)}px"
        r="${5 + i * 7 % 12}" fill="#fff" stroke="#afedf6" stroke-width="2"/>
    </g>`).join('')}
  ${stars.map(([x,y,r],i)=>`
    <g transform="translate(${x} ${y}) scale(${r / 16})">
      <use class="mm-star" href="#__scene__-star" fill="${i%2 ? '#fff466' : 'white'}" stroke="white" stroke-width="2" style="animation-delay:-${i * .63}s"/>
    </g>`).join('')}
  ${[[282,85],[402,191],[431,94]].map(([x,y],i)=>`
    <g transform="translate(${x} ${y})">
      <use class="mm-gleam" href="#__scene__-star" fill="#fff352" stroke="#1c80ba" stroke-width="1.6" style="animation-delay:${2.38 + i * .18}s"/>
    </g>`).join('')}
</svg>`;
