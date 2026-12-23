const wheels = [227, 498].map(x => `
  <g transform="translate(${x} 212)">
    <circle r="43" fill="#101624" stroke="#060c18" stroke-width="4"/>
    <circle r="37" fill="none" stroke="#263145" stroke-width="3" stroke-dasharray="6 3"/>
    <circle r="28" fill="#334157" stroke="#e5f8fa" stroke-width="4"/>
    <g>
      ${Array.from({length:5},(_,i)=>`
        <g transform="rotate(${i*72})">
          <path fill="#a6bac9" d="M-5-4L-8-25H7L4-4Z"/>
          <path fill="#f7ffff" d="M-6-25H-2L0-7H-4Z"/>
        </g>`).join('')}
    </g>
    <circle r="10" fill="#ef4020" stroke="#c9dfe2" stroke-width="3"/>
    <circle r="4" fill="#232f40"/>
  </g>`).join('');

const pistons = [228,496].map(x=>`
  <g transform="translate(${x} 275)">
    <g class="pit-ram">
      <path fill="#9eafb9" d="M-17 0H17V-19H-17Z"/>
      <path fill="#edfbff" d="M-10 0H-2V-19H-10Z"/>
    </g>
    <rect x="-33" y="-6" width="66" height="15" rx="3" fill="#e9920d"/>
    <rect x="-41" y="5" width="82" height="8" rx="3" fill="#57708a"/>
  </g>`).join('');

export const pitStop = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-paint" x2="0" y2="1">
      <stop stop-color="#ff7752"/><stop offset=".47" stop-color="#fa3f17"/>
      <stop offset=".77" stop-color="#ed2618"/><stop offset="1" stop-color="#a41121"/>
    </linearGradient>
    <linearGradient id="__scene__-glass" x2=".28" y2="1">
      <stop stop-color="#579fbb"/><stop offset="1" stop-color="#122d4a"/>
    </linearGradient>
    <linearGradient id="__scene__-beam">
      <stop stop-color="#fffbbc"/><stop offset="1" stop-color="#ffd87a" stop-opacity="0"/>
    </linearGradient>
    <pattern id="__scene__-hazard" width="36" height="24" patternUnits="userSpaceOnUse" patternTransform="skewX(-29)">
      <path fill="#ffb41e" d="M0 0H36V24H0Z"/>
      <path fill="#152135" d="M0 0H17V24H0Z"/>
    </pattern>
  </defs>
  ${pistons}
  <g class="pit-lift" data-effect>
    <rect x="111" y="256" width="501" height="18" rx="4" fill="url(#__scene__-hazard)" stroke="#0d182a" stroke-width="4"/>
    <path stroke="#fff4bf" stroke-width="3" d="M117 256H606"/>
    <path fill="#091220" d="M149 177H573V214H149Z"/>
    <!-- Fastback profile, twin racing stripes and chrome trim. -->
    <path fill="url(#__scene__-paint)" stroke="#281926" stroke-width="5" stroke-linejoin="round"
      d="M138 205L130 148L187 140L259 99Q280 85 304 85H366Q392 85 410 101L455 137L562 148Q587 152 590 174L594 210H550C545 141 452 141 447 214H278C274 142 178 142 176 211Z"/>
    <path fill="#ac151f" d="M133 145L124 130H187L192 138Z"/>
    <path fill="#ffb088" d="M181 144L265 99Q279 89 306 89H362L289 98Z"/>
    <path fill="url(#__scene__-glass)" stroke="#361d26" stroke-width="4" d="M218 139L277 105Q289 98 308 98H367Q385 98 399 111L434 139Z"/>
    <path fill="#a1deed" opacity=".49" d="M302 101H326L280 137H254ZM364 100L315 137H327L376 101ZM387 105L346 137H368L400 115Z"/>
    <path fill="#181e2c" d="M304 96H318L310 141H294Z"/>
    <path fill="#ffecd3" d="M145 153H487Q463 157 450 168H263Q227 146 192 168H139ZM265 172H447L443 176H270Z"/>
    <path fill="#7f1c23" d="M286 196L437 198L432 206H287Z"/>
    <path fill="none" stroke="#99212a" stroke-width="2.5" d="M300 144L292 187L300 207H412L425 185V145"/>
    <rect x="313" y="148" width="30" height="6" rx="3" fill="#391e24"/>
    <path fill="#dd2922" stroke="#74252b" stroke-width="3" d="M400 145Q403 118 427 133L423 144Z"/>
    <path fill="#ff9777" d="M406 134L409 140H422L424 134Z"/>
    <path stroke="#ff956b" stroke-width="5" fill="none" d="M171 199Q178 157 227 157T284 203M439 204Q450 156 497 156T556 201"/>
    <path fill="#610f19" d="M128 160H156V181H131Z"/>
    <path fill="#ff7641" d="M132 164H150V176H132Z"/>
    <path fill="#29354a" d="M558 158H582L591 183H565Z"/>
    <path fill="#ffedb3" d="M563 162H580L587 178H568Z"/>
    <path fill="#c6e3ed" stroke="#2f3141" stroke-width="3" d="M124 190H171V206H129ZM560 193H599V209H557Z"/>
    <path stroke="#e5faff" stroke-width="5" d="M283 213H441"/>
    ${wheels}
    <g class="pit-light">
      <path fill="url(#__scene__-beam)" d="M583 163L720 121V220L584 178Z"/>
      <ellipse fill="#fffdeb" cx="579" cy="170" rx="13" ry="10"/>
    </g>
    <g transform="translate(498 212)">
      <g class="pit-tool">
        <path stroke="#0b1b30" stroke-width="5" stroke-linejoin="round" fill="#c6dfef" fill-rule="evenodd"
          d="M-11-17V-78Q-48-99-15-129L-12-103L5-99L18-111L12-135Q45-120 29-90L11-77V-17A21 21 0 1 1-11-17ZM-11 0L-6-10H6L11 0L6 10H-6Z"/>
        <path stroke="#69839e" stroke-width="7" stroke-linecap="round" d="M0-30V-72"/>
        <path stroke="white" stroke-width="3" d="M-6-23V-78"/>
      </g>
    </g>
    ${[[167,143],[355,88],[432,141],[571,164]].map(([x,y],i)=>`
      <g transform="translate(${x} ${y})">
        <path fill="#fff" class="pit-glint" style="animation-delay:-${i*.82}s" d="M0-20Q2-2 16 0Q2 2 0 20Q-2 2-16 0Q-2-2 0-20"/>
      </g>`).join('')}
  </g>
</svg>`;
