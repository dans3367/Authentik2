const rainbow = ['#ff5454', '#ff9f31', '#ffe658', '#81e363', '#4bdcf9', '#9775ff'].map((color, i) => {
  const r = 214 - i * 9;
  return `<path d="M${360-r} 206a${r} ${r-22} 0 0 1 ${r*2} 0" stroke="${color}" stroke-width="10" pathLength="1"/>`;
}).join('');

const rain = Array.from({ length: 38 }, (_, i) => `
  <path class="pj-rain" style="animation-delay:-${i * .37}s" d="M${(i * 127 + 43) % 750} 0l-4 11"/>`).join('');

const rings = [[198,237,1],[253,261,.68],[478,276,.85],[514,226,.62],[309,294,.8],[418,229,.63]].map(([x,y,s], i) => `
  <g transform="translate(${x} ${y}) scale(${s})">
    <ellipse class="pj-ring" rx="27" ry="5" style="animation-delay:-${i * .65}s"/>
  </g>`).join('');

// Each boot sends an arc of droplets outwards on landing.
const splash = [1, -1].map(side => `
  <g transform="translate(${side === 1 ? 407 : 304} 264) scale(${side} 1)">
    <path class="pj-spray" fill="#66ebff" stroke="#edffff" stroke-width="3" stroke-linejoin="round"
      d="M-15 1Q13-5 21-55C22-73 38-64 36-50L33-28Q58-61 80-58C98-56 94-40 80-39Q60-36 55-21C105-37 120-15 99-14Q74-13 59-1Z"/>
    ${[[53,-85,8],[96,-68,11],[119,-30,6],[77,-106,4],[27,-111,5],[131,-52,5]].map(([x,y,r]) => `
      <g class="pj-drop" style="--dx:${x}px;--dy:${y}px">
        <circle r="${r}" fill="#59d5ff" stroke="#f0ffff" stroke-width="2"/>
        <circle cx="${-r*.26}" cy="${-r*.32}" r="${r*.23}" fill="#fff"/>
      </g>`).join('')}
  </g>`).join('');

