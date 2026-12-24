// Three playing arms and one raised arm. The right-hand set is the same drawing, mirrored.
const arms = [
  ['M340.2 184.6C337.9 182.7 332.3 177.8 326.5 173.2C320.6 168.5 312.8 161.6 305 156.9C297.2 152.3 288.8 148.6 279.8 145.3C270.7 142 260.5 138.7 250.8 137C241.1 135.3 230.9 134.3 221.5 135C212 135.7 202.9 137.8 194.2 141.2C185.6 144.6 176.3 148.6 169.5 155.2C162.8 161.8 157.2 170.5 153.6 180.8C150 191 149.1 206.3 147.8 216.7C146.5 227.1 145.9 238.9 145.5 243.3A5.5 5.5 0 0 0 156.5 244.7C157.1 240.3 158.4 228.1 160.1 218.1C161.8 208.2 163.5 193.6 166.7 185C169.9 176.5 173.8 171.6 179.3 166.9C184.8 162.2 192.4 159.2 199.6 156.9C206.8 154.6 214.7 153.1 222.5 153C230.4 152.8 238.4 154 246.7 156C255 157.9 264.6 161.4 272.3 164.7C280 167.9 286.4 171.1 292.8 175.5C299.2 179.8 305.6 186.2 310.8 190.8C315.9 195.5 321.6 201.3 323.8 203.4Z', '<circle cx="274.2" cy="159.8" r="3.4"/><circle cx="247.7" cy="151.3" r="3.2"/><circle cx="222.3" cy="148.5" r="3"/><circle cx="198.3" cy="153" r="2.7"/><circle cx="176.9" cy="164" r="2.5"/><circle cx="163.4" cy="184" r="2.3"/><circle cx="159.6" cy="200.3" r="2.2"/><circle cx="155.3" cy="233.5" r="1.9"/>'],
  ['M342.3 190.4C340.5 189.3 336.1 186.5 331.5 183.8C326.9 181.1 320.6 177 314.7 174.4C308.9 171.7 302.7 169.7 296.1 167.8C289.6 166 282.2 164 275.2 163.3C268.3 162.6 260.7 162.3 254.4 163.6C248.1 165 242.4 168 237.4 171.5C232.5 175 228.1 179.3 224.6 184.7C221 190 218.2 196.2 216.2 203.4C214.3 210.6 213.7 220.7 212.9 227.7C212.1 234.6 211.8 242.4 211.5 245.3A5.5 5.5 0 0 0 222.5 246.7C222.9 243.7 223.9 235.7 225 229.1C226.1 222.4 227.3 212.8 229.2 206.9C231.1 200.9 233.4 197.1 236.2 193.4C239.1 189.7 242.7 186.8 246.2 184.6C249.8 182.4 253.2 180.9 257.6 180.4C261.9 179.8 266.9 180.3 272.4 181.3C277.9 182.3 285 184.5 290.5 186.4C296 188.3 300.7 190.2 305.5 192.8C310.3 195.3 315.3 199.1 319.4 201.9C323.4 204.7 328 208.3 329.7 209.6Z', '<circle cx="291.9" cy="181.8" r="3.2"/><circle cx="273.1" cy="176.8" r="3"/><circle cx="256.8" cy="176.2" r="2.8"/><circle cx="244" cy="181.3" r="2.6"/><circle cx="233.3" cy="191.2" r="2.4"/><circle cx="225.9" cy="206" r="2.2"/><circle cx="223.6" cy="217" r="2.1"/><circle cx="220.8" cy="239.1" r="1.9"/>'],
  ['M348.2 196.9C347.2 196.5 344.9 195.6 342.4 194.6C339.8 193.7 336.1 192 332.7 191.2C329.4 190.4 325.8 190.1 322.3 190C318.8 189.8 315.2 189.9 311.5 190.5C307.9 191.2 303.8 192.3 300.6 194.1C297.3 195.8 294.4 198.4 291.9 201C289.4 203.7 287.3 206.7 285.4 210.1C283.6 213.5 282.1 217.4 281 221.6C279.8 225.8 279.2 231.4 278.7 235.3C278.1 239.2 277.8 243.5 277.6 245.1A5.5 5.5 0 0 0 288.4 246.9C288.8 245.3 289.6 240.9 290.4 237.2C291.2 233.6 292.2 228.4 293.3 225.1C294.4 221.8 295.7 219.5 297.2 217.2C298.7 214.9 300.5 212.9 302.2 211.3C303.9 209.8 305.6 208.7 307.4 207.9C309.3 207.2 311.1 207 313.4 206.8C315.7 206.7 318.8 206.9 321.2 207.2C323.5 207.5 325.4 207.9 327.5 208.7C329.7 209.4 332.2 210.8 334.2 211.9C336.3 213 338.9 214.6 339.8 215.1Z', '<circle cx="305.7" cy="204.5" r="2.6"/><circle cx="299.7" cy="208.8" r="2.4"/><circle cx="294.2" cy="215.4" r="2.3"/><circle cx="290.2" cy="224.2" r="2.1"/><circle cx="288.7" cy="230.4" r="2"/><circle cx="286.5" cy="242.5" r="1.9"/>'],
];
const raised = ['M336.5 162.5C334.3 161.1 328.7 157.4 323.3 154C317.9 150.6 310.6 145.6 304.2 142.1C297.8 138.7 291.3 135.6 285 133.2C278.6 130.7 272.2 129.3 266.2 127.4C260.2 125.6 254.7 123.9 249 122C243.3 120.2 237.1 118.3 231.9 116.4C226.7 114.5 221.5 113 217.9 110.7C214.2 108.4 212 106.3 209.8 102.4C207.6 98.5 206 92 204.6 87.4C203.2 82.7 201.9 76.8 201.4 74.7A5.5 5.5 0 0 0 190.6 77.3C191 79.4 191.6 84.8 192.7 90C193.9 95.2 194.9 102.8 197.7 108.3C200.6 113.8 205.1 119.1 209.8 122.9C214.6 126.7 220.8 128.7 226.3 131.2C231.9 133.7 237.3 135.7 243 138C248.7 140.2 254.8 142.5 260.6 144.7C266.3 146.9 272.3 148.7 277.8 151.2C283.3 153.7 288.1 156.3 293.6 159.8C299.1 163.3 305.9 168.3 310.9 172C315.8 175.6 321.4 179.9 323.5 181.5Z', '<circle cx="279.6" cy="146.7" r="3.2"/><circle cx="262" cy="140.4" r="3"/><circle cx="244.5" cy="134" r="2.8"/><circle cx="227.7" cy="127.5" r="2.6"/><circle cx="211.8" cy="119.8" r="2.4"/><circle cx="200.7" cy="106.8" r="2.2"/><circle cx="197.7" cy="98.1" r="2.1"/><circle cx="194.4" cy="81.8" r="1.9"/>'];

