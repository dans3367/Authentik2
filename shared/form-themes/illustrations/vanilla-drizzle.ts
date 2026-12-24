// Alternate wide and narrow arcs around the ring. The nozzle follows the same
// curve as the three strokes that give the vanilla ribbon its rounded edge.
const ribbon = 'M85 0' + Array.from({ length: 28 }, (_, i) => {
  const point = (step: number, radius: number) => {
    const angle = step * Math.PI / 14;
    return `${(radius * Math.cos(angle)).toFixed(1)} ${(radius * Math.sin(angle)).toFixed(1)}`;
  };
  return `Q${point(i + .5, i % 2 ? 32 : 137)} ${point(i + 1, 85)}`;
}).join('');

const sugar = ['#ff7997', '#fcd14d', '#fff6d2', '#cb9bff', '#e34251', '#f5a364'];
// Scatter from the dish at (649, 282) to points on the ganache, avoiding the hole.
const shower = Array.from({ length: 35 }, (_, i) => {
  const angle = i * 137.51 * Math.PI / 180;
  const radius = 61 + i * 19 % 52;
  const x = Math.round(radius * Math.cos(angle)) - 311;
  const y = Math.round(radius * Math.sin(angle)) - 126;
  return `<g class="vd-sugar" style="--dx:${x}px;--dy:${y}px;animation-delay:${i * 9}ms">
    <g transform="rotate(${i * 61})">
      <path d="M-5 2H5" stroke="#351214" stroke-opacity=".5" stroke-width="7"/>
      <path d="M-5 0H5" stroke="${sugar[i % sugar.length]}" stroke-width="5.5"/>
    </g>
  </g>`;
}).join('');

