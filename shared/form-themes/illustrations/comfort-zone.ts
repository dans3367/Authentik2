const snow = Array.from({length:36}, (_,i)=>`
  <g transform="translate(${(i * 149) % 722} ${(i * 97) % 240 - 25})">
    <circle class="cz-snow" fill="#fff" r="${1.7 + i % 4 * .58}" style="animation-delay:-${i*.59}s"/>
  </g>`).join('');

const fan = Array.from({length:5}, (_,i)=>`
  <g transform="rotate(${i*72})">
    <path fill="#75c6d6" d="M-8-4Q-39-22-26-51Q-9-72 24-56C39-46-5-39 8-8Z"/>
    <path fill="#4389a5" d="M-4-6Q-27-40 22-56Q6-39 8-8Z"/>
  </g>`).join('');

const windows = [89,199].map(x=>`
  <g transform="translate(${x} 178)">
    <circle r="69" fill="url(#__scene__-warm)"/>
    <path fill="#ffe48c" d="M-25-27H25V27H-25Z"/>
    <path fill="#ffbb50" d="M-25-27H25V-15L-25 4Z"/>
    <path stroke="#9e512e" stroke-width="5" d="M-25 0H25M0-27V27"/>
  </g>`).join('');

export const comfortZone = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <radialGradient id="__scene__-warm">
      <stop stop-color="#ffde51"/><stop offset="1" stop-color="#ffb931" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="__scene__-unit" x2=".2" y2="1">
      <stop stop-color="#fff"/><stop offset=".6" stop-color="#f1faff"/><stop offset="1" stop-color="#a5d0e5"/>
    </linearGradient>
    <linearGradient id="__scene__-dial" x2=".6" y2="1">
      <stop stop-color="#fff"/><stop offset=".55" stop-color="#b4ccdc"/><stop offset="1" stop-color="#7795ab"/>
    </linearGradient>
    <path id="__scene__-line" d="M303 214H262Q250 214 250 226V240Q250 249 238 249H161Q143 249 143 233V206"/>
  </defs>
  <g class="cz-windows">
    ${windows}
    <circle cx="143" cy="110" r="16" fill="#ffcf65"/>
    <path stroke="#a2522c" stroke-width="4" d="M127 110H159M143 94V126"/>
  </g>
  ${[0,1,2].map(i=>`
    <g transform="translate(206 45)">
      <circle class="cz-smoke" cy="-3" r="11" fill="#fcfbff" style="animation-delay:-${i * 1.2}s"/>
    </g>`).join('')}
  <g fill="none">
    <use href="#__scene__-line" stroke="#1a4562" stroke-width="17"/>
    <use href="#__scene__-line" stroke="#79bdd3" stroke-width="8"/>
    <use href="#__scene__-line" class="cz-transfer" stroke="#ff7d25" stroke-width="9" stroke-dasharray="230"/>
  </g>
  ${snow}
  <!-- Outdoor heat pump. Independent rotors let the fan speed up without restarting. -->
  <g stroke="#143451" stroke-width="5" stroke-linejoin="round">
    <path fill="#345978" d="M280 247H335V278H280ZM506 247H561V278H506Z"/>
    <rect x="267" y="77" width="320" height="187" rx="16" fill="#78a7c2"/>
    <rect x="252" y="77" width="318" height="187" rx="15" fill="url(#__scene__-unit)"/>
    <path stroke="#82adc3" stroke-width="3" d="M437 83V258"/>
    <circle cx="348" cy="170" r="79" fill="#9ebfd0"/>
    <circle cx="348" cy="170" r="70" fill="#103859"/>
  </g>
  <g transform="translate(348 170)">
    <g class="cz-idle"><g class="cz-boost" data-effect>${fan}</g></g>
    <g fill="none" stroke="#133451" stroke-width="2.5">
      ${[28,42,56,67].map(r=>`<circle r="${r}"/>`).join('')}
      ${[0,45,90,135].map(a=>`<path transform="rotate(${a})" d="M0-70V70"/>`).join('')}
    </g>
    <circle r="16" fill="url(#__scene__-dial)" stroke="#112c43" stroke-width="4"/>
    <circle r="6" fill="#175278"/>
  </g>
  <!-- Blue cooling display changes to a warm set point. -->
  <g transform="translate(503 151)">
    <circle r="58" fill="url(#__scene__-dial)" stroke="#728fa2" stroke-width="3"/>
    <circle r="49" fill="#007eb4" stroke="#173455" stroke-width="6"/>
    <g fill="#fff" text-anchor="middle" font-size="39" font-family="Arial,sans-serif" font-weight="700">
      <text x="-3" y="17">68°</text>
      <g stroke="white" stroke-width="2.7" transform="translate(0 -28)">
        <path d="M0-11V11M-10-6L10 6M-10 6L10-6"/>
      </g>
      <g class="cz-heat">
        <circle r="46" fill="#dd4d1c"/>
        <text x="-3" y="17">72°</text>
        <circle cy="-28" r="7" fill="#ffdb46"/>
        <circle cy="-28" r="10" fill="none" stroke="#ffdf60" stroke-width="3" stroke-dasharray="3 3.28"/>
      </g>
    </g>
    <g class="cz-needle"><path fill="#0a314f" d="M-4-56H4L0-48Z"/></g>
    <path d="M-10 29L-4 35L2 29M9 35L15 29L21 35" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
  </g>
  <path stroke="#487490" stroke-width="5" stroke-linecap="round" d="M458 223H548M458 233H548M458 243H548"/>
  <path stroke="#cdf1ff" stroke-width="3" d="M258 268H340M503 268H569"/>
  <g class="cz-breeze" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="5">
    <path d="M370 156H260Q205 156 221 128Q231 114 242 128"/>
    <path d="M361 171H203Q191 171 186 161"/>
    <path d="M340 186H229Q204 186 211 200Q220 216 233 203"/>
  </g>
</svg>`;
