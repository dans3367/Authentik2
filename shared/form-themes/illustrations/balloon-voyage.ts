const balloons = [
  [75, 28, .55, '#e65439'], [202, 71, .77, '#11707e'], [153, 46, .28, '#71517b'],
  [474, 65, .34, '#ce5151'], [553, 25, .92, '#dc4439'], [512, 26, .25, '#167589'],
].map(([x, y, scale, color], i) => `
  <g transform="translate(${x} ${y}) scale(${scale})" fill="${color}">
    <g class="bv-float" style="animation-delay:-${i * 2.1}s">
      <path d="M-7 62C-13 53-32 40-32 26a32 28 0 0 1 64 0C32 40 13 53 7 62Z"/>
      <path fill="#ffe3a2" d="M-5 62C-6 47-45 6 0-2-27 6-3 46-2 62ZM5 62C6 47 45 6 0-2 27 6 3 46 2 62Z"/>
      <path fill="#4c2142" opacity=".27" d="M-32 26Q-32 4-6-2-36 20 19 47L7 62H-7Q-32 39-32 26"/>
      <path stroke="#58313a" stroke-width="2" fill="none" d="M-7 61L-4 72H4L7 61"/>
      <path fill="#52243b" d="M-6 71H6L4 79H-4Z"/>
    </g>
  </g>`).join('');

