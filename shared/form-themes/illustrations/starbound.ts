const stars = Array.from({ length: 68 }, (_, i) => `
  <circle class="sbd-star" cx="${(i * 193 + 28) % 720}" cy="${(i * i * 43 + 27 * i) % 170 + 4}"
    r="${.7 + (i % 5) * .34}" fill="#f5faff" style="animation-delay:-${i * .37}s"/>`).join('');

// Each star flares when the line reaches it, from the nose to the tail.
const points = [[405,105], [448,61], [510,71], [564,105], [599,84], [618,46], [647,86], [606,100], [563,144], [497,157], [442,142]];
const outline = 'M' + points.join('L') + 'Z';
// The trace runs from 10% to 36% of the 4.2 second interaction.
const distances = points.map(([x, y], i) => {
  const [nextX, nextY] = points[(i + 1) % points.length];
  return Math.hypot(nextX - x, nextY - y);
});
const perimeter = distances.reduce((total, distance) => total + distance, 0);
let length = 0;
const nodes = points.map(([x, y], i) => {
  if (i) length += distances[i - 1];
  return `
    <g transform="translate(${x} ${y})">
      <circle r="4" fill="#e3ffff"/>
      <use href="#__scene__-spark" class="sbd-spark" fill="#fff8bc" style="animation-delay:${4.2 * (.1 + .26 * length / perimeter)}s"/>
    </g>`;
}).join('');

export const starbound = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-brass" x2="0" y2="1">
      <stop stop-color="#f49942"/><stop offset=".24" stop-color="#fff5ae"/><stop offset=".46" stop-color="#ffd95a"/>
      <stop offset=".83" stop-color="#e17e32"/><stop offset="1" stop-color="#924241"/>
    </linearGradient>
    <linearGradient id="__scene__-sea" x2=".25" y2="1">
      <stop stop-color="#b0ffef"/><stop offset=".56" stop-color="#33bfdc"/><stop offset="1" stop-color="#5241ae"/>
    </linearGradient>
    <radialGradient id="__scene__-halo">
      <stop stop-color="#a1fff8" stop-opacity=".75"/><stop offset="1" stop-color="#47dac7" stop-opacity="0"/>
    </radialGradient>
    <path id="__scene__-spark" d="M0-14Q2-2 12 0Q2 2 0 14Q-2 2-12 0Q-2-2 0-14Z"/>
  </defs>
  ${stars}
  <g fill="#fff6c5">
    <use href="#__scene__-spark" x="175" y="55"/>
    <use href="#__scene__-spark" x="343" y="143"/>
    <use href="#__scene__-spark" x="537" y="37"/>
  </g>
  <g transform="translate(117 96) rotate(-21)">
    <path class="sbd-meteor" fill="#dbffff" d="M0 0L-91 0L-2-4L7-2Z"/>
  </g>
  <path d="${outline}" stroke="#ade2ff" stroke-width="2" opacity=".4" fill="none" stroke-dasharray="4 7"/>
  <g class="sbd-whale">
    <ellipse cx="514" cy="108" rx="165" ry="101" fill="url(#__scene__-halo)"/>
    <g fill="url(#__scene__-sea)" stroke="#c6ffff" stroke-linejoin="round" stroke-width="3">
      <path d="M395 104C397 59 442 41 503 62C552 79 565 123 601 85Q616 59 651 79Q639 104 608 99C596 146 542 174 471 157Q403 144 395 104Z"/>
      <path d="M604 93Q566 79 581 38Q614 49 604 93Z"/>
    </g>
    <path fill="#d2fff2" d="M397 108Q417 132 460 113Q521 155 581 127Q548 171 461 152Q414 141 397 108Z"/>
    <path fill="none" stroke="#47b2c3" stroke-width="2.5" d="M420 121Q435 144 466 152M442 120Q454 144 487 155M459 116Q474 142 514 155"/>
    <circle cx="467" cy="100" r="7" fill="#131854"/><circle cx="469" cy="98" r="2.4" fill="white"/>
    <path fill="#32bfdc" stroke="#c6ffff" stroke-width="3" d="M494 116Q504 165 562 178Q557 141 523 119"/>
    <path stroke="#dcffff" stroke-width="4" stroke-linecap="round" fill="none" d="M443 52Q440 24 420 30M451 47Q455 16 474 25"/>
    <circle cx="407" cy="37" r="4" fill="#caffff"/><circle cx="487" cy="30" r="4" fill="#caffff"/>
  </g>
  <path class="sbd-trace" d="${outline}" fill="none" stroke="#fff6be" stroke-width="3" stroke-linejoin="round" pathLength="1" stroke-dasharray="1"/>
  ${nodes}
  <!-- The tripod stays planted while the scope pans about the central hinge. -->
  <g transform="translate(207 161)" stroke="#111538" stroke-width="5" stroke-linejoin="round">
    <path fill="#644543" d="M-8 8H8V123H-8Z"/>
    <path fill="#e28e4c" d="M-10 1L-92 133H-74L3 19L72 133H91L11 1Z"/>
    <path stroke="#ffd878" stroke-width="4" d="M-7 4L-81 126M6 9L79 127"/>
    <g class="sbd-scope" data-effect>
      <path fill="#72769f" d="M-130-11H-74V11H-130Z"/>
      <rect x="-139" y="-17" width="18" height="34" rx="4" fill="#ffe09a"/>
      <path fill="url(#__scene__-brass)" d="M-94-20H35V20H-94Z"/>
      <rect x="-105" y="-26" width="16" height="52" rx="3" fill="#b48666"/>
      <path fill="url(#__scene__-brass)" d="M-44-31L128-42V42L-44 31Z"/>
      <rect x="-53" y="-35" width="18" height="70" rx="4" fill="#524470"/>
      <path fill="#583e64" d="M79-40H96V40H79Z"/>
      <rect x="116" y="-46" width="23" height="92" rx="6" fill="url(#__scene__-brass)"/>
      <ellipse cx="139" rx="15" ry="44" fill="url(#__scene__-sea)"/>
      <path stroke="#fff8ca" stroke-width="4" stroke-linecap="round" fill="none" d="M134-13L142-26M133 5L144-10"/>
      <ellipse class="sbd-glow" cx="139" rx="62" ry="80" stroke="none" fill="url(#__scene__-halo)"/>
    </g>
    <circle cy="22" r="23" fill="#58517b"/><circle cy="22" r="10" fill="#ffd666"/>
  </g>
</svg>`;
