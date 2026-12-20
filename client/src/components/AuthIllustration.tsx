export function AuthIllustration() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 480 340"
      fill="none"
      stroke="#14151c"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="236" cy="312" rx="123" ry="10" fill="currentColor" stroke="none" opacity=".1" />

      {/* Paper plane and flight path */}
      <path
        d="M337 209c88 6 114-64 77-62-35 2-11 64 30 22 25-26 6-64-41-82"
        stroke="currentColor"
        strokeWidth="3"
        strokeDasharray="7 10"
      />
      <g transform="rotate(9 399 57)">
        <path fill="#a2cbff" d="m347 59 96-44-22 85-34-25-14 11-1-22z" />
        <path fill="#ecf6ff" d="m347 59 96-44-71 49z" />
        <path fill="#689bea" d="m373 86 8-16 62-55-71 49z" />
        <path d="m381 70 6 5" />
      </g>

      {/* Open envelope */}
      <g transform="rotate(-8 230 185)">
        <path
          fill="#f2ac45"
          d="M110 150 215 60q15-13 30 0l105 90v119q0 15-15 15H125q-15 0-15-15z"
        />
        <rect x="135" y="75" width="190" height="172" rx="15" fill="#fffdf6" />
        <path d="M207 111v7m46-7v7m-34 9q11 14 22 0" strokeWidth="6" />
        <path d="M194 130h6m60 0h6" stroke="#ff9b9e" strokeWidth="9" />
        <path d="M169 158h122m-108 17h94" stroke="#c5bddf" strokeWidth="7" />
        <path
          fill="#ffdc67"
          d="m110 150 120 77 120-77v119q0 15-15 15H125q-15 0-15-15z"
        />
        <path d="m115 280 102-72q13-9 26 0l102 72" fill="#ffe88d" />
        <path d="M115 280q4 4 10 4h210q7 0 10-4" fill="#ffe88d" />
      </g>

      {/* Reactions */}
      <g transform="rotate(-12 81 112)">
        <path
          fill="#ffaccb"
          d="M64 70h37a29 29 0 0 1 29 29v14q0 21-20 28l2 20-26-19H64a29 29 0 0 1-29-29V99a29 29 0 0 1 29-29Z"
        />
        <path
          d="M82 124C42 100 72 81 82 98c11-17 40 2 0 26Z"
          fill="#fff9ef"
          strokeWidth="3.5"
        />
      </g>
      <g transform="rotate(7 343 248)">
        <circle cx="343" cy="248" r="42" fill="#a3edbd" />
        <path d="m325 248 12 12 25-27" strokeWidth="8" />
      </g>

      <path fill="#ffdc67" d="M293 12q2 17 17 19-15 2-17 19-2-17-17-19 15-2 17-19Z" />
      <path fill="#fffdf6" d="M49 213q3 20 20 23-17 3-20 23-3-20-20-23 17-3 20-23Z" />
      <path
        stroke="currentColor"
        strokeWidth="3.5"
        d="M65 187h14m-7-7v14m315-75h14m-7-7v14m16 124 15-1m-18 18 11 6m-22 7 7 11M97 36l-6-12m19 8 3-12"
      />
    </svg>
  );
}
