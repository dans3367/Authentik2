// Repeating strips travel exactly one viewBox or one lane marking per cycle.
const desert = [0, 720].map(offset => `
  <g transform="translate(${offset} 0)">
    <use href="#__scene__-cactus" transform="translate(117 214) scale(1.22)"/>
    <use href="#__scene__-cactus" transform="translate(608 207) scale(-.72 .72)"/>
    <use href="#__scene__-cactus" transform="translate(415 207) scale(.49)"/>
    <use href="#__scene__-yucca" transform="translate(63 226) scale(.75)"/>
    <use href="#__scene__-yucca" transform="translate(556 229)"/>
    <path fill="#b44233" d="M0 223l99-3 76 7L0 229zm366-11 44-3 42 7zm195 2 78-6 18 9z"/>
    <path fill="#923942" d="M20 238l6-11 19-1 11 12zm152 1 7-8 19-1 7 9zm455-1 10-15 15-2 20 17z"/>
  </g>`).join('');

const wheels = [258, 462].map(x => `
  <g transform="translate(${x} 230)">
    <circle r="34" fill="#2d2633"/><circle r="26" fill="#f8e6c2"/><circle r="19" fill="#157779"/>
    <g class="crz-wheel">
      <path stroke="#083f4a" stroke-width="5" stroke-linecap="round" d="M0-15V15M-15 0H15M-11-11 11 11M-11 11 11-11"/>
      <path stroke="#59404a" stroke-width="3" fill="none" d="M-24-17A29 29 0 0 1 5-29M19 22A29 29 0 0 1-14 26"/>
    </g>
    <circle r="11" fill="#a7c4ba"/><path fill="#fff3d5" d="M-10 0a10 10 0 0 1 20 0Z"/><circle r="4" fill="#107278"/>
  </g>`).join('');

const dust = Array.from({ length: 8 }, (_, i) => `
  <circle class="crz-dust" cx="0" cy="0" r="${3 + i % 4 * 2}" fill="#ffe2a0"
    style="animation-delay:${-i * .13}s;--rise:${-6 - i % 4 * 7}px"/>`).join('');

