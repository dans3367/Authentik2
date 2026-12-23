/** The landscape is the gallery banner. This layer shares its viewBox so the
 * pilot, flight path and clouds stay aligned as the form changes width. */
export const foxPost = `<svg viewBox="0 0 720 312" aria-hidden="true" class="tf-motion-art">
  <g class="fp-clouds" fill="#fff5d6">
    <path d="M26 57l38-3q15-18 34-11 11-25 41-21 20 2 28 20 15-7 31 9l55 3-92 4zM87 64l76-2-9 3z"/>
    <path d="M490 78l32-3q5-11 22-9 9-18 28-13 12 2 17 12 13-3 22 7l45 4zm46 7 47-2 17 2z"/>
    <path fill="#ffda97" d="M57 56l31-4q8-8 21-5 25-23 45-2 18-1 28 8zm477 20q11-6 19-4 7-10 24-4l13 7z"/>
  </g>
  <g class="fp-birds" fill="#103f4b">
    <path d="M484 47q12-1 19 7 4-12 19-15-14 6-18 21-6-9-20-13m42-17q6 0 10 4 3-6 10-7-6 3-9 10-4-5-11-7m26 12q11-3 17 3 5-8 15-8-10 3-14 12-7-7-18-7"/>
  </g>
  <path class="fp-trail" d="M-8 119C95 173 212 80 164 67S131 209 275 195" fill="none" stroke="#fff8db" stroke-width="2.5" stroke-dasharray="7 9" stroke-linecap="round"/>
  <g fill="#fffbd6">
    ${[[48, 34, .6], [202, 90, 1], [268, 42, .72], [318, 66, .48], [465, 90, .68], [575, 110, 1], [643, 58, .65], [485, 198, .62], [294, 236, .7], [386, 274, .65]].map(([x, y, size], i) => `
      <g transform="translate(${x} ${y}) scale(${size})">
        <path class="fp-spark" style="animation-delay: ${-i * .77}s" d="M0-12Q1-1 9 0 1 1 0 12-1 1-9 0-1-1 0-12"/>
      </g>`).join('')}
  </g>
  <g class="fp-flight" data-effect>
    <g class="fp-glide">
      <!-- Far wing and the darker underside of the fold. -->
      <path fill="#fff7d8" stroke="#ca7935" stroke-width="1" d="M177 131l377-10-231 62z"/>
      <path fill="#f7c67a" d="M177 131l146 52 231-62-245 49z"/>
      <path fill="#317786" d="M323 182l231-61-207 128z"/>
      <path fill="#123d53" d="M347 249l22-72 185-56z"/>
      <path fill="#f45528" d="M212 130l35 26 16 6-36-32zm24 0 36 35 8 3-37-38z"/>
      <!-- Tail, haunches and bib. -->
      <g class="fp-tail">
        <path fill="#db4019" d="M345 173c-44 15-100-12-105-56l-5 4q4-23-15-45c42-4 61 10 71 33l3-7c8 34 19 43 51 43z"/>
        <path fill="#ff8925" d="M322 151c-52-1-62-51-102-75 42-4 61 10 71 33l3-7q7 35 28 49"/>
        <path fill="#fff0bc" d="M220 76q30-3 51 9l-15 1 13 8-15 1 6 9-13-3-7 16-5 4q4-23-15-45"/>
        <path fill="#ffa433" d="M272 104l12 16-4-11zm-17 16 13 15-11-7z"/>
      </g>
      <path fill="#f4671c" d="M289 162q11-40 66-50l28 10 20 47-72 15z"/>
      <path fill="#ce3516" d="M289 162q10-25 40-33-17 17-12 30 5-18 24-12l19 25-29 12z"/>
      <path fill="#ffe5a1" d="M357 121q-3 19 10 31l-1-8q15 22 42 20l-23-48z"/>
      <!-- Ears and face. -->
      <path fill="#b93917" d="M373 81q14-25 28-32 5 15-1 43z"/>
      <path fill="#572926" d="M389 77l10-22-2 26z"/>
      <path fill="#ff8520" d="M332 103l8-16q-11-30-6-48 20 4 37 30 24-3 34 17l25 5q-12 37-65 38l-36-15 9-2-12-6z"/>
      <path fill="#f45b18" d="M335 43l32 30-13 21 3 20 26 12-18 3-36-15 9-2-12-6 6-3 8-16z"/>
      <path fill="#562824" d="M337 46q14 9 22 28l-14 12q-9-20-8-40"/>
      <path fill="#ffa047" d="M344 78l1-11 9 11-9 8z"/>
      <path fill="#ffefbf" d="M328 114l9-2-11-6q21-17 49 0 12 2 21-5 11-9 33-10-12 37-65 38z"/>
      <path fill="#122e36" d="M421 90q6-4 11 0 0 7-6 10-5-4-5-10"/>
      <path d="M381 93q5-9 12-2m6 17q7 2 12-4" fill="none" stroke="#352421" stroke-width="3" stroke-linecap="round"/>
      <path d="M365 96l-3 4m9-3-3 5m8-4-2 4" stroke="#d83b18" stroke-width="2" stroke-linecap="round"/>
      <!-- A pair of independently fluttering scarf ends. -->
      <g fill="#dd231d">
        <path class="fp-ribbon" d="M345 124c-31-10-31-59-81-65l15 12-19 2c49 2 40 51 85 60z"/>
        <path fill="#fb3e1b" class="fp-scarf" d="M345 123c-33 8-41-51-92-35l15 5-14 9c40-14 50 41 91 32z"/>
        <path fill="#ff4822" d="M337 115q24 11 51-1l3 13q-29 16-57 2z"/>
        <path d="M334 127q23 8 57-4v8q-32 18-55 2z"/>
      </g>
      <path fill="#f7521b" d="M339 138l12 5 17 24-23 4z"/>
      <!-- Near wing, stripes and paws hooked over its leading edge. -->
      <path fill="#fffdf0" stroke="#2f6262" stroke-width="1.4" stroke-linejoin="round" d="M240 201l314-80-164 103z"/>
      <path fill="#b1d7d3" d="M240 201l153 13 161-93-164 103z"/>
      <path fill="#ed4525" d="M281 191l18-5 52 32-24-4zm30-8 8-2 56 40-12-2z"/>
      <path fill="#3a2524" d="M349 177q-6-16 5-19 11-1 12 14 0 11-10 12-5 0-7-7m40-11q-5-16 4-17 10-2 12 12 1 10-9 11-5 0-7-6"/>
      <path d="M354 178l1 5m5-7 1 5m33-15 1 5m4-7 1 5" fill="none" stroke="#b85c36" stroke-width="1.5"/>
    </g>
  </g>
</svg>`;
