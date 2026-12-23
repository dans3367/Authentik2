// All the artwork uses a 180 × 78 pixel grid, including the moving water.
const sky = Array.from({ length: 31 }, (_, i) => `
  <g transform="translate(${3 + (i * 67) % 174} ${2 + (i * 13) % 33})">
    <path class="plx-star" style="animation-delay:-${i * .17}s" fill="${i % 2 ? '#ffdfbb' : '#fff'}"
      d="${i % 4 ? 'M0 0h1v1H0z' : 'M0-1h1v1h1v1H1v1H0V1h-1V0h1z'}"/>
  </g>`).join('');

const coins = [-43, 43, -31, 33, -52, 54, -37, 39].map((x, i) => `
  <g class="plx-coin" style="--travel:${x}px;--height:${-24 - (i * 5 % 14)}px;animation-delay:${.62 + i * .18}s">
    <g class="plx-arc"><g class="plx-flip">
      <path fill="#7b382b" d="M-3-4h6v1h1v6H3v1h-6V3h-1v-6h1Z"/>
      <path fill="#ffb523" d="M-2-4h4v1h1v6H2v1h-4V3h-1v-6h1Z"/>
      <path fill="#fff194" d="M-2-4h4v1h-3v1h-1v3h-1v-4h1zm2 2h1v4H0Z"/>
      <path fill="#f57223" d="M2 0h1v3H2v1h-4V3h4Z"/>
    </g></g>
  </g>`).join('');

const flash = [[-35,-25],[-26,-36],[-16,-42],[22,-40],[32,-26],[18,-33],[-45,-16],[42,-22]].map(([x,y],i) => `
  <g transform="translate(${x} ${y})">
    <path class="plx-glint" style="animation-delay:${.8 + i * .13}s" fill="#fffbd1" d="M-1-4h2v3h2v2H1v3h-2V1h-2v-2h2Z"/>
  </g>`).join('');

export const pixelLoot = `
<svg class="tf-motion-art" viewBox="0 0 180 78" shape-rendering="crispEdges" aria-hidden="true">
  <defs>
    <radialGradient id="__scene__-aura">
      <stop stop-color="#fffd9b"/><stop offset=".42" stop-color="#ffbd33" stop-opacity=".8"/><stop offset="1" stop-color="#ffa24e" stop-opacity="0"/>
    </radialGradient>
    <g id="__scene__-mushroom">
      <path fill="#21133c" d="M-4-1v-4h2v-2h5v2h1v4H2v2h-5v-2z"/>
      <path fill="#ff5174" d="M-3-2v-3h2v-1h3v1h1v3Z"/>
      <path fill="#fff5c8" d="M-2-5h2v2h-2zm3 1h1v1H1zm-3 3h3v1h-3z"/>
    </g>
  </defs>
  ${sky}
  <g stroke="#c6ffff" fill="none">
    <path class="plx-water" d="M17 42v13m4-13v17m4-17v14m115-16v22m3-22v18m3-18v24" stroke-dasharray="4 8"/>
    <path class="plx-water" d="M19 42v9m4-9v19m116-21v26m6-26v21" stroke-dasharray="2 10" style="animation-delay:-.31s"/>
  </g>
  <use href="#__scene__-mushroom" transform="translate(42 66)"/>
  <use href="#__scene__-mushroom" transform="translate(133 62)"/>
  <use href="#__scene__-mushroom" transform="translate(139 66) scale(.72)"/>
  <path fill="#12705d" d="M60 61h60v2H60z"/>
  <g transform="translate(90 61)">
    <g class="plx-rock">
      <g class="plx-bounce" data-effect>
        <!-- The brass-bound lid hinges back to show its lining. -->
        <g transform="translate(0 -17)">
          <g class="plx-lid">
            <path fill="#201137" d="M-27 3v-17h2v-3h3v-3h44v3h3v3h2V3Z"/>
            <path fill="#ffae1e" d="M-25-1v-12h2v-3h3v-2h40v2h3v3h2v12Z"/>
            <path fill="#a42243" d="M-20-4v-8h2v-3h36v3h2v8Z"/>
            <path fill="#ff573b" d="M-20-10v-2h2v-3h36v3h2v2zm0 2h40v2h-40Z"/>
            <path fill="#fff788" d="M-25-10v-3h2v-3h3v-2h40v2h-39v2h-3v4zm47-4h1v4h-1z"/>
            <path fill="#ffbe27" d="M-16-17h5v15h-5zm27 0h5v15h-5Z"/>
            <path fill="#fffaac" d="M-16-16h3v6h-3zm27 0h3v6h-3Z"/>
            <path fill="#be5725" d="M-24-6h2v2h-2zm10-2h2v2h-2zm26 0h2v2h-2zm10 2h2v2h-2z"/>
            <path class="plx-inside" fill="#582444" d="M-22-2v-9h2v-4h40v4h2v9Z"/>
            <path class="plx-inside" fill="#ffbd43" d="M-20-1v-4h7v-2h6v-3H5v2h6v2h5v2h5v3Z"/>
          </g>
        </g>
        <ellipse class="plx-aura" cy="-34" rx="45" ry="33" fill="url(#__scene__-aura)"/>
        <g class="plx-gem">
          <path fill="#171440" d="M-13-2v-3h3v-3h3v-2H7v2h3v3h3v4h-2v3H8v3H5v3H2v3h-4V8h-3V5h-3V2h-3v-3h-2Z"/>
          <path fill="#17e1db" d="M-11-2v-2h3v-3h3v-1H5v1h3v3h3v2H9v3H6v3H3v3H1v2h-2V7h-2V4h-3V1h-3v-3Z"/>
          <path fill="#1174c4" d="M-11-3h22v1H9v3H6v3H3v3H1V4H-1V1h-4v-2h-6Z"/>
          <path fill="#72ffdb" d="M-5-3H5v3H3v4H1v4h-2V4h-2V0h-2Z"/>
          <path fill="#e4fff5" d="M-5-8H5v2H-5zm-3 2h3v2h-3zm5 3h4v3h-4z"/>
        </g>
        <g transform="translate(0 -16)">${coins}</g>
        <!-- The front lip hides the bottom of the lid and the emerging treasure. -->
        <path fill="#211136" d="M-27-20h54V0H-27Z"/>
        <path fill="#ff9e22" d="M-25-18h50v16h-50z"/>
        <path fill="#fff583" d="M-25-18h50v2h-50zm0 2h2v11h-2zm46 0h2v11h-2z"/>
        <path fill="#991e46" d="M-21-14h42v9h-42z"/>
        <path fill="#e94137" d="M-21-12h42v2h-42zm0 4h42v2h-42Z"/>
        <path fill="#ffca2b" d="M-16-17h5v14h-5zm27 0h5v14h-5Z"/>
        <path fill="#b7522c" d="M-14-13h2v2h-2zm0 5h2v2h-2zm26-5h2v2h-2zm0 5h2v2h-2z"/>
        <g class="plx-lock">
          <path fill="#30143a" d="M-7-22H7v11H5v2H-5v-2h-2Z"/>
          <path fill="#ffd72f" d="M-5-21H5v9H3v1h-6v-1h-2Z"/>
          <path fill="#fffaa3" d="M-5-21H5v2H-5Z"/>
          <path fill="#37143e" d="M-2-18h4v3H1v2h-2v-2h-1Z"/>
        </g>
        <path class="plx-shine" fill="#fffee2" d="M-17-39h2v4h3v2h-3v4h-2v-4h-3v-2h3Z"/>
      </g>
    </g>
    ${flash}
  </g>
</svg>`;