export const vanillaDrizzle = `<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <radialGradient id="__scene__-brioche">
      <stop offset=".28" stop-color="#673017"/><stop offset=".4" stop-color="#ffbc56"/>
      <stop offset=".84" stop-color="#ffc265"/><stop offset="1" stop-color="#ae4616"/>
    </radialGradient>
    <radialGradient id="__scene__-ganache">
      <stop offset=".3" stop-color="#261016"/><stop offset=".44" stop-color="#5b241e"/>
      <stop offset=".65" stop-color="#713420"/><stop offset=".87" stop-color="#421c18"/>
      <stop offset="1" stop-color="#230e13"/>
    </radialGradient>
    <linearGradient id="__scene__-metal">
      <stop stop-color="#405960"/><stop offset=".3" stop-color="#f8fffe"/><stop offset=".55" stop-color="#99aeb5"/>
      <stop offset=".86" stop-color="#42535e"/><stop offset="1" stop-color="#d4e7d7"/>
    </linearGradient>
    <linearGradient id="__scene__-linen">
      <stop stop-color="#dd9964"/><stop offset=".17" stop-color="#fff2cc"/><stop offset=".38" stop-color="#fffdf0"/>
      <stop offset=".8" stop-color="#f2cca0"/><stop offset="1" stop-color="#b36a45"/>
    </linearGradient>
    <linearGradient id="__scene__-band">
      <stop stop-color="#692339"/><stop offset=".32" stop-color="#ea5c62"/><stop offset="1" stop-color="#971c42"/>
    </linearGradient>
    <path id="__scene__-twinkle" d="M0-12Q1-1 10 0Q1 1 0 12Q-1 1-10 0Q-1-1 0-12Z"/>
    <g id="__scene__-bag" stroke="#522a22" stroke-width="2.5">
      <path d="M-5 0L-15-45H15L5 0Z" fill="url(#__scene__-metal)" stroke="#27313a"/>
      <path d="M-10-28Q0-25 10-28M-7-12Q0-10 7-12" stroke="#fcf9e5" fill="none"/>
      <path d="M-10-163L-35-205L-14-200L-4-215L11-204L29-210L19-185L9-162Z" fill="url(#__scene__-linen)"/>
      <path d="M-3-170L-13-192M6-171L14-196" stroke="#bd7d55" fill="none" stroke-width="4"/>
      <path d="M-16-36C-23-62-56-110-40-141Q-33-154-10-166H10Q53-147 42-107L16-36Q0-29-16-36Z" fill="url(#__scene__-linen)"/>
      <path d="M-39-99Q0-83 39-99L32-79Q0-66-32-79Z" fill="url(#__scene__-band)" stroke="none"/>
      <path d="M-42-107Q0-90 42-107M-29-72Q0-61 29-72" stroke="#ba3249" fill="none" stroke-width="3"/>
      <path d="M-29-115Q-34-136-15-146M-19-60L-14-47" stroke="#fff" fill="none" stroke-width="6" opacity=".85"/>
      <path d="M-6-158L-15-134M4-159L18-135M15-152L29-142" stroke="#dfaa74" fill="none" stroke-width="3"/>
      <rect x="-15" y="-172" width="30" height="13" rx="6" fill="url(#__scene__-band)"/>
      <rect x="-19" y="-46" width="38" height="13" rx="5" fill="url(#__scene__-metal)" stroke="#605453"/>
    </g>
  </defs>
  <g stroke-linejoin="round" stroke-linecap="round">
    <g transform="translate(338 156)">
      <circle cx="4" cy="9" r="90" stroke="#3c0b1f" opacity=".68" stroke-width="99" fill="none"/>
      <path d="M0-136A136 136 0 1 1 0 136A136 136 0 1 1 0-136Z M0-39A39 39 0 1 1 0 39A39 39 0 1 1 0-39Z"
            fill="url(#__scene__-brioche)" fill-rule="evenodd" stroke="#632718" stroke-width="3"/>
      <path d="M-126-18Q-114-102-31-125M-22-127l14-2M-40 14Q0 74 41 11" stroke="#ffca76" stroke-width="5" fill="none"/>
      <path d="M-124-4C-124-72-69-122-12-124Q28-130 69-103Q119-72 124-9Q127 42 98 72C74 115 14 128-27 120Q-85 113-113 55Q-126 32-124-4Z
               M-48 4C-50 62 45 66 48 2C50-66-50-65-48 4Z"
            fill="url(#__scene__-ganache)" fill-rule="evenodd" stroke="#401419" stroke-width="3"/>
      <g fill="none">
        <path d="M-111-7Q-104-83-31-104M-11-111L2-112M42 36Q23 65-15 56" stroke="#d08b69" stroke-width="11" opacity=".4"/>
        <path d="M-100-42Q-89-70-63-85M-111-19l2-7M46 27L34 44" stroke="#ffdbb2" stroke-width="4" opacity=".8"/>
        <path d="M118 11Q105 91 29 114M-11 112Q-53 112-86 75" stroke="#ae5a31" stroke-width="5" opacity=".6"/>
        <g stroke="#d39152" stroke-width="4">
          <path d="M-116 14Q-96 77-25 120M-112-8Q-98 40-58 77M-86 16Q-69 76 4 120"/>
          <path d="M12-124Q78-99 119-31M41-113Q105-80 123-7M7-99Q79-78 110 4"/>
        </g>
      </g>
      <g fill="#ffdb91">
        ${Array.from({ length: 23 }, (_, i) => `<circle transform="rotate(${i * 137})" cy="${63 + i * 17 % 52}" r="${1.2 + i % 3}"/>`).join('')}
      </g>
      <g fill="none">
        <path class="vd-cream" d="${ribbon}" pathLength="1" stroke="#210e0a" stroke-width="17" transform="translate(1 3)"/>
        <path class="vd-cream" d="${ribbon}" pathLength="1" stroke="#f5d29b" stroke-width="15"/>
        <path class="vd-cream" d="${ribbon}" pathLength="1" stroke="#fffbdd" stroke-width="10" transform="translate(-1 -2)"/>
      </g>
      <g class="vd-trace" style="offset-path:path('${ribbon}')">
        <g class="vd-piping" data-effect>
          <use href="#__scene__-bag" transform="translate(8 9)" opacity=".26" style="filter:brightness(.1)"/>
          <use href="#__scene__-bag"/>
        </g>
      </g>
    </g>
    <g transform="translate(649 282)">${shower}</g>
    <g fill="#fff8c8">
      ${[[61,110], [174,219], [230,99], [401,200], [439,89], [535,143], [593,217], [74,235], [322,286]].map(([x, y], i) =>
        `<g transform="translate(${x} ${y})"><use href="#__scene__-twinkle" class="vd-glint" style="animation-delay:-${i * 479}ms"/></g>`).join('')}
    </g>
  </g>
</svg>`;