export const balloonVoyage = `<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <radialGradient id="__scene__-silk" cx=".74" cy=".28" r=".77">
      <stop stop-color="#ffad39"/><stop offset=".45" stop-color="#ff5321"/><stop offset=".8" stop-color="#d72320"/><stop offset="1" stop-color="#92233b"/>
    </radialGradient>
    <linearGradient id="__scene__-cream" x2=".78" y2=".38">
      <stop stop-color="#ff9a3c"/><stop offset=".56" stop-color="#ffdc80"/><stop offset="1" stop-color="#fff4bd"/>
    </linearGradient>
    <radialGradient id="__scene__-heat">
      <stop stop-color="white"/><stop offset=".28" stop-color="#ffed54"/><stop offset="1" stop-color="#ff8c19" stop-opacity="0"/>
    </radialGradient>
    <path id="__scene__-bird" d="M-21-4Q-7-6 0 2 4-10 19-12 7-6 1 9-8-2-21-4"/>
  </defs>
  <g class="bv-clouds" fill="#fff7d8">
    <path d="M-19 73l77-5q10-13 25-9 15-27 41-23 27 2 34 21 16-5 31 10l51 4zm102 8 86-4-11 4zM465 77l77-4q10-14 25-10 22-32 51-6 19-4 29 12l90 5z"/>
    <path fill="#ffdf9b" d="M66 70q12-8 23-6 23-22 44-3 22-5 37 6zm514 3q19-18 35-7 10-2 20 5z"/>
  </g>
  ${balloons}
  <g class="bv-flock" fill="#154557">
    <use href="#__scene__-bird" transform="translate(156 94) scale(.83)"/>
    <use href="#__scene__-bird" transform="translate(121 85) scale(.52)"/>
    <use href="#__scene__-bird" transform="translate(126 105) scale(.37)"/>
  </g>
  <g transform="translate(357 24)">
    <g class="bv-lift" data-effect>
      <g class="bv-drift">
        <!-- Suspension cables, with the lower rig free to swing. -->
        <g class="bv-rig">
          <path fill="none" stroke="#522337" stroke-width="3" d="M-65 121L-32 233M65 121L32 233M-18 166L-28 229M18 166L28 229"/>
          <path class="bv-scarf" fill="#ff3d26" d="M-8 216C-46 198-48 224-84 202L-76 215-89 218C-55 237-42 213-12 227Z"/>
          <g class="bv-paw" fill="#9c4324" stroke="#602937" stroke-width="2">
            <path d="M14 228Q33 217 39 197C45 183 61 192 56 206Q45 233 20 241Z"/>
            <ellipse fill="#ffc488" stroke="none" cx="48" cy="203" rx="5.5" ry="6"/>
          </g>
          <!-- The bear's ears, goggles and muzzle. -->
          <path fill="#743024" d="M-26 231Q-27 207 0 206T26 231"/>
          <g fill="#b95326" stroke="#622c2c" stroke-width="2.4">
            <circle cx="-22" cy="183" r="10"/><circle cx="22" cy="183" r="10"/>
          </g>
          <g fill="#ffbd73"><circle cx="-22" cy="183" r="5"/><circle cx="22" cy="183" r="5"/></g>
          <path fill="#d66b2c" stroke="#723129" stroke-width="2" d="M-28 201Q-28 174 0 174T28 201Q28 218 0 219T-28 201"/>
          <path fill="#ffae48" d="M0 176Q25 174 27 199L20 200Q16 184 0 176"/>
          <path stroke="#582536" stroke-width="6" d="M-26 190Q0 179 26 189"/>
          <g stroke="#ffbc45" stroke-width="2.8" fill="#134258">
            <circle cx="-10" cy="182" r="9"/><circle cx="10" cy="182" r="9"/>
          </g>
          <path stroke="#97f3ea" stroke-width="2.5" stroke-linecap="round" d="M-14 183l5-5m15 5 5-5"/>
          <ellipse cy="207" rx="14" ry="10" fill="#ffe3a7"/>
          <path fill="none" stroke="#361e2b" stroke-width="3" stroke-linecap="round" d="M-17 199q3-5 6 0m22 0q3-5 6 0M-5 208q5 6 10 0"/>
          <ellipse cy="204" rx="5" ry="3.5" fill="#361e2b"/>
          <path stroke="#f7351b" stroke-width="8" fill="none" d="M-22 215Q0 225 22 215"/>
          <path fill="#954222" stroke="#562536" stroke-width="2.6" d="M-36 226H36L29 257Q0 265-29 257Z"/>
          <path fill="#f59b31" d="M-11 231H34L27 256Q11 260-8 258Z"/>
          <path stroke="#73302a" fill="none" stroke-width="2" d="M-32 240Q0 244 32 240M-31 249Q0 253 31 249M-20 230L-17 259M18 231L15 259"/>
          <rect x="-39" y="224" width="78" height="9" rx="4" fill="#ffba40" stroke="#71282a" stroke-width="2.5"/>
          <path fill="#c95928" stroke="#743024" stroke-width="2" d="M-22 231q-8-14 5-14t6 14q-5 5-11 0"/>
          <path fill="#146171" d="M-10 225H10V244L0 252-10 244Z"/>
          <path fill="#fff4ba" d="M0 227L2 236 8 238 2 240 0 248-2 240-8 238-2 236Z"/>
        </g>
        <path fill="url(#__scene__-silk)" stroke="#a32f27" stroke-width="1.6" d="M-20 168C-39 145-102 114-102 74C-102 24-59 0 0 0S102 24 102 74C102 114 39 145 20 168Z"/>
        <path fill="url(#__scene__-cream)" d="M-17 167C-39 133-153 19-11 1-100 19-42 110-12 167ZM17 167C39 133 153 19 11 1 100 19 42 110 12 167ZM-5 167C-8 118-42 9 0 0 42 9 8 118 5 167Z"/>
        <path fill="#135266" d="M-101 63Q-3 94 101 63L102 78Q0 111-102 78Z"/>
        <path fill="none" stroke="#ffdb71" stroke-width="3" d="M-101 63Q-3 94 101 63M-102 78Q0 111 102 78"/>
        <path fill="none" stroke="#ffe191" stroke-width="3.5" stroke-dasharray="1 11" stroke-linecap="round" d="M-101 71Q0 103 101 71"/>
        <path fill="none" stroke="#fff2ab" stroke-width="2.4" d="M-98 82Q-75 122-58 91Q-29 139 0 94Q29 139 58 91Q75 122 98 82"/>
        <circle cy="85" r="25" fill="#103f56" stroke="#ffcd51" stroke-width="4"/>
        <circle cy="85" r="18" fill="none" stroke="#55a69b" stroke-width="1.6"/>
        <path fill="#fff0a0" d="M0 62L5 80 20 85 5 90 0 108-5 90-20 85-5 80Z"/>
        <path fill="#ff7d2a" d="M0 62V85L-5 80ZM20 85H0L5 80ZM0 108V85L5 90ZM-20 85H0L-5 90Z"/>
        <path fill="#145466" d="M-32 155Q0 162 32 155L21 169H-21Z"/>
        <path stroke="#ffbc3b" stroke-width="4" d="M-22 168H22"/>
        <ellipse class="bv-fire" cy="153" rx="64" ry="59" fill="url(#__scene__-heat)"/>
      </g>
    </g>
  </g>
</svg>`;
