const stars = Array.from({ length: 51 }, (_, i) => `
  <g transform="translate(${(i * 193 + 36) % 720} ${(i * i * 37 + 9 * i) % 114 + 5})">
    ${i % 5 ? '<circle r="1.35"/>' : '<path class="ae-star" style="animation-delay:-' + i * .31 + 's" d="M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9"/>'}
  </g>`).join('');

// The two wheel sizes make ten and sixteen turns over the same journey.
const wheels = [158, 191, 255, 288, 347, 393, 439, 485, 530].map(x => {
  const small = x < 300 || x === 530;
  return `
    <g transform="translate(${x} ${small ? 222.5 : 215}) scale(${small ? .625 : 1})">
      <use href="#__scene__-wheel" class="${small ? 'ae-small' : 'ae-large'}"/>
    </g>`;
}).join('');

const windows = Array.from({ length: 6 }, (_, i) => `
  <g transform="translate(${146 + i * 27} 159)">
    <rect width="21" height="26" rx="4" fill="url(#__scene__-light)" stroke="#e89a4f" stroke-width="2"/>
    <path fill="#75374a" d="M0 0H5L3 14 6 26H0ZM21 0H17L18 13 16 26H21Z"/>
    <path stroke="#ae5c3e" stroke-width="1.5" d="M0 8H21"/>
  </g>`).join('');

const steam = Array.from({ length: 8 }, (_, i) => `
  <g class="ae-steam" style="animation-delay:-${i * .45}s">
    <circle r="13"/><circle cx="-13" cy="-5" r="10"/><circle cx="7" cy="-10" r="9"/>
  </g>`).join('');