const playing = (side: 'left' | 'right') => arms.map(([d, suckers], i) => `
    <g class="oc-arm"><g class="oc-tap" style="--beat:${side === 'left' ? i * 2 : 5 - i * 2}">
      <path fill="#7440de" d="${d}"/><g fill="#d9c2ff">${suckers}</g>
    </g></g>`).join('');

const maraca = (color: string, band: string) => `
  <g class="oc-raise"><path fill="#6433c8" d="${raised[0]}"/><g fill="#c9adfb">${raised[1]}</g>
    <g transform="translate(196 78) rotate(-14)"><g class="oc-shake">
      <path stroke="#7c3413" stroke-width="7" stroke-linecap="round" d="M0 8V-16"/>
      <ellipse cy="-34" rx="17" ry="21" fill="${color}"/><path fill="${band}" d="M-17-37Q0-30 17-37L16-27Q0-20-16-27Z"/>
      <path fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".75" d="M-9-42Q-7-48-2-50"/>
    </g></g>
  </g>`;

const colors = ['#ff4f46', '#ff9d1c', '#ffd02e', '#1fc08f', '#22a9e8', '#a15cf5', '#f5509b'];
const white = Array.from({ length: 22 }, (_, i) => `<path d="M${118.7 + i * 22} 220H${139.3 + i * 22}V259Q${139.3 + i * 22} 263 ${135.3 + i * 22} 263H${122.7 + i * 22}Q${118.7 + i * 22} 263 ${118.7 + i * 22} 259Z"/>`);
const black = Array.from({ length: 21 }, (_, i) => i).filter(i => ![2, 6].includes(i % 7)).map(i =>
  `<path fill="#241238" d="M${133.5 + i * 22} 218H${146.5 + i * 22}V243Q${146.5 + i * 22} 246 ${143.5 + i * 22} 246H${136.5 + i * 22}Q${133.5 + i * 22} 246 ${133.5 + i * 22} 243Z"/><path fill="#6a5386" d="M${136 + i * 22} 220H${139 + i * 22}V239H${136 + i * 22}Z"/>`).join('');
