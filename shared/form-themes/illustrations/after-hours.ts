const speaker = (x: number, lean: number) => `
  <ellipse cx="${x}" cy="259" rx="77" ry="9" fill="#2c1457" opacity=".56"/>
  <g transform="translate(${x} 172) rotate(${lean})">
    <g class="ah-cabinet">
      <rect x="-62" y="-89" width="124" height="178" rx="14" fill="#180e36"/>
      <rect x="-62" y="-95" width="124" height="178" rx="14" fill="url(#__scene__-case)"/>
      <rect x="-55" y="-88" width="110" height="164" rx="9" fill="#2e2059" stroke="#c598ff" stroke-width="2"/>
      <path stroke="#8b79bf" stroke-width="4" stroke-linecap="round" d="M-46-79h1m91 0h-1m-91 144h1m91 0h-1"/>
      <circle cy="-54" r="24" fill="#100d27"/>
      <circle cy="-54" r="17" fill="#573887" stroke="#f5baff" stroke-width="2"/>
      <circle cy="-54" r="10" fill="url(#__scene__-steel)"/>
      <circle cy="22" r="48" fill="#100d27"/>
      <circle cy="22" r="42" fill="#47317e" stroke="#62f4dc" stroke-width="3"/>
      <g transform="translate(0 22)">
        <g class="ah-cone">
          <circle r="38" fill="url(#__scene__-cone)"/>
          <circle r="20" fill="#100d27"/><circle r="15" fill="url(#__scene__-gold)"/>
          <path d="M-10-5Q-7-11 0-11" stroke="#fffaeb" stroke-width="3" fill="none" stroke-linecap="round"/>
        </g>
        <circle class="ah-wave" fill="none" stroke="#69ffe9" stroke-width="2" r="45"/>
      </g>
    </g>
  </g>`;

// Vary the peaks and phase while keeping the two meters on the same beat.
const meter = Array.from({ length: 10 }, (_, i) => `
  <g transform="translate(${i * 8} 0)">
    <rect class="ah-bar" width="5" y="-18" height="18" rx="2" fill="${i < 6 ? '#44ffe2' : i < 8 ? '#ffcc44' : '#ff668a'}"
      style="animation-delay:${-i * .13}s;--peak:${.48 + (i * 3 % 7) * .08}"/>
  </g>`).join('');

const notes = [[174,143,-111,-101], [546,156,92,-98], [188,184,-41,-155], [532,192,34,-159], [183,115,-165,-36], [534,120,158,-37]]
  .map(([x,y,dx,dy], i) => `
    <g transform="translate(${x} ${y})">
      <g class="ah-note" fill="${['#fff59f','#66ffeb','#ffb9f2'][i % 3]}"
        style="--dx:${dx}px;--dy:${dy}px;--tilt:${dx < 0 ? -23 : 18}deg;animation-delay:${.55 + i * .29}s">
        <path d="M0-17 23-22V3C23 12 7 15 7 6Q7 0 18-1V-13L5-10V8C5 17-11 20-11 11Q-11 5 0 4Z"/>
      </g>
    </g>`).join('');

const stars = [[36,74,1], [154,38,.8], [581,44,.85], [695,164,.9], [46,245,.56], [654,270,.7]].map(([x,y,s],i) => `
  <g transform="translate(${x} ${y}) scale(${s})"><path class="ah-glint" style="animation-delay:${-i * .51}s" fill="#fff7c0" d="M0-19Q2-2 15 0 2 2 0 19-2 2-15 0-2-2 0-19"/></g>`).join('');

