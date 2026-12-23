// Each droplet travels from the nozzle to a fixed point in a fan.
const mist = Array.from({ length: 42 }, (_, i) => {
  const x = 74 + (i * 47) % 162;
  const y = x * ((i * 31) % 90 - 33) / 100;
  const particle = i % 5 === 0
    ? '<path fill="#fff9d4" stroke="#d58425" d="M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9"/>'
    : `<circle r="${1.2 + i % 4 * .63}" fill="${i % 2 ? '#fffef1' : '#c46b1e'}"/>`;
  return `<g class="rse-mist" style="--x:-${x}px;--y:${y}px;animation-delay:${.34 + i * .014}s">${particle}</g>`;
}).join('');

const petals = [[40,64,1],[145,94,.67],[232,164,.82],[579,67,.84],[670,91,1.14],[473,233,.57]];
const gleams = [[299,117,1],[435,219,.67],[490,81,.73],[184,130,.58],[249,68,.62],[615,139,.85]];

export const roseAtelier = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-brass">
      <stop stop-color="#8e401e"/><stop offset=".12" stop-color="#f6b544"/><stop offset=".27" stop-color="#fff2a8"/>
      <stop offset=".44" stop-color="#ffcd61"/><stop offset=".74" stop-color="#be5a1b"/><stop offset=".91" stop-color="#ffcf65"/><stop offset="1" stop-color="#93401c"/>
    </linearGradient>
    <linearGradient id="__scene__-glass" x2=".25" y2="1">
      <stop stop-color="#fff7dc"/><stop offset=".36" stop-color="#ffb192"/><stop offset=".55" stop-color="#f26062"/><stop offset="1" stop-color="#a80f46"/>
    </linearGradient>
    <radialGradient id="__scene__-velvet" cx=".38" cy=".2" r=".8">
      <stop stop-color="#ff958d"/><stop offset=".57" stop-color="#dd3358"/><stop offset="1" stop-color="#7d0c3a"/>
    </radialGradient>
    <linearGradient id="__scene__-light">
      <stop stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#fff" stop-opacity=".85"/><stop offset=".72" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="__scene__-bottle">
      <path d="M-34-86H34L84-62L102-26V42L78 77L49 87H-49L-78 77L-102 42V-26L-84-62Z"/>
    </clipPath>
    <path id="__scene__-leaf" fill="url(#__scene__-velvet)" d="M-17-7Q-3-12 16 3Q-8 14-17-7"/>
  </defs>
  ${petals.map(([x,y,s],i)=>`
    <g transform="translate(${x} ${y}) rotate(${i * 53}) scale(${s})">
      <use href="#__scene__-leaf" class="rse-petal" style="animation-delay:-${i * 1.75}s"/>
    </g>`).join('')}

  <!-- Braided hose and fabric bulb. -->
  <path d="M380 53C518 4 454 119 510 114" stroke="#781237" fill="none" stroke-width="8"/>
  <path d="M380 51C518 2 454 117 510 112" stroke="#f39886" fill="none" stroke-width="3" stroke-dasharray="3 3"/>
  <g transform="translate(500 114) rotate(23)">
    <g class="rse-swing">
      <g fill="url(#__scene__-brass)" stroke="#984622" stroke-width="1.5">
        <rect x="-4" y="-10" width="28" height="20" rx="5"/>
        <rect x="5" y="-14" width="12" height="28" rx="4"/>
      </g>
      <g transform="translate(15 0)">
        <g class="rse-bulb" data-effect>
          <path fill="url(#__scene__-velvet)" stroke="#932043" stroke-width="2" d="M0-9C21-14 39-51 78-35C115-21 110 33 71 37C35 43 23 16 0 9Z"/>
          ${[-2,-1,0,1,2].map(i=>`
            <path fill="none" stroke="#ffd28e" opacity=".53" stroke-width="1.5" d="M1 ${i * 3}Q70 ${i * 26} 101 ${i * 3}"/>`).join('')}
          <path fill="none" stroke="#ffccc0" stroke-width="3.5" stroke-linecap="round" d="M39-24Q62-38 78-28"/>
          <circle cx="102" r="6" fill="url(#__scene__-brass)"/>
        </g>
      </g>
    </g>
  </g>

  <g transform="translate(360 182)">
    <g clip-path="url(#__scene__-bottle)">
      <path fill="url(#__scene__-glass)" d="M-104-90H104V90H-104Z"/>
      <path fill="#ffc4a8" d="M-99-24L-35-81H35L99-24Z"/>
      <path fill="#fa7a78" d="M-103-21Q-37-14 103-21V47H-103Z"/>
      <path fill="#c32253" d="M-103-16Q0-10 103-16V48L60 76H-60L-103 48Z"/>
      ${[-1,1].map(side => `
        <g transform="scale(${side} 1)">
          <path fill="#ffa18e" d="M23-83L56-24L58 51L34 83H17L29 48L28-24Z"/>
          <path fill="#fff3dc" opacity=".55" d="M34-86L84-62L72-25L67 49L52 86L58-26Z"/>
          <path fill="#a31541" d="M84-62L90-24L85 47L67 79L73 47L77-25Z"/>
          <path fill="#ffc1a5" d="M96-34L102-24V42L78 77L93 44Z"/>
          <path fill="#ff6c68" d="M0-83L15-26L11 49L0 81Z"/>
          <path stroke="#ffefe1" stroke-width="2" opacity=".84" fill="none" d="M31-79L63-27L62 47L39 83M88-48L94-28V36"/>
        </g>`).join('')}
      <path fill="none" stroke="#ffddae" stroke-width="4" d="M-99-24L-60-28H60L99-24M-89 43L-61 52H61L89 43"/>
      <path fill="#ff9f87" d="M-83 70L-44 76H44L83 70L51 90H-51Z"/>
      <path fill="url(#__scene__-light)" class="rse-sheen" d="M-20-88H43L-24 88H-87Z"/>
    </g>
    <path fill="none" stroke="#ac3741" stroke-width="2" d="M-34-86H34L84-62L102-26V42L78 77L49 87H-49L-78 77L-102 42V-26L-84-62Z"/>
    <circle cy="8" r="45" fill="url(#__scene__-brass)"/>
    <circle cy="8" r="40" fill="#fff2d9" stroke="#b76532" stroke-width="1.5"/>
    <circle cy="8" r="35" fill="none" stroke="#d5a05c" stroke-width="1" stroke-dasharray="2 3"/>
    <g fill="#ae244e" transform="translate(0 5)">
      <path d="M-18-9Q-10-25 6-18Q22-13 14 0Q8-14-2-11Q-14-9-7 0Z"/>
      <path d="M-20-6Q-12-3-3 3Q11 7 19-6Q19 11 1 15Q-18 13-20-6M-5-3Q0-12 8-4Q8 4-5-3"/>
      <path d="M0 24Q-15 25-20 13Q-7 13 0 24Q6 14 20 13Q15 25 0 24"/>
    </g>
    <g fill="url(#__scene__-brass)" stroke="#9a4e25" stroke-width="1.6">
      <path d="M-26-123H26V-99H-26Z"/>
      <rect x="-35" y="-107" width="70" height="23" rx="6"/>
      <rect x="-40" y="-91" width="80" height="9" rx="4"/>
      <rect x="-40" y="-136" width="69" height="14" rx="4"/>
      <rect x="-26" y="-144" width="52" height="29" rx="6"/>
      <rect x="-20" y="-151" width="40" height="8" rx="4"/>
    </g>
    <path stroke="#fff3a5" stroke-width="2" d="M-28-103H27M-30-87H28M-21-139H20"/>
    <ellipse cx="-40" cy="-129" rx="3" ry="6" fill="#71332d"/>
  </g>
  <g transform="translate(319 53)">${mist}</g>
  ${gleams.map(([x,y,s],i)=>`
    <g transform="translate(${x} ${y}) scale(${s})">
      <path class="rse-star" fill="#fff9dd" style="animation-delay:-${i * .79}s" d="M0-24Q2-2 17 0Q2 2 0 24Q-2 2-17 0Q-2-2 0-24"/>
    </g>`).join('')}
</svg>`;
