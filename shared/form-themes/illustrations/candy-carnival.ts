const sweets = [
  { x: 248, y: 118, tilt: -18, scale: .9, light: '#acfff1', mid: '#1bd4b2', dark: '#048492', dx: -38, dy: -43, turn: -360 },
  { x: 472, y: 118, tilt: 18, scale: .9, light: '#fff5a2', mid: '#ffbe19', dark: '#ef6842', dx: 38, dy: -43, turn: 360 },
  { x: 360, y: 97, tilt: 0, scale: 1, light: '#ffabbe', mid: '#ff4579', dark: '#cb145f', dx: 0, dy: -22, turn: 360 },
];

const foil = sweets.map(({ light, mid, dark }, i) => `
  <radialGradient id="__scene__-foil-${i}" cx=".34" cy=".22" r=".82">
    <stop stop-color="${light}"/><stop offset=".56" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/>
  </radialGradient>`).join('');

const candies = sweets.map(({ x, y, tilt, scale, mid, dx, dy, turn }, i) => `
  <g transform="translate(${x} ${y})">
    <g class="cc-pop" style="--dx:${dx}px;--dy:${dy}px;--turn:${turn}deg">
      <g transform="rotate(${tilt}) scale(${scale})">
        <g class="cc-wiggle" style="animation-delay:-${i * .83}s">
          <g fill="${mid}">
            <use href="#__scene__-twist"/>
            <use href="#__scene__-twist" transform="scale(-1 1)"/>
          </g>
          <circle r="44" fill="url(#__scene__-foil-${i})" stroke="#582058" stroke-width="4"/>
          <path d="M-32-16Q-27-27-14-32M-5-34l3-1" stroke="#fff" stroke-width="6" fill="none" opacity=".85"/>
          <path d="M12 34Q24 30 30 20" stroke="#ffefce" opacity=".45" stroke-width="4" fill="none"/>
          <g class="cc-eyes" style="animation-delay:-${i * 1.36}s">
            <use href="#__scene__-eye" x="-17"/>
            <use href="#__scene__-eye" x="17"/>
          </g>
          <ellipse cx="-26" cy="11" rx="7" ry="4.5" fill="#ff879e"/>
          <ellipse cx="26" cy="11" rx="7" ry="4.5" fill="#ff879e"/>
          <path d="M-8 10Q0 12 8 10C7 26-7 26-8 10Z" fill="#381638" stroke="#381638" stroke-width="2"/>
          <path d="M-5 17Q0 13 5 17Q0 23-5 17Z" fill="#ff96a0"/>
        </g>
      </g>
    </g>
  </g>`).join('');

const beans = ['#ffd44a', '#15cfb8', '#ff448a', '#a7eb3c', '#ff863a'];
const burst = [-1, 1].map(side => Array.from({ length: 9 }, (_, i) => `
  <g transform="translate(${360 + side * 60} 154)">
    <g class="cc-bean" style="--dx:${side * (35 + i * 24)}px;--dy:-${50 + (i * 37) % 83}px;animation-delay:${(i * 113) % 280}ms">
      <ellipse rx="13" ry="8" fill="${beans[i % beans.length]}" stroke="#71336e" stroke-width="2.5"/>
      <path d="M-7-2Q-5-4 0-4" stroke="#fff9de" stroke-width="3" fill="none"/>
    </g>
  </g>`).join('')).join('');

export const candyCarnival = `<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    ${foil}
    <linearGradient id="__scene__-paper">
      <stop stop-color="#f09499"/><stop offset=".23" stop-color="#fff7df"/><stop offset=".68" stop-color="#fff6f2"/><stop offset="1" stop-color="#f5a6b5"/>
    </linearGradient>
    <linearGradient id="__scene__-stripe" x2=".15" y2="1">
      <stop stop-color="#ff7791"/><stop offset=".5" stop-color="#ff3971"/><stop offset="1" stop-color="#cf195d"/>
    </linearGradient>
    <linearGradient id="__scene__-gold" x2=".24" y2="1">
      <stop stop-color="#fff8a5"/><stop offset=".45" stop-color="#ffda39"/><stop offset="1" stop-color="#ff8c21"/>
    </linearGradient>
    <g id="__scene__-eye">
      <ellipse rx="7.8" ry="10" fill="#381638"/>
      <circle cx="-2" cy="-4" r="3.4" fill="#fff"/><circle cx="3" cy="3" r="1.5" fill="#fff4cc"/>
    </g>
    <g id="__scene__-twist">
      <path d="M-34-13L-72-31L-68-14L-78-5L-69 6L-76 22L-65 27L-34 12Z" stroke="#582058" stroke-width="3.5"/>
      <path d="M-42-5L-63-14M-40 3L-65 13" stroke="#fffdd7" stroke-width="5" opacity=".8"/>
      <path d="M-44-11L-53-16Q-58 0-52 14L-42 10Z" fill="#fff2bc" stroke="#773363" stroke-width="2.8"/>
    </g>
    <path id="__scene__-spark" d="M0-15Q2-2 12 0Q2 2 0 15Q-2 2-12 0Q-2-2 0-15Z"/>
    <path id="__scene__-bag" d="M221 147${'l13.9 10 13.9-10'.repeat(10)}L477 279Q475 290 462 290H258Q245 290 243 279Z"/>
  </defs>
  <g stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="360" cy="286" rx="172" ry="15" fill="#bb598f" opacity=".32"/>
    <path d="M221 147Q360 109 499 147L474 201H248Z" fill="#9a1c68" stroke="#54245e" stroke-width="4"/>
    ${burst}
    ${candies}
    <g class="cc-bag" data-effect>
      <use href="#__scene__-bag" fill="url(#__scene__-paper)"/>
      <g fill="url(#__scene__-stripe)">
        ${Array.from({ length: 5 }, (_, i) => `<path d="M${221 + i * 55.6} 147l13.9 10 13.9-10L${268 + i * 46} 288h-22Z"/>`).join('')}
      </g>
      <path d="M226 170H494M244 275H476" stroke="#fff7c7" stroke-width="4" opacity=".78"/>
      <use href="#__scene__-bag" fill="none" stroke="#54245e" stroke-width="4"/>
      <g transform="translate(360 218)">
        <path d="M-59-12L-99-23L-89-3L-98 15L-49 12H49L98 15L89-3L99-23L59-12Z" fill="#8e4ad3" stroke="#54245e" stroke-width="3"/>
        <circle r="57" fill="#ffeb9a" stroke="#732168" stroke-width="4"/>
        <circle r="49" fill="#6c3cb9" stroke="#ffae42" stroke-width="3"/>
        <circle r="44" fill="none" stroke="#ffc6ef" stroke-width="3" stroke-dasharray="1 8"/>
        <g class="cc-star">
          <path d="M0-39L12-15L39-12L19 7L24 34L0 21L-24 34L-19 7L-39-12L-12-15Z" fill="url(#__scene__-gold)" stroke="#fff3bd" stroke-width="3"/>
          <path d="M0 13C-28-4-7-17 0-6C7-17 28-4 0 13Z" fill="#f33a71"/>
        </g>
      </g>
    </g>
    <g fill="#fffdec">
      ${[[175,46], [282,42], [160,204], [511,203], [456,47], [679,181], [396,26], [45,154]].map(([x,y], i) =>
        `<g transform="translate(${x} ${y})"><use class="cc-spark" href="#__scene__-spark" style="animation-delay:-${i * 417}ms"/></g>`).join('')}
    </g>
  </g>
</svg>`;
