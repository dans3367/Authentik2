const flames = [[210, .68],[243, 1.05],[279, .77],[322, .87],[399, .93],[446, .7],[479, 1.11],[514, .63]];

// Keep the flour flecks on the domed part of the loaf.
const flour = Array.from({ length: 83 }, (_, i) => {
  const x = (i * 71 % 258) - 129;
  const y = -9 - Math.sqrt(1 - (x / 130) ** 2) * (i * 37 % 107);
  return `<circle cx="${x}" cy="${y}" r="${.8 + i % 4 * .45}" fill="#fff4c6" opacity=".66"/>`;
}).join('');

export const goldenCrust = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <path id="__scene__-bread" d="M-143-12C-161-80-88-129-9-130C81-132 156-79 143-13C136 31-130 31-143-12Z"/>
    <radialGradient id="__scene__-loaf" cx=".44" cy=".19" r=".83">
      <stop stop-color="#fff3c3"/><stop offset=".54" stop-color="#ffc255"/>
      <stop offset=".87" stop-color="#df6816"/><stop offset="1" stop-color="#9a3511"/>
    </radialGradient>
    <linearGradient id="__scene__-fire" x2="0" y2="1">
      <stop stop-color="#ff7211"/><stop offset="1" stop-color="#ffe045"/>
    </linearGradient>
    <g id="__scene__-cut">
      <path fill="#a33c14" d="M0 0Q-48 0-57-44Q-16-44 0 0Z"/>
      <path fill="#ee7e1b" d="M0 0Q-31-7-49-36Q-15-34 0 0Z"/>
      <path fill="#ffda74" d="M-2-1Q-28-9-37-24Q-16-25-2-1Z"/>
      <path stroke="#fff1bc" stroke-width="3" fill="none" d="M-4 3Q-48 3-60-39"/>
    </g>
  </defs>
  ${flames.map(([x,size],i)=>`
    <g transform="translate(${x} 201) scale(${size})">
      <g class="gcr-fire" style="animation-delay:-${i * .29}s">
        <path fill="url(#__scene__-fire)" d="M-25 0C-43-29 6-49-9-92Q18-75 12-40Q28-46 26-61Q52-25 25 0Z"/>
        <path fill="#fff1a0" d="M-12 0Q-22-15 2-49Q-1-33 14-25Q27-13 13 0Z"/>
      </g>
    </g>`).join('')}
  ${Array.from({length:14},(_,i)=>`
    <g transform="translate(${218 + i * 107 % 289} 179)">
      <ellipse class="gcr-ember" rx="2.5" ry="4" fill="#ffd84a" style="animation-delay:-${i * .64}s"/>
    </g>`).join('')}
  <path fill="#65211a" d="M165 204L175 191L219 197L247 184L392 190L443 184L505 193L522 187L557 205Z"/>

  <!-- The peel recedes into the oven with the loaf. -->
  <g transform="translate(360 240)">
    <g class="gcr-peel" data-effect>
      <ellipse cy="20" rx="184" ry="32" fill="#632319" opacity=".5"/>
      <path fill="#9b431b" stroke="#662516" stroke-width="5" d="M-182 0H182V15Q176 40 27 44L33 223H-33L-27 44Q-176 40-182 15Z"/>
      <path fill="#f29d45" d="M-24 10H24L28 227H-28Z"/>
      <ellipse rx="182" ry="35" fill="#ffc879" stroke="#792b15" stroke-width="5"/>
      <path fill="none" stroke="#b85928" stroke-linecap="round" stroke-width="4" d="M-93 20L-60 23M83 23L128 16M-11 46L-12 109M5 72V144"/>
      <ellipse rx="150" ry="23" fill="#bd5822"/>
      <g class="gcr-rise">
        <use href="#__scene__-bread" fill="url(#__scene__-loaf)" stroke="#702411" stroke-width="5"/>
        <use href="#__scene__-bread" class="gcr-brown" fill="#e35812"/>
        <path stroke="#fbd890" opacity=".7" stroke-width="3" fill="none" d="M-131-32Q-102-117-7-119Q91-119 125-49M-126-16Q-103-104-9-108Q90-110 123-30"/>
        ${flour}
        <!-- Wheat ear scored into the crust -->
        <g class="gcr-score">
          <path fill="#a1390f" d="M-12 0Q-30-52 14-112Q-20-40-12 0"/>
          ${[[-14,-16,1.15],[-12,-54,.97],[0,-83,.65]].map(([x,y,s])=>`
            <use href="#__scene__-cut" transform="translate(${x} ${y}) rotate(-5) scale(${s})"/>
            <use href="#__scene__-cut" transform="translate(${x+5} ${y-2}) rotate(7) scale(${-s} ${s * .87})"/>`).join('')}
          <path fill="#b74a17" d="M-89-14Q-97-49-63-88Q-80-36-89-14M71-10Q78-49 49-90Q94-52 71-10"/>
        </g>
        ${[-57,0,59].map((x,i)=>`
          <g transform="translate(${x} ${i===1 ? -139 : -122})">
            <path class="gcr-steam" fill="none" stroke="#fff2c2" stroke-width="6" stroke-linecap="round"
              style="animation-delay:-${i * .8}s" d="M0 0C-27-20 23-25 2-48"/>
          </g>`).join('')}
      </g>
    </g>
  </g>
</svg>`;