const pressed = [1, 14, 4, 17, 7, 20].map((key, beat) => `<g class="oc-press" fill="${colors[beat]}" style="--beat:${beat}">${white[key]}</g>`).join('');
const sweep = white.map((key, i) => `<g class="oc-sweep" fill="${colors[i % 7]}" style="--i:${Math.abs(i - 10.5)}">${key}</g>`).join('');

const single = 'M-1 9V-17Q9-15 11-5 7-9 4-9V11A7 5.5-20 1 1-1 9Z';
const pair = 'M-8 9V-14L13-19V7A7 5.5-20 1 1 8 3V-9L-3-6V12A7 5.5-20 1 1-8 9Z';
const melody = [[151, -34], [437, 28], [217, -20], [503, 40], [283, -46], [569, 30], [195, 22], [525, -30]].map(([x, drift], i) =>
  `<g transform="translate(${x} 212)"><path class="oc-note" fill="${['#e5322d', '#6433c8', '#0b8f83', '#fff'][i % 4]}" style="--i:${i};--x:${drift}px" d="${i % 2 ? pair : single}"/></g>`).join('');
const finale = [[-196, -72], [-212, -118], [-112, -76], [-84, -122], [86, -122], [114, -78], [214, -120], [198, -70], [-232, -20], [232, -22]].map(([x, y], i) =>
  `<path class="oc-burst" fill="${['#e5322d', '#fff', '#0b8f83', '#6433c8'][i % 4]}" style="--x:${x}px;--y:${y}px" d="${i % 2 ? single : pair}"/>`).join('');
const bulbs = Array.from({ length: 13 }, (_, i) => {
  const a = Math.PI * (i + 3) / 18;
  return `<circle class="oc-bulb" cx="${Math.round(360 - 301 * Math.cos(a))}" cy="${Math.round(300 - 280 * Math.sin(a))}" r="5" style="--i:${i % 3}"/>`;
}).join('');

