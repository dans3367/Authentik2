// One cycle spans 172 viewBox units. The extra copies keep the screen filled
// as the strip advances by exactly one cycle before looping.
const beat = 'h22q10-18 21 0h12l7 11 9-64 11 89 10-36h15c12 0 12-23 27-23s14 23 29 23h9';
const trace = 'M178 143' + beat.repeat(4);
const heart = 'M293 128C270 76 330 53 360 99C390 53 450 76 427 128C415 151 380 171 360 188C340 171 305 151 293 128Z';
const leads = 'M183 128H209Q216 115 224 128H235L241 141 250 91 259 162 267 128H293M427 128H449L457 146 466 93 475 157 482 128H493Q506 99 519 128H537';

export const kindCare = `<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <defs>
    <linearGradient id="__scene__-case" x2=".32" y2="1">
      <stop stop-color="#fffef1"/><stop offset=".56" stop-color="#effffe"/><stop offset="1" stop-color="#add7df"/>
    </linearGradient>
    <linearGradient id="__scene__-edge" x2="0" y2="1">
      <stop stop-color="#77b5c7"/><stop offset=".82" stop-color="#407a99"/><stop offset="1" stop-color="#225675"/>
    </linearGradient>
    <radialGradient id="__scene__-screen" cx=".44" cy=".46" r=".68">
      <stop stop-color="#15516a"/><stop offset=".66" stop-color="#0d304e"/><stop offset="1" stop-color="#081d36"/>
    </radialGradient>
    <linearGradient id="__scene__-glass" x2=".32" y2="1">
      <stop stop-color="#9dfaff" stop-opacity=".18"/><stop offset="1" stop-color="#ccffff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="__scene__-coral" x2=".25" y2="1">
      <stop stop-color="#ffbb83"/><stop offset=".45" stop-color="#ff726b"/><stop offset="1" stop-color="#ff4972"/>
    </linearGradient>
    <radialGradient id="__scene__-halo">
      <stop stop-color="#ff5469" stop-opacity=".63"/><stop offset="1" stop-color="#ff4b82" stop-opacity="0"/>
    </radialGradient>
    <pattern id="__scene__-grid" x="0" y="3" width="18" height="18" patternUnits="userSpaceOnUse">
      <path d="M18 0H0V18" fill="none" stroke="#52adb5" stroke-width="1.2"/>
    </pattern>
    <clipPath id="__scene__-panel"><rect x="178" y="45" width="364" height="155" rx="17"/></clipPath>
    <path id="__scene__-bird" d="M-15-5Q-4-6 0 1Q5-9 15-8Q5-4 0 6Q-6-3-15-5"/>
    <path id="__scene__-trace" d="${trace}"/>
    <path id="__scene__-spark" d="M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12"/>
  </defs>
  <g fill="#246987" class="kc-birds">
    <use href="#__scene__-bird" transform="translate(86 55) scale(.72)"/>
    <use href="#__scene__-bird" transform="translate(112 44) scale(.48)"/>
    <use href="#__scene__-bird" transform="translate(121 67) scale(.62)"/>
  </g>
  <g stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="361" cy="264" rx="229" ry="13" fill="#944828" opacity=".23"/>
    <ellipse cx="360" cy="264" rx="166" ry="8" fill="#76371f" opacity=".23"/>
    <!-- The housing and both feet stay still as the signal moves. -->
    <g class="kc-monitor">
      <path fill="#153a56" d="M192 244H254V259Q254 265 248 265H198Q192 265 192 259ZM466 244H528V259Q528 265 522 265H472Q466 265 466 259Z"/>
      <rect x="151" y="29" width="418" height="225" rx="34" fill="url(#__scene__-edge)" stroke="#174866" stroke-width="3.5"/>
      <rect x="151" y="21" width="418" height="224" rx="34" fill="url(#__scene__-case)" stroke="#306987" stroke-width="3"/>
      <path fill="none" stroke="#fff" stroke-width="4" d="M158 69V55Q158 28 187 28H528"/>
      <rect x="169" y="37" width="382" height="172" rx="25" fill="#062441" stroke="#6c9ca8" stroke-width="2.5"/>
      <g clip-path="url(#__scene__-panel)">
        <rect x="178" y="45" width="364" height="155" fill="url(#__scene__-screen)"/>
        <rect x="178" y="45" width="364" height="155" fill="url(#__scene__-grid)" opacity=".52"/>
        <path fill="url(#__scene__-glass)" d="M178 45H385L219 200H178ZM407 45H438L274 200H243Z"/>
        <g class="kc-live">
          <g transform="translate(208 66)">
            <g class="kc-beat">
              <circle r="33" fill="url(#__scene__-halo)"/>
              <path fill="url(#__scene__-coral)" d="M0 14C-32-6-10-22 0-9C10-22 32-6 0 14"/>
              <path stroke="#ffe6b4" fill="none" stroke-width="2.4" d="M-11-5Q-10-9-6-9"/>
            </g>
          </g>
          <g class="kc-strip" fill="none" stroke="#41ffbd">
            <use href="#__scene__-trace" stroke-width="19" opacity=".09"/>
            <use href="#__scene__-trace" stroke-width="10" opacity=".22"/>
            <use href="#__scene__-trace" stroke-width="5" stroke="#72ffcf"/>
            <use href="#__scene__-trace" stroke-width="1.6" stroke="#e0fff3"/>
          </g>
        </g>
        <!-- The side leads meet the outline at its widest points. -->
        <g class="kc-pulse" data-effect>
          <g fill="none" stroke="#6effcd">
            <path d="${leads}" stroke-width="15" opacity=".12"/>
            <path d="${leads}" stroke-width="4.5"/>
          </g>
          <g class="kc-bloom">
            <ellipse cx="360" cy="127" rx="105" ry="83" fill="url(#__scene__-halo)"/>
            <path class="kc-outline" d="${heart}" pathLength="1" fill="none" stroke="#ff5075" stroke-width="17" opacity=".25"/>
            <path class="kc-outline" d="${heart}" pathLength="1" fill="none" stroke="url(#__scene__-coral)" stroke-width="8"/>
            <path class="kc-outline" d="${heart}" pathLength="1" fill="none" stroke="#fff1bb" stroke-width="2.6"/>
          </g>
          <g class="kc-stars" fill="#fff5bd">
            <use href="#__scene__-spark" x="272" y="76"/>
            <use href="#__scene__-spark" x="302" y="167"/>
            <use href="#__scene__-spark" x="446" y="82"/>
            <use href="#__scene__-spark" x="418" y="170"/>
          </g>
        </g>
        <path stroke="#95ffe2" stroke-width="4" d="M495 72V69M503 72V65M511 72V61M519 72V57"/>
      </g>
      <!-- Indicator lamp, speaker grille and recessed power switch. -->
      <circle cx="193" cy="225" r="7" fill="#17586a"/>
      <circle class="kc-lamp" cx="193" cy="225" r="4.8" fill="#6dffc1"/>
      <circle cx="216" cy="225" r="4.8" fill="#72a6b6"/>
      <g stroke="#477e91" stroke-width="4">
        ${Array.from({ length: 9 }, (_, i) => `<path d="M${326 + i * 8} 229l4-8"/>`).join('')}
      </g>
      <circle cx="522" cy="226" r="13" fill="#f7fff9" stroke="#6c9fad" stroke-width="2"/>
      <circle cx="522" cy="226" r="11" fill="#097b82"/>
      <path d="M518 222a6 6 0 1 0 8 0M522 219V225" stroke="#effffa" stroke-width="2.3" fill="none"/>
    </g>
  </g>
</svg>`;
