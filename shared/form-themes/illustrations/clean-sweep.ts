const sides = (art: string) => [-1, 1].map(side =>
  `<g transform="scale(${side} 1)">${art}</g>`).join('');

// The right-hand tracks vanish on the first pass, the left on the return trip.
const tracks = [[536,255,18,.29],[601,278,31,.55],[640,250,51,.77],[177,261,-23,2.02],[117,280,-42,2.22],[71,250,-62,2.41]];
const sparkle = [[66,255,2.9],[150,271,3.2],[219,251,3.47],[492,265,2.18],[559,247,2.03],[641,265,1.77]];

export const cleanSweep = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-vac">
      <stop stop-color="#4ca5b0"/><stop offset=".27" stop-color="#afede8"/>
      <stop offset=".6" stop-color="#e4fff5"/><stop offset="1" stop-color="#59b8ba"/>
    </linearGradient>
    <g id="__scene__-print" fill="#9e5538">
      <path d="M-10 5Q-1-8 10 5Q19 15 6 15Q0 12-6 15Q-19 15-10 5"/>
      <ellipse cx="-14" cy="-3" rx="4" ry="6" transform="rotate(-30 -14 -3)"/>
      <ellipse cx="-5" cy="-10" rx="4" ry="6"/>
      <ellipse cx="5" cy="-10" rx="4" ry="6"/>
      <ellipse cx="14" cy="-3" rx="4" ry="6" transform="rotate(30 14 -3)"/>
    </g>
    <path id="__scene__-star" d="M0-19Q2-2 14 0Q2 2 0 19Q-2 2-14 0Q-2-2 0-19"/>
  </defs>
  ${tracks.map(([x,y,r,delay])=>`
    <g transform="translate(${x} ${y}) rotate(${r})">
      <use href="#__scene__-print" class="csp-print" style="--delay:${delay}s"/>
    </g>`).join('')}
  ${sparkle.map(([x,y,delay])=>`
    <g transform="translate(${x} ${y})">
      <use href="#__scene__-star" fill="white" class="csp-shine" style="animation-delay:${delay}s"/>
    </g>`).join('')}
  <g transform="translate(360 0)">
    <g class="csp-ride" data-effect>
      <ellipse cy="273" rx="148" ry="16" fill="#82442b" opacity=".44"/>
      ${sides(`
        <g transform="translate(100 266) scale(1 .35)">
          <g class="csp-brush" stroke="#104253" stroke-width="12" stroke-linecap="round">
            <path d="M0 0H61M0 0L-31 53M0 0L-31-53"/>
          </g>
        </g>`)}
      <g stroke="#123241" stroke-width="5" stroke-linejoin="round">
        <path fill="#163444" d="M-128 222H128V254C128 288-128 288-128 254Z"/>
        <path fill="url(#__scene__-vac)" d="M-130 215H130V242C130 275-130 275-130 242Z"/>
        <ellipse cy="216" rx="130" ry="27" fill="#f4fffa"/>
        <ellipse cy="216" rx="108" ry="18" fill="#86c4c6" stroke="none"/>
        <rect x="-33" y="245" width="66" height="20" rx="10" fill="#0d2738"/>
        <path class="csp-led" d="M-17 255H17" stroke="#64ffe2" stroke-width="6" stroke-linecap="round"/>
      </g>
      <g transform="translate(-48 191)">
        <g class="csp-tail">
          <path d="M0 0C-43 19-76-6-72-49S-93-100-104-72" fill="none" stroke="#222442" stroke-width="27" stroke-linecap="round"/>
          <path d="M-94-84Q-102-81-104-72" fill="none" stroke="#fff8e7" stroke-width="27" stroke-linecap="round"/>
        </g>
      </g>
      <g transform="translate(0 111)" stroke="#1c2039" stroke-width="5" stroke-linejoin="round">
        <path fill="#303255" d="M-66 101Q-84 80-68 53L-31-8H31L68 53Q84 80 66 101Z"/>
        <path fill="#fffaf0" stroke="none" d="M-31 35H31L23 99H-23Z"/>
        ${sides(`
          <path fill="#fff9ef" d="M24 107L29 89Q45 70 63 90Q75 104 61 110Q38 115 24 107Z"/>
          <path stroke-width="3" stroke-linecap="round" d="M41 110V101M54 109V100"/>`)}
        <g class="csp-lean">
          <g class="csp-head">
            <path fill="#303255" d="M-85-6L-80-80Q-78-94-61-85L-24-58Q0-63 24-58L61-85Q78-94 80-80L85-6Q98 56 0 59Q-98 56-85-6Z"/>
            ${sides(`
              <path fill="#ff9993" stroke="none" d="M42-50L67-72L72-32Z"/>
              <g transform="translate(42 -4)">
                <g class="csp-eye" stroke="none">
                  <ellipse fill="#ffde72" rx="17" ry="19"/>
                  <ellipse fill="#14172a" rx="11" ry="15"/>
                  <circle fill="#fff" cx="-4" cy="-7" r="5"/>
                </g>
              </g>
              <path fill="none" stroke="#15192e" stroke-width="4" stroke-linecap="round" d="M66 19L102 12M65 27L98 37"/>
            `)}
            <path fill="#fff8eb" stroke="none" d="M-65 36Q-27 32-9-28Q0-51 9-28Q27 32 65 36Q42 57 0 56Q-42 57-65 36"/>
            <path stroke-width="3.5" fill="#f9878c" d="M-10 13Q0 8 10 13Q0 28-10 13Z"/>
            <path fill="none" stroke-linecap="round" stroke-width="4" d="M-16 25Q-8 34 0 23Q8 34 16 25"/>
            <!-- Knotted cleaning scarf -->
            <path fill="#ed4c56" d="M-68-42Q-5-73 68-42Q0-113-68-42Z"/>
            <path fill="#fa6360" d="M-63-54Q0-83 63-54L70-35Q0-58-70-35Z"/>
            ${[-48,-25,0,25,48].map(x=>`<circle cx="${x}" cy="${-57+x*x*.004}" r="4" fill="#fff2c8" stroke="none"/>`).join('')}
            <path fill="#fa6360" d="M-45-55Q-99-68-83-36Q-71-25-45-55Q-38-102-66-86Q-78-74-45-55Z"/>
            <circle fill="#ff9380" cx="-47" cy="-54" r="11" stroke-width="4"/>
          </g>
        </g>
      </g>
    </g>
  </g>
  ${[[123,62],[232,92],[524,52],[630,168]].map(([x,y],i)=>`
    <g transform="translate(${x} ${y})">
      <use class="csp-spark" fill="white" href="#__scene__-star" style="animation-delay:-${i*.78}s"/>
    </g>`).join('')}
</svg>`;