export const auroraExpress = `<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-sky" x2="0" y2="1">
      <stop stop-color="#4ec9ff" stop-opacity="0"/><stop offset=".53" stop-color="#24ffd3" stop-opacity=".35"/>
      <stop offset=".96" stop-color="#6effbd"/><stop offset="1" stop-color="#b6ffdc" stop-opacity=".18"/>
    </linearGradient>
    <linearGradient id="__scene__-rays" x2=".95" y2="0" spreadMethod="reflect" gradientUnits="userSpaceOnUse" gradientTransform="scale(36) skewX(-15)">
      <stop stop-color="#8affd3" stop-opacity=".03"/><stop offset=".55" stop-color="#8affd3" stop-opacity=".16"/>
      <stop offset=".68" stop-color="#70ffcd" stop-opacity=".32"/><stop offset="1" stop-color="#82ffda" stop-opacity=".08"/>
    </linearGradient>
    <linearGradient id="__scene__-light" x2=".16" y2="1">
      <stop stop-color="#fffcd2"/><stop offset=".72" stop-color="#ffcb5f"/><stop offset="1" stop-color="#ff8940"/>
    </linearGradient>
    <linearGradient id="__scene__-red" x2="0" y2="1">
      <stop stop-color="#ff9160"/><stop offset=".22" stop-color="#ff473a"/><stop offset=".66" stop-color="#c91f38"/><stop offset="1" stop-color="#6d163d"/>
    </linearGradient>
    <linearGradient id="__scene__-beam">
      <stop stop-color="#fff6a8" stop-opacity=".94"/><stop offset="1" stop-color="#ffdf80" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="__scene__-glow">
      <stop stop-color="#fffde9"/><stop offset=".26" stop-color="#ffcf4c" stop-opacity=".8"/><stop offset="1" stop-color="#ff9933" stop-opacity="0"/>
    </radialGradient>
    <g id="__scene__-wheel">
      <circle r="19" stroke="#0d102d" stroke-width="3" fill="#a62a42"/>
      <circle r="16" stroke="#ffb050" stroke-width="2" fill="#261536"/>
      <path stroke="#e54b37" stroke-width="4" d="M-15 0H15M0-15V15M-11-11L11 11M-11 11L11-11"/>
      <circle r="6.5" fill="#ffb04d"/><circle r="3" fill="#7a2335"/>
    </g>
    <path id="__scene__-pine" d="M0 0L-7 19-3 17-11 32-6 30-14 46-7 42-17 59-2 55V64H2V55L17 59 7 42 14 46 6 30 11 32 3 17 7 19Z"/>
  </defs>
  <g class="ae-curtain" fill="url(#__scene__-sky)">
    <path id="__scene__-band" class="ae-ribbon" d="M-110-40H823V17C630 115 541-27 382 67S110 4-110 69Z"/>
    <use href="#__scene__-band" fill="url(#__scene__-rays)"/>
    <path class="ae-ribbon" style="animation-delay:-4s" opacity=".54" d="M-110-60H823V58C616 2 548 54 375 91S160-1-110 62Z"/>
    <path fill="none" stroke="#adfff2" stroke-width="2" opacity=".45" d="M-110 69C110 4 223 161 382 67S630 115 823 17"/>
  </g>
  <g fill="#fffbd3">${stars}</g>
  <g class="ae-train" data-effect>
    <g transform="translate(482 95)" fill="#e0edff">${steam}</g>
    <g class="ae-coach">
      <!-- Glass observation car and luggage rack. -->
      <path fill="#161e44" d="M132 198H540V219H132Z"/>
      <rect x="136" y="145" width="174" height="66" rx="6" fill="#126076" stroke="#101830" stroke-width="3"/>
      <path fill="#7ae9ee" stroke="#23304b" stroke-width="4" d="M135 147Q140 125 158 125H288Q306 125 311 147Z"/>
      <path fill="#d2ffff" d="M143 140Q148 127 159 127H287L274 131H166Z"/>
      <path stroke="#184061" stroke-width="5" d="M164 146V125M190 146V125M217 146V125M244 146V125M271 146V125M294 146L291 126"/>
      <rect x="128" y="143" width="190" height="9" rx="4" fill="#13344e" stroke="#ffb849" stroke-width="2.5"/>
      ${windows}
      <path stroke="#ffbd57" stroke-width="3" d="M136 191H310M136 207H310"/>
      <path fill="#bf2436" d="M138 193H308V205H138Z"/>
      <path fill="#ffdd89" d="M163 199L210 197 222 193 233 197 284 199 233 201 222 205 210 201Z"/>
      <!-- Cab, brass whistle and flared smokestack. -->
      <rect x="324" y="107" width="82" height="98" rx="6" fill="url(#__scene__-red)" stroke="#461635" stroke-width="3"/>
      <path fill="#17203b" stroke="#ffbc55" stroke-width="3" d="M335 172V139Q335 124 348 124H381Q394 124 394 139V172Z"/>
      <path fill="#1d3251" stroke="#10132d" stroke-width="3" d="M311 114Q322 93 344 93H390Q408 93 418 114Z"/>
      <path stroke="#bcffff" stroke-width="5" stroke-linecap="round" fill="none" d="M316 107Q324 95 344 95H390Q403 95 411 105"/>
      <rect x="308" y="111" width="114" height="8" rx="4" fill="#ffbc4e"/>
      <path fill="#ffb735" stroke="#742644" stroke-width="2" d="M413 150V134Q413 119 427 119T441 134V150Z"/>
      <path fill="#272341" stroke="#10132d" stroke-width="3" d="M470 150V121L462 104H502L494 121V150Z"/>
      <path d="M464 106H500M470 124H494M470 139H494" stroke="#ffb94e" stroke-width="5"/>
      <rect x="458" y="94" width="48" height="10" rx="4" fill="url(#__scene__-red)" stroke="#301638" stroke-width="2"/>
      <rect x="398" y="143" width="126" height="57" rx="14" fill="url(#__scene__-red)" stroke="#511438" stroke-width="3"/>
      <path stroke="#ffde72" stroke-width="5" d="M412 143V199M449 143V199M491 143V199"/>
      <path fill="#101937" d="M506 140H524Q541 140 541 171T524 202H506Z"/>
      <path stroke="#ff9844" stroke-width="3" d="M512 142V199"/>
      <path fill="#f54432" stroke="#581739" stroke-width="3" d="M536 205L562 231H542L529 205Z"/>
      <path stroke="#ffce59" stroke-width="3" d="M545 215L535 219M552 222L541 226"/>
      <path fill="#ffb33e" d="M321 182H496V187H321ZM316 198H547V206H316Z"/>
      <!-- Red panda leaning out of the cab. -->
      <g class="ae-panda" transform-origin="363 169">
        <path fill="#ee6033" stroke="#512039" stroke-width="2" d="M342 150L339 126Q350 125 355 135Q364 131 373 135Q380 124 389 126L386 150C396 179 332 179 342 150Z"/>
        <path fill="#461b34" d="M343 130L351 136 345 141ZM384 130L378 136 384 141Z"/>
        <path fill="#fff4c7" d="M340 149Q348 143 354 156Q364 148 374 156Q379 143 388 149Q384 167 364 166Q345 166 340 149"/>
        <path fill="#692337" d="M347 160Q349 143 357 147L355 154ZM381 160Q379 143 371 147L373 154Z"/>
        <path stroke="#fff2ca" stroke-width="4" stroke-linecap="round" d="M351 144l4-2m18 0 4 2"/>
        <g fill="#21182f"><circle cx="354" cy="150" r="3"/><circle cx="374" cy="150" r="3"/><ellipse cx="364" cy="156" rx="3.7" ry="2.6"/></g>
        <path fill="#164069" stroke="#101932" stroke-width="2" d="M351 134Q341 123 363 123T377 134Z"/>
        <path stroke="#ffcf5a" stroke-width="3.5" d="M351 134H378M364 126V131"/>
      </g>
      <path stroke="#ffd260" stroke-width="5" d="M332 171H397"/>
      <g fill="#512238"><rect x="344" y="163" width="12" height="12" rx="5"/><rect x="373" y="163" width="12" height="12" rx="5"/></g>
      <path class="ae-beam" fill="url(#__scene__-beam)" d="M539 162L714 124V220L539 175Z"/>
      <circle cx="539" cy="168" r="13" fill="#fff8c3" stroke="#ffab41" stroke-width="4"/>
      <circle class="ae-lamp" cx="539" cy="168" r="49" fill="url(#__scene__-glow)"/>
    </g>
    ${wheels}
    <g class="ae-rod">
      <path d="M347 215H485" stroke="#522036" stroke-linecap="round" stroke-width="10"/>
      <path d="M347 215H485" stroke="#ffc769" stroke-linecap="round" stroke-width="5"/>
      <path stroke="#7a2340" stroke-width="4" stroke-linecap="round" d="M347 215h.1M393 215h.1M439 215h.1M485 215h.1"/>
    </g>
  </g>
  <g fill="#091633">
    ${[[5,165,2.3],[49,206,1.6],[79,246,1.15],[130,258,1],[560,269,.8],[605,248,1.1],[660,219,1.6],[707,163,2.6]].map(([x,y,s]) =>
      `<use href="#__scene__-pine" transform="translate(${x} ${y}) scale(${s})"/>`).join('')}
  </g>
  <g fill="#ecffff">
    ${Array.from({ length: 29 }, (_, i) => `<circle class="ae-snow" cx="${(i * 103 + 55) % 744}" cy="${(i * 53) % 312}" r="${1 + i % 4 * .52}" style="animation-delay:-${i * 1.17}s"/>`).join('')}
  </g>
</svg>`;