export const canyonCruise = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-paint" x2="0" y2="1">
      <stop stop-color="#45d9c5"/><stop offset=".55" stop-color="#19b6ac"/><stop offset="1" stop-color="#037c81"/>
    </linearGradient>
    <linearGradient id="__scene__-glass" x2=".25" y2="1">
      <stop stop-color="#133843"/><stop offset="1" stop-color="#24636a"/>
    </linearGradient>
    <g id="__scene__-cactus">
      <path d="M0 0V-102M0-36Q-26-36-26-53V-75M0-55Q22-55 22-70V-86" fill="none" stroke="#14575b" stroke-width="15" stroke-linecap="round"/>
      <path d="M5-8V-98M-6-34Q-22-38-22-53V-72M8-52Q27-54 27-71V-85" fill="none" stroke="#41a48c" stroke-width="3.5" stroke-linecap="round"/>
      <path fill="#ff3351" d="M-5-108l-7-8 8 1 4-7 3 7 8-2-7 9z"/>
    </g>
    <path id="__scene__-yucca" fill="#225455" d="M0 0q-7-19-30-24 23-2 28 12l-11-33 16 28L18-41 9-13q13-15 29-15L10 0z"/>
  </defs>
  <g class="crz-cloud" fill="#fff0ba">
    <path d="M8 57l33-5q9-18 28-12 18-24 43-9l42-1-1 3-38 3 64 4-79 5-7 7zM230 46l45-4q15-16 34-10 18-24 48-4l43 3-42 6 74 4-133 2zM565 88l30-4q10-11 27-9 18-21 41-4l51 6-50 1 31 6z"/>
    <path opacity=".75" d="M135 64l173-6-24 5zM451 47l174-4-24 5z"/>
  </g>
  <g class="crz-land">${desert}</g>
  <path class="crz-road" d="M-144 274H864" stroke="#ffd989" stroke-dasharray="81 63" stroke-width="4"/>
  <g class="crz-drive" data-effect>
    <ellipse cx="355" cy="261" rx="184" ry="8" fill="#422330" opacity=".78"/>
    <path d="M199 186H504V234H199Z" fill="#13343c"/>
    ${wheels}
    <g class="crz-cab">
      <!-- Roof rack and a striped longboard. -->
      <path fill="none" stroke="#674139" stroke-width="6" d="M261 102V77H426V102M345 79V98"/>
      <path fill="#b13530" d="M207 72Q218 57 385 64L409 48Q420 45 416 64L474 70Q478 79 312 78T207 72Z"/>
      <path fill="#ff6539" d="M207 70Q236 50 474 70 324 84 207 70Z"/>
      <path stroke="#ffe698" stroke-width="4" d="M301 61l-6 14m18-14-5 14m58-13 4 12"/>
      <path fill="#153e43" d="M231 76h224v7H231zm36-14h8v18h-8zm131 0h8v18h-8z"/>
      <!-- Bodywork and folded sunroof. -->
      <path fill="#ffe9b8" d="M185 176V114q0-21 27-21h226q33 0 45 24l35 52l6 7H185z"/>
      <path fill="#fffae3" d="M177 115q0-25 29-25h238q24 0 36 19l-286 5z"/>
      <path fill="url(#__scene__-paint)" d="M184 171H518q13 4 13 24v39H502a40 40 0 0 0-80 0H298a40 40 0 0 0-80 0H184z"/>
      <path stroke="#fff2ce" stroke-width="5" d="M184 176H523"/>
      <path fill="#0e6269" d="M201 121q0-5 5-5h173v51H201zm190-5h64q12 0 19 14l22 37H391z"/>
      <path fill="url(#__scene__-glass)" d="M206 121h168v41H206zm190 0h58q11 0 17 13l16 28H396z"/>
      <path fill="#7ab3ae" opacity=".43" d="M225 121h23l-21 41h-21zm28 0h6l-21 41h-6zm89 0h22l-21 41h-22zm103 0h9l-19 41h-9z"/>
      <path fill="#ffcc54" d="M206 121h36l-20 24 6 17h-22zm168 0h-32l17 24-6 17h21z"/>
      <path stroke="#df7541" stroke-width="3" d="M218 121l-4 23m14-23-11 23m135-23 11 23m-2-23 6 23"/>
      <path stroke="#ffefcb" stroke-width="8" d="M289 117v50"/>
      <path stroke="#0c7f7c" stroke-width="2" fill="none" d="M386 180v46h30M299 192H199m21 7h-21m19 7h-19"/>
      <path stroke="#e8ffff" stroke-width="5" stroke-linecap="round" d="M400 191h12m-94 0h12"/>
      <path stroke="#c9ecda" stroke-width="3" fill="none" d="M219 226a40 40 0 0 1 78 0m126 0a40 40 0 0 1 78 0"/>
      <path fill="#173843" d="M171 222h47v15h-47zm333 0h38v15h-38zm-202 5h116v8H302z"/>
      <path fill="#b4d8c6" d="M171 222h47v7h-47zm333 0h38v7h-38zm-202 5h116v4H302z"/>
      <rect fill="#e84030" x="181" y="188" width="11" height="21" rx="4"/>
      <ellipse cx="526" cy="199" rx="9" ry="13" fill="#216569"/>
      <ellipse cx="529" cy="198" rx="7" ry="11" fill="#fffab6"/>
      <!-- A pup leaning out into the slipstream. -->
      <g transform="translate(427 132)">
        <g class="crz-pup">
          <path fill="#ff542a" d="M-12 7Q-38-9-65 4L-49 8-59 17Q-37 9-16 18z"/>
          <path fill="#d58840" d="M-24 31q1-24 6-34-8-32 21-32 21 0 25 23l17 2q4 25-30 24v17z"/>
          <path fill="#fff0c7" d="M6-31Q17-30 26-12l18 2Q46 14 15 14v17H2Q5 6 14 2 3-7 6-31"/>
          <path class="crz-ear" fill="#69382c" d="M-9-30q-7 31-29 20t-27-19q13 5 30-3 14-7 26 2"/>
          <ellipse cx="42" cy="-9" rx="6" ry="5" fill="#30222a"/>
          <path fill="#ff6481" d="M30 4q-6 22-13 10l3-9z"/>
          <path fill="none" stroke="#42232b" stroke-width="3" stroke-linecap="round" d="M-4-13q5-8 11-1M17 2q5 8 20 2"/>
          <path fill="#db3a23" d="M-22 8q16 12 37 5l-1 7q-18 9-38-3z"/>
        </g>
        <path fill="#ffedc6" d="M-31 33q0-13 10-13t10 13q0 9-10 9t-10-9m26 0q0-13 10-13t10 13q0 9-10 9t-10-9"/>
      </g>
      <path stroke="#173c44" stroke-width="4" d="M487 177l-9-21"/>
      <rect fill="#064950" x="467" y="139" width="18" height="23" rx="7"/>
    </g>
    <g transform="translate(224 256)">${dust}</g>
  </g>
  <g class="crz-verge">
    <use href="#__scene__-yucca" transform="translate(142 331) scale(1.46)"/>
    <use href="#__scene__-yucca" transform="translate(630 325) scale(1.6)"/>
    <use href="#__scene__-yucca" transform="translate(862 331) scale(1.46)"/>
    <use href="#__scene__-yucca" transform="translate(1350 325) scale(1.6)"/>
  </g>
</svg>`;
