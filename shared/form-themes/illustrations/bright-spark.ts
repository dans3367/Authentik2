const stars = Array.from({length:26}, (_,i) => `
  <g transform="translate(${16 + i * 123 % 699} ${9 + i * 47 % 120})">
    <path class="bsp-star" style="animation-delay:-${i*.42}s" fill="#fff3c0" d="M0-7Q1-1 5 0Q1 1 0 7Q-1 1-5 0Q-1-1 0-7"/>
  </g>`).join('');

// The nearest windows light first, followed by the towers at either end of the street.
const buildings = [[-18,5,7],[77,4,10],[154,6,5],[263,4,4],[402,4,4],[478,5,7],[572,4,9],[648,5,6]];
const skyline = buildings.map(([x,cols,rows],i) => {
  const width = cols * 17 + 8;
  const height = rows * 16 + 10;
  const delay = .85 + Math.abs(x + width/2 - 360) / 340;
  return `
    <g transform="translate(${x} ${281-height})">
      <path fill="#131139" d="M0 0H13V-9H36V0H${width}V${height}H0Z"/>
      <path fill="#35316a" d="M-2-3H${width+2}V3H-2Z"/>
      <rect x="4" y="5" width="${width-8}" height="${height-10}" fill="url(#__scene__-dim)"/>
      <rect class="bsp-windows" style="animation-delay:${delay}s" x="4" y="5" width="${width-8}" height="${height-10}" fill="url(#__scene__-lit)"/>
      <rect x="9" y="${i%2 ? 8 : 24}" width="8" height="9" fill="#f7aa62"/>
    </g>`;
}).join('');

export const brightSpark = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <pattern id="__scene__-dim" width="17" height="16" patternUnits="userSpaceOnUse" x="4" y="5">
      <rect x="5" y="3" width="8" height="9" rx="1" fill="#473c82"/>
    </pattern>
    <pattern id="__scene__-lit" width="51" height="32" patternUnits="userSpaceOnUse" x="4" y="5">
      <path fill="#ffe379" d="M5 3H13V12H5ZM22 19H30V28H22ZM39 3H47V12H39Z"/>
      <path fill="#ff9964" d="M22 3H30V12H22ZM5 19H13V28H5Z"/>
    </pattern>
    <radialGradient id="__scene__-glass" cx=".38" cy=".3" r=".76">
      <stop stop-color="#fff8c2"/><stop offset=".55" stop-color="#ffbe38"/><stop offset="1" stop-color="#f76d19"/>
    </radialGradient>
    <radialGradient id="__scene__-halo">
      <stop stop-color="#fff4a4"/><stop offset=".48" stop-color="#ffc238" stop-opacity=".7"/>
      <stop offset="1" stop-color="#ffac3f" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="__scene__-steel">
      <stop stop-color="#526398"/><stop offset=".28" stop-color="#e5f9ff"/>
      <stop offset=".72" stop-color="#839fca"/><stop offset="1" stop-color="#374477"/>
    </linearGradient>
    <path id="__scene__-glass-shape" d="M-43 93C-43 52-90 48-90-15A90 90 0 0 1 90-15C90 48 43 52 43 93Z"/>
    <path id="__scene__-cable" d="M207 268H277Q310 268 310 246Q310 225 338 225"/>
  </defs>
  ${stars}
  ${skyline}
  <ellipse cx="359" cy="280" rx="105" ry="15" fill="#060921"/>
  <g fill="none" stroke-linecap="round">
    <use href="#__scene__-cable" stroke="#0a1024" stroke-width="18"/>
    <use href="#__scene__-cable" stroke="#677cb4" stroke-width="9"/>
    <use href="#__scene__-cable" class="bsp-current" stroke="#fff48c" stroke-width="8" stroke-dasharray="175"/>
  </g>
  <g transform="translate(360 134)">
    <circle class="bsp-glow" r="182" fill="url(#__scene__-halo)"/>
    ${Array.from({length:11},(_,i)=>`
      <g transform="rotate(${i * 24 - 120})">
        <path class="bsp-ray" stroke="#ffef89" stroke-linecap="round" stroke-width="7" d="M0-116V-142"/>
      </g>`).join('')}
    <use href="#__scene__-glass-shape" fill="url(#__scene__-glass)" stroke="#392045" stroke-width="6"/>
    <use href="#__scene__-glass-shape" fill="#fff799" class="bsp-flare"/>
    <path d="M-73-23Q-69-61-35-76M-70-4L-68 4" fill="none" stroke="#fffedb" stroke-width="10" stroke-linecap="round"/>
    <path d="M70 5Q67 18 58 30" stroke="#ffde67" stroke-width="5" stroke-linecap="round"/>
    <path fill="none" stroke="#bb561b" stroke-width="5" d="M-20 87L-38 20H-16M16 87L36 6H16"/>
    <path fill="#fffad0" stroke="#eb6418" stroke-linejoin="round" stroke-width="5" d="M13-75L-39 5H-4L-19 61L42-20H6Z"/>
    <path fill="#151834" d="M-42 84H42V128L19 143H-19L-42 128Z"/>
    ${[86,102,118].map(y=>`<rect x="-49" y="${y}" width="98" height="16" rx="7" fill="url(#__scene__-steel)" stroke="#1c2245" stroke-width="4"/>`).join('')}
  </g>
  <!-- Red rocker switch and indicator -->
  <g transform="translate(171 234)" stroke="#111533" stroke-width="5">
    <rect x="-50" y="-57" width="100" height="108" rx="13" fill="#556998"/>
    <rect x="-50" y="-64" width="100" height="107" rx="13" fill="#dae6fc"/>
    <rect x="-29" y="-43" width="58" height="75" rx="9" fill="#471935"/>
    <circle class="bsp-led" cy="-53" r="5" stroke-width="2"/>
    <g class="bsp-switch" data-effect>
      <rect x="-23" y="-27" width="46" height="51" rx="6" fill="#f04430" stroke="#951d23" stroke-width="3"/>
      <path stroke="#ff9d61" stroke-linecap="round" d="M-14-19H14"/>
      <path stroke="white" stroke-width="4" d="M0-9V3"/>
      <circle cy="14" r="5" fill="none" stroke="white" stroke-width="3"/>
    </g>
  </g>
</svg>`;
