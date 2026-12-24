const cloud = '<path fill="#fffef1" d="M-86 0Q-79-16-54-12Q-51-30-26-24C-16-64 43-59 43-21Q59-27 70-9Q89-12 94 0Z"/>';

export const islandHopper = `
<svg class="tf-motion-art" viewBox="0 0 720 312" aria-hidden="true">
  <g transform="translate(215 76) scale(.85)"><g class="ih-cloud">${cloud}</g></g>
  <g transform="translate(578 94) scale(.64)"><g class="ih-cloud" style="animation-delay:-7s">${cloud}</g></g>
  <g fill="none" stroke="#205573" stroke-linecap="round" stroke-width="4">
    <path d="M355 56Q367 56 374 67Q381 53 394 52M405 34Q414 34 418 41Q423 32 432 32"/>
  </g>
  ${Array.from({length:16},(_,i)=>`
    <g transform="translate(${70+i*83%555} ${213+i*39%90})">
      <path class="ih-surf" fill="#ecffff" style="animation-delay:-${i * .63}s" d="M0 0l${i%3*9+23}-3l-8 4Z"/>
    </g>`).join('')}
  <g transform="translate(333 181)">
    <g transform="translate(16 69)">
      <ellipse class="ih-shadow" rx="166" ry="11" fill="#045f78" opacity=".67"/>
    </g>
    <g class="ih-flight" data-effect>
      <g class="ih-bob">
        <g stroke="#15344d" stroke-width="5" stroke-linejoin="round">
          <!-- Paired floats and cross-braces -->
          <path fill="none" d="M-40 13L15 58L75 10M-10 12L-22 55M67 11L79 54"/>
          <path fill="#a8cdd6" d="M-85 38H114L134 32L126 46Q116 55 89 55H14L10 51H-74Z"/>
          <path fill="#fff9db" d="M-104 50H92L123 43Q116 68 80 68H-13L-19 63H-92Z"/>
          <path stroke="#ee5d36" stroke-width="4" fill="none" d="M-91 56H83L111 51"/>
          <!-- High wing, tail and fuselage -->
          <path fill="#e76725" d="M-37-48L83-81L146-78L50-30Z"/>
          <path fill="#ffbd22" d="M-171-24L-185-78Q-186-86-176-86H-151L-107-34L-50-34L-27-59Q-22-65-10-65H43Q54-65 62-56L85-29Q125-26 133-14V12Q123 28 77 28H-16Q-48 28-80 11L-159-8Z"/>
          <path stroke="none" fill="#f55e30" d="M-180-76H-146L-114-39H-169Z"/>
          <path stroke="none" fill="#fff7d6" d="M-155-20L123-2V18Q107 26 78 25H-16Q-45 25-80 8L-152-10Z"/>
          <path stroke="none" fill="#f75134" d="M-150-24L115-11V1L-150-17Z"/>
          <path fill="#ffbd22" d="M-143-29L-211-26Q-219-22-208-17L-147-11L-123-19Z"/>
          <path fill="#144367" d="M-38-31L-18-55H40Q47-55 52-49L70-28Z"/>
          <path stroke="#ffb920" d="M11-57V-28M42-56L53-28"/>
          <path fill="#6bbbd0" stroke="none" d="M-31-34L-16-52H0L-15-34ZM15-41L26-52H35L18-32H15Z"/>
          <path fill="#f65c32" d="M96-29L123-26Q135-24 135-11V13Q135 26 98 28Z"/>
          <path fill="#fff6da" d="M135-9H154V9H135Z"/>
          <path fill="none" d="M-87-69L-27 18L-9-65"/>
          <path fill="#df5625" d="M-117-74H30L-6-61H-98Z"/>
          <path fill="#ffcb37" d="M-109-85H8L36-74H-115Q-131-80-109-85Z"/>
        </g>
        <path fill="#fff8ea" d="M-158-72L-154-63L-144-62L-151-55L-149-46L-158-51L-167-46L-165-55L-172-62L-162-63Z"/>
        <path d="M-109-27H-60M77-21L89-20" stroke="#ffeb90" stroke-width="5" stroke-linecap="round"/>
        <g transform="translate(154 0) rotate(7)">
          <ellipse rx="14" ry="61" fill="#fff" opacity=".25"/>
          <g class="ih-prop">
            <path fill="#193653" d="M0 0C-15-39-6-69 3-59Q11-50 0 0C15 39 6 69-3 59Q-11 50 0 0"/>
            <path stroke="#ffb533" stroke-width="6" d="M-6-49H6M-6 49H6"/>
          </g>
          <circle r="10" fill="#f56538" stroke="#15344d" stroke-width="4"/>
        </g>
      </g>
    </g>
    <g class="ih-wake" fill="#fff" transform="translate(0 65)">
      <path d="M-46 0Q-138 0-177-41Q-175-21-152-12L-193-19Q-183-4-150-2L-224 5H-83Z"/>
      <path d="M56 1Q92-6 97-26L87-3L116-20Q114-5 88 3Z"/>
      <circle cx="-186" cy="-37" r="5"/><circle cx="-150" cy="-28" r="4"/><circle cx="126" cy="-19" r="4"/>
    </g>
  </g>
</svg>`;
