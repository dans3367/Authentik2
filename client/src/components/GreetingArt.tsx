export function GreetingArt({ evening }: { evening: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 76 64"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.5"
    >
      <g stroke="currentColor">
        {evening ? (
          <path d="M53 3v14m-7-7h14m7 10v7m-4-3h8M9 44v9m-5-4h10" />
        ) : (
          <path d="M35 2v5m0 50v5M5 32h5m50 0h6M14 11l4 4m34 34 4 4M14 53l4-4m34-34 4-4" />
        )}
      </g>
      <g transform="rotate(12 35 32)" stroke="#14151c">
        {evening ? (
          <path fill="#d7baff" d="M30 7a25 25 0 1 0 30 31A27 27 0 0 1 30 7Z" />
        ) : (
          <circle cx="35" cy="32" r="20" fill="#ffdc62" />
        )}
        <g transform={evening ? "translate(-5 8)" : undefined}>
          <path d="M29 27v3m12-3v3m-12 7q6 8 12 0" strokeWidth="3" />
          <path d="M22 35h2m22 0h2" stroke="#ff907f" strokeWidth="4" />
        </g>
      </g>
    </svg>
  );
}
