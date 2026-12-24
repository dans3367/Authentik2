const sprinkleColors = ['#fffbe0', '#ffc42e', '#27e6dd', '#743452', '#fffbe0', '#db145a'];
const sprinkles = Array.from({ length: 27 }, (_, i) => {
  const angle = -110 + i * 8.5;
  const radius = 48 + (i * 19) % 31;
  return `<path transform="rotate(${angle}) translate(0 -${radius}) rotate(${i * 67})" d="M-5 0H5" stroke="${sprinkleColors[i % sprinkleColors.length]}"/>`;
}).join('');

const flavors = [
  ['cocoa', '#af6342', '#743024', '#421e29'],
  ['berry', '#ffadc8', '#ff6097', '#c51c58'],
  ['mint', '#adffed', '#41d8c1', '#05988e'],
];
const icing = flavors.map(([flavor, light, mid, dark]) => `
  <linearGradient id="__scene__-${flavor}" x2=".25" y2="1">
    <stop stop-color="${light}"/><stop offset=".56" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/>
  </linearGradient>`).join('');

// A second row enters from the left. Both copies share the same blink and sway phases.
const row = flavors.map(([flavor], i) => `
  <g transform="translate(${120 + i * 240} 232)">
    <ellipse rx="75" ry="7" fill="#62232d" opacity=".23"/>
    <g class="dp-rock" style="animation-delay:-${i * .74}s">
      <g transform="translate(0 -100)">
        <g class="dp-roll">
          <use href="#__scene__-dough"/>
          <use href="#__scene__-glaze" fill="url(#__scene__-${flavor})"/>
          <use href="#__scene__-${flavor}-topping"/>
          <use href="#__scene__-gloss" opacity=".75"/>
          <g transform="translate(0 51)" fill="${i === 0 ? '#ffacc1' : '#fd7485'}">
            <ellipse cx="-52" cy="4" rx="13" ry="7"/><ellipse cx="52" cy="4" rx="13" ry="7"/>
            <g class="dp-blink" style="animation-delay:-${i * 1.25}s">
              <use href="#__scene__-eye" x="-34"/><use href="#__scene__-eye" x="34"/>
            </g>
            <path d="M-12 7Q0 11 12 7C10 30-10 30-12 7Z" fill="#3e1825" stroke="#371520" stroke-width="3"/>
            <path d="M-8 17Q0 12 8 17Q0 27-8 17Z" fill="#ff8293"/>
          </g>
        </g>
      </g>
    </g>
  </g>`).join('');

export const donutParade = `<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    ${icing}
    <linearGradient id="__scene__-fried" x2=".18" y2="1">
      <stop stop-color="#ffdb80"/><stop offset=".53" stop-color="#ffac3d"/><stop offset="1" stop-color="#cc5a1e"/>
    </linearGradient>
    <path id="__scene__-dough" fill-rule="evenodd" fill="url(#__scene__-fried)" stroke="#7c3420" stroke-width="4"
          d="M0-98A98 98 0 1 1 0 98A98 98 0 1 1 0-98Z M0-29A26 26 0 1 1 0 23A26 26 0 1 1 0-29Z"/>
    <path id="__scene__-glaze" fill-rule="evenodd" stroke="#782634" stroke-width="3"
          d="M-3-92C20-97 25-82 40-82Q63-81 68-62C70-48 89-48 88-28C86-7 100-9 90 14C81 27 96 37 73 50C61 57 69 73 48 73C27 73 38 90 12 86C-4 83-9 96-26 83C-39 72-49 86-61 65C-67 53-85 58-83 34C-81 20-96 19-92-4C-90-17-80-22-84-34C-87-48-70-50-65-63C-58-83-44-73-30-85Q-18-95-3-92Z
             M-3-37C-44-36-45 29-2 31C43 32 44-39-3-37Z"/>
    <g id="__scene__-gloss" fill="none" stroke="#fff8da" stroke-width="5">
      <path d="M-76-36l2-4M-65-50Q-58-65-44-66M-30-75l10-6M48-62l6 4M-22 15Q-18 24-7 25"/>
    </g>
    <g id="__scene__-berry-topping" stroke-width="6">${sprinkles}</g>
    <g id="__scene__-cocoa-topping" stroke="#ffeec2" stroke-width="7" fill="none">
      <path d="M-80 12Q-72-36-63-29T-52-3Q-46 6-41-24T-28-64Q-21-75-18-55T-4-61Q6-94 13-74T20-47Q25-37 37-57T48-32Q49 6 60-13T73-11L76 14"/>
      <path d="M-43 62l-8 3M27 68l6 3M-18 74l-4-4M57 24l7 1" stroke="#ffbf63" stroke-width="5"/>
    </g>
    <g id="__scene__-mint-topping" fill="#552734">
      ${Array.from({ length: 13 }, (_, i) => `<path transform="rotate(${i * 18 - 108}) translate(0 -${51 + i * 13 % 25}) rotate(${i * 27})" d="M-7 4L-1-7Q7-5 7 4Z"/>`).join('')}
      <path d="M-68 6l-6 8M-46-25l-6-6M-4-74l4-6M26-52l7-3M57-20l-4 7M72 14l-6 3M32 65l-5 6M-26 70l-8 1" stroke="#fff5c9" stroke-width="6"/>
    </g>
    <g id="__scene__-eye">
      <ellipse rx="10.5" ry="13" fill="#311628" stroke="#fff5da" stroke-width="1.6"/>
      <circle cx="-3" cy="-5" r="4.1" fill="#fff"/><circle cx="4" cy="4" r="2" fill="#ffd7a1"/>
    </g>
  </defs>
  <g stroke-linecap="round" stroke-linejoin="round">
    <g class="dp-parade" data-effect>
      <g transform="translate(-720 0)">${row}</g>
      ${row}
    </g>
  </g>
</svg>`;
