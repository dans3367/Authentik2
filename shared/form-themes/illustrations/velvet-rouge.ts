// Use the same curve for the lipstick's tip and the mark it leaves on the glass.
const heart = 'M0 0C-29-51-94-14-68 28C-54 51-20 63 0 85C20 63 54 51 68 28C94-14 29-51 0 0';

const lights = Array.from({ length: 15 }, (_, i) => {
  const angle = (i - 7) * Math.PI / 10;
  return `<g transform="translate(${360 + 131 * Math.sin(angle)} ${147 - 131 * Math.cos(angle)})">
    <circle class="vr-glow" r="23" fill="url(#__scene__-halo)" style="animation-delay:-${i * .32}s"/>
    <circle r="7.5" fill="#fff9d7" stroke="#ffce75" stroke-width="1.5"/>
  </g>`;
}).join('');

const brushes = [[-32,-27,.87],[-17,-14,1.04],[3,2,.73],[17,12,1.05],[31,32,.61]].map(([x,angle,s]) => `
  <g transform="translate(${550+x} 204) rotate(${angle})">
    <path fill="#32132d" stroke="#bf7557" stroke-width="2" d="M-7 5L-9-94H9L7 5Z"/>
    <g transform="scale(${s})">
      <path fill="url(#__scene__-bristle)" d="M-11-111C-16-132-46-161-19-176C-5-184 31-181 32-159C33-144 16-125 11-111Z"/>
      <path fill="none" stroke="#ffa786" opacity=".6" stroke-width="2" d="M-3-114Q-16-142-16-162M6-113Q9-135 20-153M1-111L4-157"/>
      <path fill="url(#__scene__-metal)" d="M-13-117H13L9-74H-9Z"/>
      <path stroke="#753335" stroke-width="2" d="M-12-111H12M-10-83H10M-9-79H9"/>
    </g>
  </g>`).join('');