/** The bandshell is the gallery banner. The octopus and piano share its viewBox. */
export const octave = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <radialGradient id="__scene__-skin" cx=".36" cy=".2" r=".85"><stop stop-color="#a97bff"/><stop offset=".5" stop-color="#844fee"/><stop offset="1" stop-color="#7440de"/></radialGradient>
    <linearGradient id="__scene__-case" x2="0" y2="1"><stop stop-color="#57327c"/><stop offset=".3" stop-color="#3a1f58"/><stop offset="1" stop-color="#241238"/></linearGradient>
    <linearGradient id="__scene__-ivory" x2="0" y2="1"><stop stop-color="#e9dccb"/><stop offset=".3" stop-color="#fffaf0"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <radialGradient id="__scene__-glow"><stop stop-color="#fffbe6"/><stop offset="1" stop-color="#fff3c2" stop-opacity="0"/></radialGradient>
  </defs>
  <g fill="#fff3bf">${bulbs}</g>
  <ellipse class="oc-glow" cx="360" cy="150" rx="220" ry="150" fill="url(#__scene__-glow)"/>
  <g class="oc-sway">${maraca('#e5322d', '#ffd02e')}<g transform="matrix(-1 0 0 1 720 0)">${maraca('#0b8f83', '#fff3d6')}</g></g>
  <g transform="translate(360 150)">${finale}</g>
  <!-- The octopus. -->
  <g class="oc-body" data-effect>
    <g class="oc-groove">
      <path fill="url(#__scene__-skin)" d="M360 56C414 56 434 94 427 130 423 148 415 156 417 170 420 190 436 200 440 226H280C284 200 300 190 303 170 305 156 297 148 293 130 286 94 306 56 360 56Z"/>
      <g fill="#c4a1ff" opacity=".75"><circle cx="312" cy="106" r="6"/><circle cx="324" cy="88" r="4"/><circle cx="409" cy="104" r="7"/><circle cx="399" cy="86" r="3.5"/><circle cx="413" cy="122" r="3.5"/></g>
      <g fill="#ff7fa8" opacity=".75"><ellipse cx="313" cy="152" rx="9" ry="5.5"/><ellipse cx="407" cy="152" rx="9" ry="5.5"/></g>
      <g fill="#fff"><ellipse cx="336" cy="130" rx="16" ry="18"/><ellipse cx="384" cy="130" rx="16" ry="18"/></g>
      <g class="oc-look"><g fill="#241238"><ellipse cx="338" cy="133" rx="8.5" ry="10.5"/><ellipse cx="382" cy="133" rx="8.5" ry="10.5"/></g><g fill="#fff"><circle cx="341" cy="128" r="3.2"/><circle cx="385" cy="128" r="3.2"/></g></g>
      <g class="oc-lids"><path fill="#6c39d3" d="M319 131C317 104 355 104 353 131Q336 123 319 131ZM367 131C365 104 403 104 401 131Q384 123 367 131Z"/><path fill="none" stroke="#4a2299" stroke-width="3.5" stroke-linecap="round" d="M319 131Q336 123 353 131M367 131Q384 123 401 131"/></g>
      <path class="oc-smile" fill="none" stroke="#35166f" stroke-width="3.5" stroke-linecap="round" d="M346 157Q360 169 374 157"/>
      <g class="oc-sing"><path fill="#35166f" d="M343 153H377Q376 178 360 178T343 153Z"/><path fill="#ff6f91" d="M350 171Q360 162 370 171 366 178 360 178T350 171Z"/></g>
      <path fill="#ffd02e" d="M360 192 336 181Q332 192 336 204L360 194 384 204Q388 192 384 181Z"/><circle cx="360" cy="193" r="6" fill="#ff9d1c"/>
      <g class="oc-hat"><g transform="rotate(-9 360 62)"><path fill="#a81c22" d="M316 62Q360 78 404 62 402 73 360 74T316 62Z"/><path fill="#e5322d" d="M314 62Q316 56 332 57L336 32Q360 24 384 32L388 57Q404 56 406 62 390 71 360 71T314 62Z"/><path fill="#fff3d6" d="M333 50Q360 58 387 50L388 58Q360 66 332 58Z"/><path fill="#ff7668" d="M341 37Q347 34 354 34L352 46H340Z" opacity=".7"/></g></g>
    </g>
  </g>
  <!-- The piano. -->
  <path fill="url(#__scene__-case)" d="M92 212Q92 202 102 202H618Q628 202 628 212V312H92Z"/>
  <path fill="#ffc64a" d="M118 209H602V212H118ZM118 268H602V271H118Z"/><path fill="#e5322d" d="M118 215H602V220H118Z"/>
  <path fill="#160a24" d="M118 220H602V265H118Z"/><g fill="url(#__scene__-ivory)">${white.join('')}</g>${pressed}${sweep}${black}
  <path fill="none" stroke="#8b61b8" stroke-width="3" stroke-linecap="round" d="M100 214V300M108 208H122"/>
  <g fill="none" stroke="#ffc64a" stroke-width="2.5" stroke-linecap="round"><path d="M360 303V282M360 288C346 276 330 280 332 290 334 298 346 296 344 289M360 288C374 276 390 280 388 290 386 298 374 296 376 289M322 292H190M398 292H530"/></g>
  ${melody}
  <g class="oc-bounce">${playing('left')}<g transform="matrix(-1 0 0 1 720 0)">${playing('right')}</g></g>
</svg>`;
