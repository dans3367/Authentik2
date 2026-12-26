const logos = {
  // A slanted outline envelope whose top, long fold and bottom are a single Z line.
  // Drawn heavier than the other logo, so it needs a slightly wider frame.
  line: {
    viewBox: "-4 0 333 96",
    symbolViewBox: "-4 -4 104 104",
    lettersX: 129,
    lettersWeight: 20,
    symbol: (
      <g transform="translate(13.7 6.24) scale(.87) skewX(-10)" fill="none" stroke="currentColor">
        <path strokeWidth="12.5" d="M6 62V28A11 11 0 0 1 17 17H84L12 79H79A11 11 0 0 0 90 68V34" />
        <path strokeWidth="11" d="M12 20L48 50" />
      </g>
    ),
  },
  // A solid envelope whose top edge, long fold and bottom edge trace a Z.
  message: {
    viewBox: "0 0 325 96",
    symbolViewBox: "0 0 96 96",
    lettersX: 126.3,
    lettersWeight: 15,
    symbol: (
      <path d="M12 15H84A11 11 0 0 1 89.67 16.57L48 43.82L6.33 16.57A11 11 0 0 1 12 15ZM1.77 21.96L41.61 48L1.77 74.04A11 11 0 0 1 1 70V26A11 11 0 0 1 1.77 21.96ZM94.23 21.96A11 11 0 0 1 95 26V70A11 11 0 0 1 84 81H12A11 11 0 0 1 6.33 79.43Z" />
    ),
  },
};

/** A symbol with the ZIPP wordmark. Takes its colour from the surrounding text. */
export function ZippLogo({ symbol, className }: { symbol: keyof typeof logos; className?: string }) {
  const logo = logos[symbol];
  return (
    <svg viewBox={logo.viewBox} fill="currentColor" role="img" aria-label="ZIPP" className={className}>
      {logo.symbol}
      <path
        transform={`translate(${logo.lettersX} 19.2) scale(.576) skewX(-10)`}
        fill="none"
        stroke="currentColor"
        strokeWidth={logo.lettersWeight}
        d="M8 17.5H88L12 82.5H98M136 10V90M174 90V56H222A19.25 19.25 0 0 0 222 17.5H174M274 90V56H322A19.25 19.25 0 0 0 322 17.5H274"
      />
    </svg>
  );
}

/** The symbol on its own, for places that already name the page beside it. Decorative. */
export function ZippSymbol({ symbol, className }: { symbol: keyof typeof logos; className?: string }) {
  return (
    <svg viewBox={logos[symbol].symbolViewBox} fill="currentColor" aria-hidden className={className}>
      {logos[symbol].symbol}
    </svg>
  );
}