export const afterHours = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-case" x2=".25" y2="1">
      <stop stop-color="#fac0ff"/><stop offset=".18" stop-color="#9763d5"/><stop offset="1" stop-color="#493182"/>
    </linearGradient>
    <linearGradient id="__scene__-deck" x2=".4" y2="1">
      <stop stop-color="#ffbb86"/><stop offset=".47" stop-color="#ff788a"/><stop offset="1" stop-color="#dc326b"/>
    </linearGradient>
    <linearGradient id="__scene__-steel" x2=".68" y2="1">
      <stop stop-color="#fff8f0"/><stop offset=".44" stop-color="#b0b0e6"/><stop offset=".56" stop-color="#f8ecff"/><stop offset="1" stop-color="#816cba"/>
    </linearGradient>
    <radialGradient id="__scene__-cone">
      <stop stop-color="#100c27"/><stop offset=".72" stop-color="#201842"/><stop offset=".94" stop-color="#614ba7"/><stop offset="1" stop-color="#2b2257"/>
    </radialGradient>
    <radialGradient id="__scene__-gold" cx=".33" cy=".22" r=".85">
      <stop stop-color="#fff5a1"/><stop offset=".56" stop-color="#ffb834"/><stop offset="1" stop-color="#f66038"/>
    </radialGradient>
  </defs>
  ${stars}
  ${speaker(120,-8)}${speaker(600,8)}
  <ellipse cx="360" cy="282" rx="199" ry="17" fill="#210c4b" opacity=".68"/>
  <rect x="188" y="36" width="344" height="247" rx="24" fill="#50143d"/>
  <rect x="188" y="30" width="344" height="245" rx="23" fill="#b8235c"/>
  <rect x="188" y="22" width="344" height="245" rx="23" fill="url(#__scene__-deck)" stroke="#ffcfaf" stroke-width="2"/>
  <path fill="none" stroke="#ffe8ce" stroke-width="3" stroke-linecap="round" d="M197 77V44Q198 31 211 31H275"/>
  <g transform="translate(316 144)">
    <circle cy="5" r="113" fill="#9c245a"/>
    <circle r="113" fill="url(#__scene__-steel)"/>
    <circle class="ah-rim" r="109" fill="#14112c" stroke="#514689" stroke-width="5" stroke-dasharray="3 5"/>
    <circle r="104" fill="#0c0b21"/>
    <path fill="#383166" d="M0 0-100-13A101 101 0 0 1-49-88ZM0 0 100 13A101 101 0 0 1 49 88Z"/>
    <path fill="#63548e" d="M0 0-90-46A101 101 0 0 1-84-56ZM0 0 90 46A101 101 0 0 1 84 56Z"/>
    <g fill="none" stroke="#8877ce" opacity=".5">
      ${Array.from({length: 16}, (_, i) => `<circle r="${42 + i * 3.8}" stroke-width="${i % 5 ? .7 : 1.9}"/>`).join('')}
    </g>
    <g class="ah-label">
      <circle r="36" fill="#ff8a48" stroke="#ffc893" stroke-width="2"/>
      <path fill="#ffe166" d="M0-35A35 35 0 0 1 0 35Q20 17 0 0T0-35"/>
      <path fill="#9d174d" d="M0-26 6-9 24-8 10 4 15 21 0 11-15 21-10 4-24-8-6-9Z"/>
      <circle r="6" fill="#291636"/><circle r="3" fill="white"/>
    </g>
  </g>
  <!-- The arm swings around the fixed pivot above the meters. -->
  <rect x="472" y="103" width="23" height="66" rx="10" fill="#962953"/>
  <circle cx="482" cy="66" r="30" fill="#7e295c"/>
  <circle cx="482" cy="64" r="26" fill="url(#__scene__-steel)"/>
  <g transform="translate(482 64)">
    <g class="ah-arm" data-effect>
      <path d="M0-17V72L-21 108" fill="none" stroke="#562048" stroke-width="14" stroke-linejoin="round"/>
      <path d="M0-17V72L-21 108" fill="none" stroke="#d5d2ff" stroke-width="9" stroke-linejoin="round"/>
      <path d="M-2 2V71L-20 102" fill="none" stroke="white" stroke-width="3"/>
      <rect x="-11" y="-24" width="22" height="24" rx="5" fill="#312655"/>
      <g transform="translate(-20 105) rotate(31)">
        <rect x="-10" y="-10" width="20" height="35" rx="4" fill="#231638"/>
        <rect x="-7" y="12" width="14" height="10" rx="2" fill="#6bf9df"/>
      </g>
    </g>
    <circle r="13" fill="#352153"/><circle r="8" fill="url(#__scene__-steel)"/>
  </g>
  <rect x="430" y="204" width="90" height="29" rx="6" fill="#30183f"/>
  <g transform="translate(437 228)">${meter}</g>
  <circle cx="441" cy="247" r="6" fill="#2e1940"/>
  <circle class="ah-led" cx="441" cy="247" r="4" fill="#69fff0"/>
  <path d="M458 247h51" stroke="#822451" stroke-width="6" stroke-linecap="round"/>
  <rect x="488" y="239" width="11" height="16" rx="3" fill="url(#__scene__-steel)"/>
  ${notes}
</svg>`;
