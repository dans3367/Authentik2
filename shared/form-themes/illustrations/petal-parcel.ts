const daisy = Array.from({ length: 12 }, (_, i) =>
  `<ellipse cy="-22" rx="7" ry="15" transform="rotate(${i * 30})" fill="${i % 2 ? 'currentColor' : '#fff3c9'}"/>`).join('');

const blooms = [
  [-101,-82,.79],[-48,-112,.94],[19,-114,.96],[88,-87,1.05],
  [-131,-41,.62],[-69,-48,1.18],[2,-60,1.05],[58,-40,.85],[124,-42,.76],[-12,-17,.9],[48,-14,.68],
];

const butterfly = (side: number) => `
  <g transform="translate(360 124) scale(${side} 1)">
    <g class="ptp-flight" style="animation-delay:${side > 0 ? 0 : .25}s">
      <g transform="rotate(25)">
        ${[-1,1].map(dir => `
          <g transform="scale(${dir} 1)">
            <g class="ptp-wing">
              <path fill="#65375b" d="M0 3C5-43 44-38 23-6Q17 1 16 1C33 24 2 22 0 3"/>
              <path fill="#eb9df6" d="M3 0Q9-23 23-26Q23-9 3 0M4 4Q14 1 17 11Q7 17 4 4"/>
              <circle cx="23" cy="-17" r="2" fill="white"/>
            </g>
          </g>`).join('')}
        <path fill="none" stroke="#512540" stroke-width="4" stroke-linecap="round" d="M0-7V9"/>
      </g>
    </g>
  </g>`;

export const petalParcel = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-box">
      <stop stop-color="#ce5d76"/><stop offset=".26" stop-color="#ffa796"/><stop offset=".53" stop-color="#ffc1ab"/><stop offset="1" stop-color="#df5c70"/>
    </linearGradient>
    <g id="__scene__-leaf">
      <path fill="currentColor" d="M0 0Q-37-41 5-91Q38-35 0 0"/>
      <path fill="#ffd36c" opacity=".27" d="M0 0Q-37-41 5-91Z"/>
      <path fill="none" stroke="#b2ce7f" stroke-width="1.5" d="M0 0L4-74M2-33L16-52M3-45L-11-61"/>
    </g>
    <g id="__scene__-rose">
      <path fill="currentColor" d="M-2-32Q16-48 29-25Q47-18 34 3Q44 25 21 30Q7 46-10 34Q-36 39-33 13Q-51-9-31-21Q-27-43-2-32"/>
      <path fill="#990c40" opacity=".55" d="M-28-16Q-10-38 9-21Q33-23 25 2Q25 24 0 29Q-29 22-28-16"/>
      <path fill="currentColor" d="M-23-15Q15-39 22-2Q7-13-1-6Q-9 0 5 7Q-12 15-23-15M-26-9Q-18 8 3 8Q23 6 25-11Q33 13 1 18Q-21 17-26-9"/>
      <path fill="#ffd4ae" opacity=".72" d="M-33-22Q-22-44 0-32Q-22-35-33-13M-20-11Q2-35 17-13Q-1-25-20-11M-32 3Q-17 19 7 17Q-22 29-32 3M7 28Q31 16 29-7Q40 17 7 28"/>
    </g>
    <g id="__scene__-daisy">
      ${daisy}
      <circle r="13" fill="#e57824"/><circle cy="-2" r="10" fill="#ffbf1e"/>
      <path fill="none" stroke="#aa491b" stroke-width="3" stroke-dasharray="2 5" d="M-8 0A8 8 0 1 0 8 0A8 8 0 1 0-8 0"/>
    </g>
  </defs>
  <g transform="translate(360 177)">
    <ellipse rx="116" ry="23" fill="#944050"/>
    <g class="ptp-bouquet" data-effect>
      <g class="ptp-sway">
        <path fill="#286947" d="M-114-12Q-148-74-76-101Q2-142 88-96Q148-60 113-11Q0 40-114-12Z"/>
        ${[-85,-69,-52,-40,-23,-9,16,32,48,61,76,87].map((angle,i)=>`
          <use href="#__scene__-leaf" color="${['#165946','#509952','#00705f'][i % 3]}"
            transform="rotate(${angle}) translate(0 ${-47-i*23%37}) scale(${.84+i%3*.14})"/>`).join('')}
        ${blooms.map(([x,y,s],i)=>`
          <g transform="translate(${x} ${y}) rotate(${i*49}) scale(${s})">
            <g class="ptp-bloom" style="animation-delay:${i*.045}s">
              <use href="#__scene__-${i % 2 ? 'rose' : 'daisy'}" color="${['#fffdf6','#fa4c5e','#ffd743','#ff8e7b','#fffef7','#ec3964'][i%6]}"/>
            </g>
          </g>`).join('')}
      </g>
    </g>
    <!-- Rim, pleated hatbox and satin ribbon -->
    <path fill="url(#__scene__-box)" d="M-116 0Q0 36 116 0L109 93Q103 122 0 117Q-103 122-109 93Z"/>
    ${Array.from({length:11},(_,i)=>`
      <path transform="translate(${(i-5)*20} ${3+14*(1-((i-5)/5)**2)})" fill="#fff4d1" opacity=".63"
        d="M-5 0H5L${5-(i-5)} 93H${-5-(i-5)}Z"/>`).join('')}
    <path fill="none" stroke="#ffdfa5" stroke-width="5" d="M-116 0Q0 36 116 0M-108 90Q0 125 108 90"/>
    <path fill="none" stroke="#b5294f" stroke-width="20" d="M-113 41Q0 70 113 41"/>
    <g transform="translate(0 57)">
      ${[-1,1].map(dir=>`
        <g transform="scale(${dir} 1)">
          <path fill="#b31746" d="M0-5Q51-52 70-27Q87 23 54 21Q29 20 0 5Z"/>
          <path fill="#fb5163" d="M9-8Q49-40 65-25Q73-14 32-10L15 0Q59 18 66 7Q53 30 9 5Z"/>
          <path fill="#d52b51" d="M5 0Q33 4 56 53L38 48L31 62L0 4Z"/>
          <path fill="#ff6c74" d="M5 4L36 41L12 5Z"/>
        </g>`).join('')}
      <rect x="-14" y="-16" width="28" height="32" rx="9" fill="#f1445e"/>
      <path fill="#ffa486" d="M-8-9Q-3-16 3-10L0 9H-7Z"/>
    </g>
    <g class="ptp-lid">
      <path fill="#e97078" d="M-121 0H121V17Q0 51-121 17Z"/>
      <ellipse rx="121" ry="24" fill="#ffb3a0" stroke="#ffdfae" stroke-width="4"/>
      <path fill="#c8264e" d="M-107-8Q0-4 107-8Q0 10-107-8M-16 33V18L35-18H57L17 19V33Z"/>
    </g>
  </g>
  ${butterfly(-1)}${butterfly(1)}
  ${[[143,52],[572,63],[198,235],[502,223],[155,137],[570,173],[253,41]].map(([x,y],i)=>`
    <g transform="translate(${x} ${y})">
      <path class="ptp-petal" fill="${i%2 ? '#ed4468' : '#ff8780'}" style="animation-delay:-${i*.84}s" d="M-12-7Q6-9 13 7Q-9 12-12-7"/>
    </g>`).join('')}
</svg>`;