export const puddleJump = `<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-red" x2=".24" y2="1">
      <stop stop-color="#ff8961"/><stop offset=".52" stop-color="#ff4535"/><stop offset="1" stop-color="#cc1d32"/>
    </linearGradient>
    <radialGradient id="__scene__-down" cx=".67" cy=".26" r=".8">
      <stop stop-color="#fff685"/><stop offset=".56" stop-color="#ffdb35"/><stop offset="1" stop-color="#ff9b16"/>
    </radialGradient>
    <g id="__scene__-boot" stroke-linejoin="round">
      <path fill="url(#__scene__-red)" stroke="#a32a32" stroke-width="3" d="M-18-39H16V-24Q40-26 40-7Q38-1 30-1H-18Z"/>
      <path fill="#fdb531" stroke="#8f322e" stroke-width="2.5" d="M-20-8H41V-3Q41 2 32 2H-20Z"/>
      <rect x="-22" y="-42" width="42" height="10" rx="4" fill="#ff6741" stroke="#b62230" stroke-width="2"/>
      <path stroke="#ffdfb3" stroke-width="4" fill="none" stroke-linecap="round" d="M-10-26V-16M23-18q6 0 8 4"/>
    </g>
  </defs>
  <g class="pj-rainbow" fill="none">${rainbow}</g>
  <g stroke="#f6ffff" stroke-width="2.8" stroke-linecap="round">${rain}</g>
  <g stroke="#efffff" stroke-width="2.5" fill="none">${rings}</g>
  <!-- A little audience on the lily pad. -->
  <g transform="translate(145 250)">
    <g class="pj-frog">
      <g fill="#73c834" stroke="#268654" stroke-width="2.5">
        <ellipse cx="-19" cy="-5" rx="11" ry="8"/><ellipse cx="20" cy="-6" rx="11" ry="8"/>
        <ellipse cy="-11" rx="18" ry="14"/>
        <circle cx="-14" cy="-31" r="10"/><circle cx="14" cy="-31" r="10"/>
        <ellipse cy="-21" rx="26" ry="13"/>
      </g>
      <path fill="#f5f79c" d="M-13-10Q0-4 13-10L10 0H-10Z"/>
      <g fill="#fffde1"><circle cx="-13" cy="-31" r="7"/><circle cx="14" cy="-31" r="7"/></g>
      <g fill="#113548"><circle cx="-10" cy="-32" r="4"/><circle cx="17" cy="-32" r="4"/></g>
      <path fill="none" stroke="#193f37" stroke-width="2.5" stroke-linecap="round" d="M-7-21Q1-13 10-21"/>
      <path stroke="#ff9072" stroke-linecap="round" stroke-width="4" d="M-18-21h3m31 0h3"/>
    </g>
  </g>
  <ellipse class="pj-shadow" cx="355" cy="265" rx="100" ry="12" fill="#197fb1" opacity=".49"/>
  <ellipse class="pj-wave" cx="355" cy="264" rx="112" ry="15" fill="none" stroke="white" stroke-width="3"/>
  <g class="pj-hop" data-effect>
    <g class="pj-left"><use href="#__scene__-boot" x="319" y="261"/></g>
    <g class="pj-right"><use href="#__scene__-boot" x="383" y="265"/></g>
    <g class="pj-bob">
      <path fill="url(#__scene__-down)" stroke="#d17c1b" stroke-width="3" stroke-linejoin="round"
        d="M338 155Q316 151 295 171Q268 186 247 166Q244 187 261 197L248 195Q263 213 279 213Q306 244 366 238Q428 232 418 176Z"/>
      <path fill="#fff7b1" d="M302 222Q343 233 379 194L415 177Q427 226 375 235Q327 242 302 222Z"/>
      <g class="pj-head">
        <path fill="url(#__scene__-down)" stroke="#d17c1b" stroke-width="3" stroke-linejoin="round"
          d="M318 137Q316 107 345 90L332 77Q351 72 365 84L356 67Q381 65 392 83Q435 88 440 128Q449 177 395 188Q330 200 318 137Z"/>
        <path fill="#fff795" d="M389 87Q421 87 434 119Q415 96 389 95Z"/>
        <path fill="#ff9532" stroke="#bc4925" stroke-width="3" stroke-linejoin="round" d="M413 145Q424 129 443 138Q455 144 470 137Q467 152 450 156Q428 175 413 145Z"/>
        <path fill="#ffb82e" d="M417 144Q428 134 444 141Q456 145 465 141Q450 157 417 144"/>
        <path stroke="#923b20" stroke-width="2.5" stroke-linecap="round" fill="none" d="M415 145Q437 159 458 151M434 141l3 1"/>
        <ellipse fill="#ff9458" cx="358" cy="151" rx="16" ry="9"/>
        <path stroke="#ffe699" stroke-linecap="round" stroke-width="3" d="M352 149l-2 4m10-4-2 4m10-4-2 4"/>
        <path stroke="#a85e1b" stroke-width="3" fill="none" stroke-linecap="round" d="M366 111q7-5 14-1"/>
        <g class="pj-blink">
          <ellipse cx="378" cy="130" rx="10" ry="13" fill="#28233b"/>
          <circle cx="381" cy="125" r="4" fill="#fff"/><circle cx="374" cy="136" r="2" fill="#fff"/>
        </g>
      </g>
      <!-- Tied neckerchief and the wing wrapped around the umbrella handle. -->
      <path fill="#08737b" stroke="#135666" stroke-width="2.5" stroke-linejoin="round" d="M338 161Q312 166 289 145L295 161 277 166Q299 180 338 173ZM328 160Q349 190 413 181L409 194Q354 205 318 168Z"/>
      <path stroke="#75f2d4" stroke-width="3" d="M344 181Q370 193 405 187" fill="none"/>
      <path fill="#ffca27" stroke="#d7831a" stroke-width="3" d="M336 190Q308 161 280 185Q256 203 291 214Q324 223 341 205"/>
      <g class="pj-parasol">
        <path stroke="#183b52" stroke-width="8" fill="none" stroke-linecap="round" d="M301 202Q303 223 288 222T274 208M301 202L323 25"/>
        <path stroke="#a6f3ef" stroke-width="2.5" d="M300 184L314 76"/>
        <g transform="rotate(-8 331 86)">
          <path fill="#a92442" d="M191 96Q321 31 467 96Q408 78 331 93Q274 76 191 96"/>
          <path fill="url(#__scene__-red)" stroke="#b92d35" stroke-width="3.5" stroke-linejoin="round"
            d="M187 99C200 54 259 26 331 26S455 53 473 99Q434 81 400 99Q366 81 331 99Q299 80 263 99Q227 81 187 99Z"/>
          <path fill="#fff4d5" d="M203 74Q241 22 331 27Q271 29 248 93Q233 89 219 91Q226 70 250 50Q224 59 203 74ZM331 27Q389 28 415 91L400 97Q386 90 366 90Q370 43 331 27Z"/>
          <path stroke="#b92d35" stroke-width="2.5" fill="none" d="M263 98Q271 41 331 26Q395 43 400 98M331 26V98"/>
          <path fill="#ffe9b5" d="M270 49Q285 33 318 30Q288 38 270 49Z"/>
          <path stroke="#163b53" stroke-width="9" stroke-linecap="round" d="M331 25V18"/>
          <circle fill="#ffc13d" stroke="#d16720" stroke-width="2" cx="331" cy="24" r="7"/>
          <g fill="#fff2bd">
            <circle cx="298" cy="63" r="7"/><circle cx="318" cy="46" r="4"/>
            <circle cx="349" cy="75" r="5"/><circle cx="434" cy="73" r="6"/>
          </g>
        </g>
      </g>
      <path fill="#ffe243" stroke="#d7831a" stroke-width="3" stroke-linecap="round" d="M329 187Q303 167 289 190Q280 203 300 208Q322 217 338 201"/>
      <path stroke="#e49121" stroke-linecap="round" stroke-width="3" fill="none" d="M291 190q5 7 13 7m-14 4 9 3"/>
    </g>
  </g>
  ${splash}
</svg>`;