export const velvetRouge = `<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-metal">
      <stop stop-color="#844022"/><stop offset=".15" stop-color="#eba45d"/><stop offset=".3" stop-color="#fff5bc"/>
      <stop offset=".48" stop-color="#f5bc6b"/><stop offset=".69" stop-color="#af542f"/><stop offset=".91" stop-color="#ffe5a0"/><stop offset="1" stop-color="#a54522"/>
    </linearGradient>
    <linearGradient id="__scene__-case">
      <stop stop-color="#160b22"/><stop offset=".22" stop-color="#672541"/><stop offset=".31" stop-color="#84314b"/>
      <stop offset=".45" stop-color="#36122c"/><stop offset=".88" stop-color="#170a21"/><stop offset="1" stop-color="#6c1c39"/>
    </linearGradient>
    <linearGradient id="__scene__-rouge">
      <stop stop-color="#ba0b3e"/><stop offset=".23" stop-color="#ff455d"/><stop offset=".6" stop-color="#ed1043"/><stop offset="1" stop-color="#9c0034"/>
    </linearGradient>
    <linearGradient id="__scene__-bristle" x2=".08" y2="1">
      <stop stop-color="#ffdab6"/><stop offset=".21" stop-color="#e4877a"/><stop offset=".62" stop-color="#7d3044"/><stop offset="1" stop-color="#2a1129"/>
    </linearGradient>
    <radialGradient id="__scene__-halo">
      <stop stop-color="#fffdd5"/><stop offset=".3" stop-color="#ffd676" stop-opacity=".72"/><stop offset="1" stop-color="#ffb573" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="__scene__-powder" cy=".2" r=".85">
      <stop stop-color="#ffaf96"/><stop offset=".64" stop-color="#fb6a68"/><stop offset="1" stop-color="#c23b52"/>
    </radialGradient>
    <clipPath id="__scene__-glass"><circle cx="194" cy="176" r="61"/></clipPath>
    <path id="__scene__-star" d="M0-16Q2-2 12 0Q2 2 0 16Q-2 2-12 0Q-2-2 0-16"/>
  </defs>
  ${lights}
  <g transform="translate(360 95)" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path class="vr-ink" d="${heart}" pathLength="1" stroke="#d40d41" stroke-width="13"/>
    <path class="vr-ink" d="${heart}" pathLength="1" stroke="#ff5974" stroke-width="3" transform="translate(0 -3)"/>
    <g class="vr-flourish" fill="#fffcee">
      ${Array.from({length: 12}, (_,i) => `<use href="#__scene__-star" transform="translate(${94*Math.cos(i*Math.PI/6)} ${24+78*Math.sin(i*Math.PI/6)}) scale(${i%2 ? .8 : .5})"/>`).join('')}
    </g>
  </g>
  <g fill="#7f183e" opacity=".32">
    <ellipse cx="192" cy="274" rx="122" ry="14"/><ellipse cx="547" cy="263" rx="105" ry="12"/>
    <ellipse cx="426" cy="282" rx="55" ry="10"/><ellipse class="vr-shadow" cx="343" cy="286" rx="68" ry="9"/>
  </g>
  ${brushes}
  <rect x="497" y="162" width="106" height="101" rx="12" fill="url(#__scene__-case)"/>
  <path fill="url(#__scene__-metal)" d="M496 158H604V170H496ZM497 248H603V257H497Z"/>
  <g stroke="#f8be77" fill="none" stroke-width="1.6">
    <path d="M507 178V241M515 178V241M585 178V241M593 178V241M550 176L576 209 550 241 524 209Z"/>
    <path d="M550 188L566 209 550 230 534 209Z"/>
  </g>
  <use href="#__scene__-star" x="550" y="209" fill="#ffda88"/>
  <!-- Lacquered compact, mirror and pressed powder. -->
  <circle cx="194" cy="176" r="74" fill="#36152e" stroke="url(#__scene__-metal)" stroke-width="7"/>
  <circle cx="194" cy="176" r="64" fill="#efb0ac" stroke="#ffc575" stroke-width="4"/>
  <g clip-path="url(#__scene__-glass)">
    <path fill="#ffe4ce" d="M130 111H273L134 245Z"/>
    <path class="vr-shine" fill="#fff9d7" opacity=".8" d="M213 110H246L129 238H96ZM266 110H278L161 238H149Z"/>
  </g>
  <rect x="161" y="212" width="67" height="17" rx="3" fill="url(#__scene__-metal)"/>
  <path fill="url(#__scene__-case)" d="M93 244H292V261C292 294 93 294 93 261Z"/>
  <ellipse cx="192" cy="248" rx="99" ry="32" fill="#401125" stroke="url(#__scene__-metal)" stroke-width="6"/>
  <ellipse cx="192" cy="247" rx="83" ry="25" fill="url(#__scene__-powder)" stroke="#ffca87" stroke-width="3"/>
  <path stroke="#b9344c" stroke-width="2" opacity=".53" fill="none" d="M148 234L226 268M180 226L257 260M128 244L189 271M239 233L164 266M202 224L129 255M262 245L207 270"/>
  <rect x="176" y="276" width="32" height="10" rx="3" fill="url(#__scene__-metal)"/>
  <rect x="409" y="175" width="69" height="109" rx="7" fill="url(#__scene__-case)"/>
  <rect x="409" y="267" width="69" height="10" fill="url(#__scene__-metal)"/>
  <path fill="none" stroke="#efb36c" stroke-width="2" d="M418 256V187H469V256"/>
  <use href="#__scene__-star" x="444" y="222" fill="#ffce84"/>
  <!-- The tip is the local origin while the case swings out of its way. -->
  <g transform="translate(360 95)">
    <g class="vr-draw" style="offset-path:path('${heart}')">
      <g class="vr-tube" data-effect>
        <path fill="url(#__scene__-rouge)" d="M-2 0Q11 1 35 25Q43 33 43 49V93H-5V6Q-5 1-2 0"/>
        <ellipse cx="18" cy="17" rx="26" ry="8.5" transform="rotate(37 18 17)" fill="#ff6a79"/>
        <path stroke="#ff9e9f" stroke-width="3" stroke-linecap="round" d="M3 4Q14 5 27 18" fill="none"/>
        <path fill="url(#__scene__-metal)" stroke="#9d5534" stroke-width="1.5" d="M-9 75H47V121H-9Z"/>
        <path stroke="#fff5cf" stroke-width="2.5" d="M-8 77H46M-9 106H46"/>
        <rect x="-16" y="111" width="70" height="120" rx="6" fill="url(#__scene__-case)" stroke="#47132e" stroke-width="2"/>
        <path fill="url(#__scene__-metal)" d="M-16 116H54V130H-16ZM-16 218H54V226H-16Z"/>
        <g fill="none" stroke="#ffc779" stroke-width="2">
          <path d="M19 142L41 173 19 204-3 173Z"/>
          <circle cx="19" cy="173" r="14"/>
        </g>
        <use href="#__scene__-star" x="19" y="173" fill="#ffe899"/>
      </g>
    </g>
  </g>
  <g fill="#fffce1">
    ${[[86,79,1],[152,162,.7],[269,57,.54],[304,184,.88],[446,159,.62],[516,117,1],[622,161,.58],[626,244,1],[89,228,.54],[385,262,.62]].map(([x,y,s],i) => `
      <g transform="translate(${x} ${y}) scale(${s})">
        <use class="vr-spark" href="#__scene__-star" style="animation-delay:-${i*.81}s"/>
      </g>`).join('')}
  </g>
</svg>`;
