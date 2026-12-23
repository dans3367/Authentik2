// The flower beds and lawn repeat every 720 units, one pass of the mower.
const repeat = (id: string) => `
  <g class="fst-scroll">
    <use href="#__scene__-${id}"/><use href="#__scene__-${id}" x="720"/>
  </g>`;

const wheel = (x: number, radius: number, name: string) => `
  <g transform="translate(${x} ${271-radius}) scale(${radius / 60})">
    <circle r="56" fill="#172934" stroke="#172934" stroke-width="8" stroke-dasharray="12 6"/>
    <circle r="47" fill="#263843" stroke="#0c212d" stroke-width="3"/>
    <circle r="36" fill="#ffe6ac" stroke="#0f2731" stroke-width="5"/>
    <circle r="26" fill="#bbab8a"/>
    <g class="fst-${name}">
      ${Array.from({length:6},(_,i)=>`
        <g transform="rotate(${60*i})">
          <path fill="#495860" d="M-5-14L-10-28H10L5-14Z"/>
          <path fill="#47565d" d="M-5-52L-2-60H7L4-52Z"/>
        </g>`).join('')}
    </g>
    <circle r="12" fill="#ff8b14" stroke="#142b30" stroke-width="4"/>
    <circle r="4" fill="#fffada"/>
  </g>`;

const grass = Array.from({length:24},(_,i)=>`
  <path transform="translate(${i*30} 274) scale(1 ${.7+(i*23%54)/100})" fill="${['#369838','#287a34','#5fa930'][i%3]}"
    d="M0 0L-6-36L8-15L16-53L18-18L32-35L28 0Z"/>`).join('');

export const freshStripes = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <g id="__scene__-garden">
      <path fill="#95cb42" d="M0 174H720V312H0Z"/>
      ${Array.from({length:6},(_,i)=>`
        <path fill="#b8db52" transform="translate(${120*i} 0)" d="M0 174H60L-20 312H-80Z"/>`).join('')}
      <path fill="#1f7440" d="M0 159H720V185H0Z"/>
      ${Array.from({length:12},(_,i)=>`
        <g transform="translate(${30+i*60} 165)">
          <ellipse rx="36" ry="${26+i*17%22}" fill="${i%2 ? '#358649' : '#216f47'}"/>
          <path fill="#87b43e" d="M-28-3Q-19-28 7-17Q29-24 35 8Q8-5-28-3"/>
          <use href="#__scene__-flower" transform="translate(-13 ${-8-i*7%26})" color="${['#ff7c2f','#fffdd8','#fc547b'][i%3]}"/>
          <use href="#__scene__-flower" transform="translate(12 -6) scale(.75)" color="#ffda42"/>
        </g>`).join('')}
    </g>
    <g id="__scene__-flower">
      <path fill="currentColor" d="M0-6C4-21 19-11 9-2C26 5 10 18 3 8C4 24-15 16-8 5C-26 4-17-13-7-7Q-7-18 0-6"/>
      <circle r="5" fill="#ffb61e"/>
    </g>
    <g id="__scene__-grass">${grass}</g>
    <clipPath id="__scene__-uncut"><rect x="392" y="200" width="328" height="95"/></clipPath>
    <linearGradient id="__scene__-paint" x2="0" y2="1">
      <stop stop-color="#ffca28"/><stop offset=".55" stop-color="#ff8a0f"/><stop offset="1" stop-color="#da480d"/>
    </linearGradient>
  </defs>

  ${repeat('garden')}
  <ellipse cx="355" cy="273" rx="208" ry="16" fill="#327033" opacity=".55"/>
  <g class="fst-engine" data-effect>
    <g stroke="#142d32" stroke-width="6" stroke-linejoin="round">
      <path fill="#28373d" d="M179 177L207 149H310L341 210H480V235H215Z"/>
      <path fill="#ff7616" d="M267 233H427Q450 237 448 259H266Z"/>
      <path fill="#1d3936" d="M230 129H282V167H230Z"/>
      <path fill="#21343c" d="M187 63Q204 53 214 77L230 111Q243 117 281 112Q312 109 303 136Q274 155 209 139Q191 133 178 86Q176 69 187 63Z"/>
      <path fill="none" stroke="#50616a" stroke-linecap="round" d="M194 75Q194 96 211 118Q232 134 278 125"/>
      <path fill="none" stroke-width="13" d="M398 174L354 106"/>
      <path fill="none" stroke-width="14" stroke-linecap="round" d="M326 124L383 88"/>
      <path fill="url(#__scene__-paint)" d="M376 129Q421 108 501 117L527 142L514 211H416L398 225H338L354 206H374Z"/>
      <path fill="#283b41" d="M503 139L526 142L516 194H495Z"/>
      <path fill="#fffadc" stroke-width="4" d="M480 129L516 132L524 144L490 146Z"/>
      <path fill="none" stroke-linecap="round" d="M452 157L446 179M466 157L460 179M480 157L474 179"/>
      <path fill="#ffdc51" d="M362 213H421V225H349Z"/>
      <path fill="url(#__scene__-paint)" d="M156 187Q180 125 265 144Q310 154 324 185L292 192Q242 131 178 202Z"/>
      <path fill="#102f2f" d="M376 140L434 136L416 191H373Z"/>
      <path fill="#407453" d="M399 211H498Q532 199 544 228H407Z"/>
    </g>
    <path fill="#faffc6" d="M395 181Q377 158 423 146Q420 177 400 180L411 158Z"/>
    <path fill="none" stroke="#fff7af" stroke-linecap="round" stroke-width="5" d="M399 129Q442 119 474 124M183 166Q202 148 241 150"/>
  </g>
  ${wheel(234,62,'rear')}${wheel(483,43,'front')}

  <!-- A bluebird resting on the steering wheel -->
  <g transform="translate(350 104)">
    <g class="fst-bird">
      <path fill="none" stroke="#653c24" stroke-width="4" d="M-7-24V5M7-24V-3"/>
      <path fill="#105399" d="M-17-40L-62-55L-40-35L-55-33L-21-22Z"/>
      <path fill="#147cce" stroke="#10395b" stroke-width="3" d="M-30-36Q-13-39-11-52C7-86 47-61 34-36Q26-6 1-9Q-27-11-30-36Z"/>
      <path fill="#fff5cf" d="M5-38Q18-29 32-37Q19-6-2-11Z"/>
      <path fill="#ffa026" d="M34-53L53-45L33-41Z"/>
      <g transform="translate(0 -34)">
        <path class="fst-wing" fill="#064f9c" stroke="#2fafff" stroke-width="3" d="M4 3Q-1-13-42-7Q-19 21 4 3Z"/>
      </g>
      <circle cx="20" cy="-52" r="5" fill="#102844"/>
      <circle cx="21" cy="-54" r="1.7" fill="white"/>
    </g>
  </g>
  <g clip-path="url(#__scene__-uncut)">${repeat('grass')}</g>
  ${Array.from({length:16},(_,i)=>`
    <g transform="translate(286 250)">
      <path class="fst-clipping" fill="${i%2 ? '#217535' : '#a9d942'}" style="animation-delay:${.36 + i*.15}s;--travel:${-138 - i*23%106}px;--height:${-34-i*53%79}px"
        d="M0 0Q-6-9-21-9Q-17 4 0 0"/>
    </g>`).join('')}
</svg>`;
