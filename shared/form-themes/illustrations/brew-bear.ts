const beans = [[107,285,-28],[146,279,36],[182,294,84],[528,284,35],[560,271,-19],[603,284,64],[671,266,8]];

const paw = `
  <ellipse rx="26" ry="29" fill="url(#__scene__-foam)" stroke="#a55624" stroke-width="3"/>
  <g fill="#b36336">
    <ellipse cy="7" rx="11" ry="8"/>
    <ellipse cx="-13" cy="-6" rx="4" ry="5"/>
    <ellipse cy="-12" rx="4" ry="5"/>
    <ellipse cx="13" cy="-6" rx="4" ry="5"/>
  </g>`;

export const brewBear = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <radialGradient id="__scene__-foam" cx=".44" cy=".3" r=".72">
      <stop stop-color="#fffae1"/><stop offset=".72" stop-color="#ffe0a2"/><stop offset="1" stop-color="#dd8c45"/>
    </radialGradient>
    <linearGradient id="__scene__-glaze">
      <stop stop-color="#124034"/><stop offset=".24" stop-color="#278473"/><stop offset=".49" stop-color="#196553"/><stop offset=".9" stop-color="#103930"/>
    </linearGradient>
    <radialGradient id="__scene__-light">
      <stop stop-color="#ffde83" stop-opacity=".76"/><stop offset="1" stop-color="#ffae31" stop-opacity="0"/>
    </radialGradient>
    <g id="__scene__-bean">
      <ellipse rx="17" ry="11" fill="#4b2015"/>
      <path fill="#894326" d="M-16 1Q-12-15 12-7Q7-3-1-3Q-12-3-16 1"/>
      <path stroke="#d48343" stroke-width="2" fill="none" d="M-13 5C-4-5 5 6 14-5"/>
    </g>
    <clipPath id="__scene__-rim">
      <path d="M196 0H499V148Q472 199 347 199Q220 199 196 148Z"/>
    </clipPath>
  </defs>
  <g class="brb-light" fill="url(#__scene__-light)">
    <circle cx="102" cy="61" r="69"/><circle cx="563" cy="48" r="69"/>
  </g>
  <ellipse cx="356" cy="266" rx="193" ry="34" fill="#7d321d" opacity=".6"/>
  <ellipse cx="348" cy="255" rx="188" ry="35" fill="#0c392f"/>
  <ellipse cx="348" cy="248" rx="192" ry="33" fill="#318774" stroke="#143f34" stroke-width="4"/>
  <ellipse cx="348" cy="248" rx="162" ry="24" fill="#154d42" stroke="#eebe77" stroke-width="3"/>
  <path d="M467 176C564 104 551 244 447 220" fill="none" stroke="#103c33" stroke-width="33"/>
  <path d="M467 170C557 110 543 236 447 216" fill="none" stroke="#298775" stroke-width="16"/>
  <path d="M493 157Q517 150 526 167" fill="none" stroke="#acd6a2" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="348" cy="148" rx="133" ry="39" fill="#f2c669" stroke="#12372f" stroke-width="5"/>
  <ellipse cx="348" cy="149" rx="125" ry="32" fill="#6c3018" stroke="#fff4cf" stroke-width="5"/>
  <ellipse cx="348" cy="156" rx="116" ry="25" fill="#b96328" stroke="#e29a52" stroke-width="5"/>
  ${[244,463].map((x,i)=>`
    <g transform="translate(${x} 127) scale(${i ? 1 : -1} 1)">
      <path class="brb-steam" style="animation-delay:${-i * 1.28}s" stroke="#ffe6bb" stroke-linecap="round" stroke-width="6"
        fill="none" d="M0 0C-22-37 31-32 6-70"/>
    </g>`).join('')}
  <g transform="translate(348 152)">
    <ellipse class="brb-ring" fill="none" stroke="#ffe5ae" stroke-width="5" rx="113" ry="23"/>
  </g>
  <g clip-path="url(#__scene__-rim)">
    <g transform="translate(348 105)">
      <g class="brb-bear" data-effect>
        <ellipse cy="87" rx="74" ry="66" fill="url(#__scene__-foam)"/>
        <g class="brb-head">
          ${[-1,1].map(side=>`
            <g transform="translate(${side * 59} -39)">
              <circle r="26" fill="url(#__scene__-foam)" stroke="#a55624" stroke-width="3"/>
              <circle r="15" fill="#bb6832"/>
            </g>`).join('')}
          <path fill="url(#__scene__-foam)" stroke="#a55624" stroke-width="3" d="M-83 6C-83-92 83-92 83 6C83 83-83 83-83 6Z"/>
          <ellipse cy="21" rx="30" ry="23" fill="#fff5d9"/>
          <path fill="#522417" d="M-12 10C-12 2 12 2 12 10Q0 28-12 10"/>
          <path fill="none" stroke="#522417" stroke-width="4" stroke-linecap="round" d="M0 16V23Q-8 34-16 24M0 23Q8 34 16 24"/>
          ${[-1,1].map(side=>`
            <g transform="scale(${side} 1)">
              <ellipse cx="53" cy="14" rx="13" ry="8" fill="#f79273"/>
              <g transform="translate(36 -3)">
                <g class="brb-eye">
                  <ellipse rx="8.6" ry="11.4" fill="#421e17"/>
                  <circle cx="-2" cy="-4" r="3" fill="#fffbe9"/>
                </g>
              </g>
              <path d="M28-23Q34-29 43-27" fill="none" stroke="#9c5027" stroke-linecap="round" stroke-width="4"/>
            </g>`).join('')}
          <path fill="none" stroke="#da9758" stroke-width="3.5" stroke-linecap="round" d="M-14-44Q0-58 16-42Q2-49-8-38"/>
        </g>
        <g transform="translate(-74 58) rotate(-18)">${paw}</g>
        <g transform="translate(73 76)">
          <path class="brb-arm" fill="url(#__scene__-foam)" stroke="#ab5e2e" stroke-width="3"
            d="M-15 11Q-17-10 5-55L42-51Q46 24-15 23Z"/>
          <g class="brb-wave">
            <g transform="translate(0 -18) rotate(16)">${paw}</g>
          </g>
        </g>
      </g>
    </g>
  </g>
  <!-- The outer lip stays in front of the dipping bear. -->
  <path fill="url(#__scene__-glaze)" stroke="#0d372d" stroke-width="4" d="M215 148C227 195 471 195 481 148C474 247 415 267 348 267S222 247 215 148Z"/>
  <path fill="none" stroke="#f7cc76" stroke-width="5" stroke-linecap="round" d="M218 153C241 197 455 197 478 153"/>
  <path stroke="#8ac8a0" stroke-linecap="round" stroke-width="6" fill="none" d="M236 184Q242 208 256 221M267 232L279 240"/>
  <g transform="translate(348 225)">
    ${Array.from({length:10},(_,i)=>`<ellipse transform="rotate(${i * 36})" cy="-15" rx="6" ry="12" fill="#fff4cf"/>`).join('')}
    <circle r="10" fill="#ffae27"/>
  </g>
  ${beans.map(([x,y,r])=>`<use href="#__scene__-bean" transform="translate(${x} ${y}) rotate(${r})"/>`).join('')}
  ${[-1,1,-1,1].map((side,i)=>`
    <g transform="translate(${348 + side * 112} 128) scale(${side} 1)">
      <path class="brb-heart" style="animation-delay:${1.12 + i * .36}s"
        fill="${i < 2 ? '#ff725c' : '#ffc656'}" stroke="#ffe4bc" stroke-width="2" d="M0 14C-33-5-10-24 0-10C10-24 33-5 0 14"/>
    </g>`).join('')}
</svg>`;
