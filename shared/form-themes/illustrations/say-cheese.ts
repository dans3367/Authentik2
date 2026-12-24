const stars = [[71,62,1], [157,91,.55], [119,235,.85], [573,64,.94], [635,128,.62], [584,259,.8]];

export const sayCheese = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-lens" x2=".8" y2="1">
      <stop stop-color="#182344"/><stop offset=".5" stop-color="#5b559c"/><stop offset="1" stop-color="#10162f"/>
    </linearGradient>
    <linearGradient id="__scene__-rim" x2=".4" y2="1">
      <stop stop-color="#fff"/><stop offset=".38" stop-color="#d4eff0"/><stop offset="1" stop-color="#7ca1bb"/>
    </linearGradient>
    <path id="__scene__-star" d="M0-28Q4-4 22 0Q4 4 0 28Q-4 4-22 0Q-4-4 0-28Z"/>
  </defs>
  ${stars.map(([x,y,s],i)=>`
    <g transform="translate(${x} ${y}) scale(${s})">
      <use class="sc-twinkle" style="animation-delay:-${i * .6}s" href="#__scene__-star" fill="#fffde1" stroke="#674696" stroke-width="3"/>
    </g>`).join('')}
  <ellipse cx="356" cy="268" rx="178" ry="16" fill="#5a358a" opacity=".24"/>
  <g transform="translate(360 164)">
    <!-- The print starts completely concealed by the camera body. -->
    <g class="sc-print" data-effect>
      <rect x="-85" y="-96" width="170" height="198" rx="6" fill="#633b80" opacity=".23"/>
      <rect x="-85" y="-101" width="170" height="198" rx="6" fill="#fffef8" stroke="#322550" stroke-width="4"/>
      <rect x="-73" y="-89" width="146" height="148" fill="#4f4679"/>
      <g class="sc-develop">
        <path fill="#ffe1eb" d="M-73-89H73V59H-73Z"/>
        <path fill="#ed385d" d="M0 36C-9 27-56-3-56-33C-56-65-19-75 0-49C19-75 56-65 56-33C56-3 9 27 0 36Z"/>
      </g>
    </g>
    <g class="sc-camera">
      <g stroke="#282244" stroke-width="6" stroke-linejoin="round">
        <rect class="sc-button" x="-121" y="-113" width="44" height="29" rx="8" fill="#ff596f"/>
        <rect x="74" y="-109" width="47" height="24" rx="6" fill="#62597d"/>
        <rect x="-151" y="-93" width="302" height="196" rx="28" fill="#21959a"/>
        <rect x="-151" y="-96" width="302" height="185" rx="26" fill="#71e1ce"/>
        <path fill="#fff6df" d="M-151-28V-70Q-151-96-125-96H125Q151-96 151-70V-28Z"/>
        <path d="M-141 22V-42" stroke="#fff" opacity=".63" stroke-linecap="round"/>
        <rect x="-129" y="-80" width="63" height="36" rx="7" fill="#d2ddec" stroke-width="4"/>
        <path stroke="#fff" stroke-width="4" d="M-119-73V-51M-108-73V-51M-97-73V-51M-86-73V-51M-75-73V-51"/>
        <rect x="75" y="-80" width="51" height="36" rx="7" fill="#463c6a" stroke-width="4"/>
        <path fill="none" stroke="#9892cb" stroke-linecap="round" d="M85-59V-70H102"/>
        <circle cx="-109" cy="9" r="19" fill="#ff5e69" stroke-width="5"/>
        <path d="M-118 9Q-117 1-109 0" stroke="#ffdb9d" stroke-width="4" stroke-linecap="round" fill="none"/>
      </g>
      ${['#ff6477','#ff9c52','#ffdc66','#7f64d5'].map((c,i)=>`
        <path fill="${c}" d="M${82+i*11}-25h11V86h-11Z"/>`).join('')}
      <circle class="sc-light" cx="49" cy="-66" r="6" fill="#ff5264"/>
      <g transform="translate(-4 9)">
        <circle cy="6" r="76" fill="#155b75" opacity=".6"/>
        <circle r="76" fill="url(#__scene__-rim)" stroke="#292441" stroke-width="6"/>
        <circle r="62" fill="#1f1939" stroke="#574f78" stroke-width="5"/>
        <circle r="49" fill="url(#__scene__-lens)" stroke="#837ebd" stroke-width="3"/>
        <circle class="sc-iris" r="29" fill="#100e2a"/>
        <path d="M-37-13Q-31-33-11-37" fill="none" stroke="#94d6ff" stroke-width="6" stroke-linecap="round"/>
        <circle cx="-14" cy="-12" r="11" fill="#fff"/><circle cx="13" cy="15" r="5" fill="#b3c8ff"/>
      </g>
      <g transform="translate(-98 -62)">
        <use href="#__scene__-star" class="sc-flash" fill="#fffef0"/>
      </g>
    </g>
  </g>
</svg>`;
