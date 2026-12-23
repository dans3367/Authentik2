// Draw one side of the bar and arms, then mirror it around the lifter.
const sides = (art: string) => [-1, 1].map(side =>
  `<g transform="scale(${side} 1)">${art}</g>`).join('');

const upperArm = `
  <g transform="translate(62 223)">
    <g class="ppw-arm">
      <path fill="#fa8021" d="M-9-27C19-51 50-41 70-30Q122-36 128 0C129 29 99 33 72 28C39 46-1 37-9 27Z"/>
      <path fill="#ffb637" stroke="none" d="M0-23Q24-47 59-28Q23-29 12-3Q12 15 36 28Q9 30 0 24Z"/>
      <path fill="#411d2a" stroke="none" d="M26-36L49-11L40-36ZM51-33L65-16L61-30Z"/>
      <path fill="none" stroke-width="4" d="M44 33Q68 29 71 17"/>
    </g>
  </g>`;

const forearm = `
  <g transform="translate(151 0)">
    <g class="ppw-forearm">
      <path fill="#ff9627" d="M0-21Q84-44 104-12Q113 18 86 25Q57 36 0 21Z"/>
      <path fill="#ffbf43" stroke="none" d="M46-22Q82-27 93-12L54-7Z"/>
      <path fill="#271932" stroke="none" d="M59-26L70-5L74-26Z"/>
      <rect x="16" y="-28" width="32" height="56" rx="7" fill="#2839b6"/>
      <path fill="#caff3e" stroke="none" d="M24-25H34V25H24Z"/>
    </g>
  </g>`;

const plate = `
  <path fill="#cad7ef" d="M186-13H290Q298-13 298 0T290 13H186Z"/>
  <rect x="191" y="-57" width="49" height="114" rx="14" fill="#192245"/>
  <rect x="210" y="-57" width="33" height="114" rx="14" fill="#334577"/>
  <rect x="242" y="-43" width="29" height="86" rx="11" fill="#23315e"/>
  <path fill="#ccff3c" stroke="none" d="M218-48Q226-53 232-48V48Q226 52 218 48ZM252-35H261V35H252Z"/>
  <path stroke="#7b9ae5" stroke-width="5" d="M201-41V-18M281-4H290"/>
  <path stroke="#0d1228" stroke-width="4" d="M217-6H234M217 6H234M251 0H262"/>`;

const paw = `
  <g transform="translate(151 0)">
    <path fill="#f87a1b" d="M-28 10Q-35-26-11-27H9Q35-27 29 10Q26 23 0 22T-28 10Z"/>
    <path fill="#ffb43b" stroke-width="4" d="M-28 1Q-34-27-12-23Q0-35 12-23Q35-25 28 3Q25 14 11 9Q0 18-12 9Q-25 15-28 1Z"/>
    <path fill="none" stroke-width="4" d="M-12 10L-13-5M11 10L12-5"/>
  </g>`;

export const powerPaws = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <g transform="translate(360 0)" stroke="#0d1228" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
    ${sides(upperArm)}
    <!-- Singlet -->
    <path fill="#ff8d20" d="M-89 322L-80 208Q0 163 80 208L89 322Z"/>
    <path fill="#141d42" d="M-89 317L-91 280Q-66 231-75 206L-49 194Q0 261 49 194L75 206Q66 242 91 280L89 317Z"/>
    ${sides(`
      <path stroke="#506bf5" fill="none" stroke-width="7" d="M56 210Q74 266 7 268M79 304L66 272"/>
      <path fill="#c7ff37" stroke="none" d="M77 281L84 306H74L66 286Z"/>`)}
    <path fill="#caff35" stroke="none" d="M-2 245H27L6 272H24L-18 311L-6 283H-24Z"/>

    <g transform="translate(0 145)">
      <g class="ppw-head">
        <path fill="#ff9628" d="M-75-4L-80-64Q-81-77-69-73L-31-54Q0-62 31-54L69-73Q81-77 80-64L75-4L88 18L76 20L84 31L68 34Q52 64 0 65Q-52 64-68 34L-84 31L-76 20L-88 18Z"/>
        ${sides(`
          <path fill="#fa5961" stroke-width="4" d="M45-46L69-60L66-30Z"/>
          <path fill="#592532" stroke="none" d="M76-6L52 4L80 6ZM75 17L50 17L70 28Z"/>
          <path stroke-width="4" fill="#fff1c8" d="M-1 12Q13 5 27 16Q55 42 72 30Q52 65-1 63"/>
          <g transform="translate(30 3)">
            <g class="ppw-eye">
              <ellipse fill="#101429" stroke="none" rx="9" ry="12"/>
              <circle fill="white" stroke="none" cx="-3" cy="-4" r="3"/>
            </g>
          </g>
          <path fill="none" d="M14-6L41-17M59 24L97 14M58 33L94 41"/>`)}
        <path fill="#fff1c8" stroke="none" d="M-6 14H6V61H-6Z"/>
        <path fill="#201729" stroke-width="4" d="M-9 13Q0 9 9 13Q0 25-9 13Z"/>
        <path fill="none" stroke-width="4.5" d="M-18 25Q-11 36 0 24Q11 36 18 25"/>
        <path fill="#1c2347" d="M-80-43Q0-64 80-43L81-16Q0-36-81-16Z"/>
        <path fill="none" stroke="#caff3e" stroke-width="9" d="M-76-30Q0-49 76-30"/>
        <path fill="#caff3e" stroke-width="4" d="M-4-60H15L6-45H15L-11-19L-6-37H-15Z"/>
      </g>
    </g>
    ${sides(`
      <g transform="translate(111 89)">
        <path class="ppw-bolt" stroke-width="4" fill="#caff3e" d="M0 0L8-44H34L16-18H35L-4 22L5 0Z"/>
      </g>
      <g transform="translate(90 129)">
        <path class="ppw-sweat" stroke="none" fill="#9bfaff" d="M0 0Q14-18 20-10Q25 0 0 0M0 9Q26 3 23 15Q20 21 0 9"/>
      </g>`)}
    <g transform="translate(0 223)">
      <g class="ppw-bar" data-effect>
        ${sides(forearm)}
        <rect x="-204" y="-10" width="408" height="20" rx="6" fill="#98aadb"/>
        <path stroke="#f5f9ff" stroke-width="4" d="M-183-4H183"/>
        ${sides(plate + paw)}
      </g>
    </g>
  </g>
</svg>`;
