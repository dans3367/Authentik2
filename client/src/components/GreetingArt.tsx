export function GreetingArt() {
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
        <path d="M35 2v5m0 50v5M5 32h5m50 0h6M14 11l4 4m34 34 4 4M14 53l4-4m34-34 4-4" />
      </g>
      <g transform="rotate(12 35 32)" stroke="#14151c">
        <circle cx="35" cy="32" r="20" fill="#ffdc62" />
        <path d="M29 27v3m12-3v3m-12 7q6 8 12 0" strokeWidth="3" />
        <path d="M22 35h2m22 0h2" stroke="#ff907f" strokeWidth="4" />
      </g>
    </svg>
  );
}
