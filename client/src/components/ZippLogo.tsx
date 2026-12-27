const pPaths = {
  closed: "M0 0H186C231 0 260 28 260 71C260 129 213 178 155 178H25L5 244H-75ZM61 60L43 117H144C165 117 182 101 182 82C182 68 172 60 157 60Z",
  open: "M0 0H186C231 0 260 28 260 71C260 129 213 178 155 178H27L7 244H-71L-32 117H144C165 117 182 101 182 82C182 68 172 60 157 60H-18Z",
};

const wideViewBox = "0 0 1962 640";
const badgeYellow = "#FFC93D";
const badgeInk = "#14151C";
const envelopePath =
  "M64 312Q68 304 79 295L180 212 124 159 106 250H68L87 151Q95 108 140 108H356Q352 116 341 125L159 274H279Q294 274 297 259L314 170H352L333 269Q325 312 280 312ZM161 146 208 189 261 146Z";

function circleWordmark(pStyle: keyof typeof pPaths, transform: string) {
  return (
    <g transform={transform} fillRule="evenodd">
      <path d="M540 0H795Q789 16 770 33L606 182H748L729 244H463Q469 228 488 211L656 60H522Z" />
      <path d="M838 0H914L839 244H763Z" />
      <path transform="translate(952 0)" d={pPaths[pStyle]} />
      <path transform="translate(1278 0)" d={pPaths[pStyle]} />
    </g>
  );
}

// Keep the badge and lettering in the same positions for both wide color variants.
function wideCircle(background: string, ink: string) {
  return {
    viewBox: wideViewBox,
    symbolViewBox: "0 0 640 640",
    symbol: (
      <g transform={`scale(${640 / 420})`}>
        <circle cx="210" cy="210" r="210" fill={background} />
        <path d={envelopePath} fillRule="evenodd" fill={ink} />
      </g>
    ),
    wordmark: (pStyle: keyof typeof pPaths) => circleWordmark(pStyle, "translate(200 180) scale(1.145)"),
  };
}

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
  // The envelope is cut out so the circle works on both light and dark backgrounds.
  circle: {
    viewBox: "-35 -35 1608 490",
    symbolViewBox: "0 0 420 420",
    symbol: (
      <path
        fillRule="evenodd"
        d={`M0 210A210 210 0 1 1 420 210A210 210 0 1 1 0 210Z${envelopePath}`}
      />
    ),
    wordmark: (pStyle: keyof typeof pPaths) => circleWordmark(pStyle, "translate(0 88)"),
  },
  blackCircle: wideCircle(badgeInk, "#FFFFFF"),
  yellowCircle: wideCircle(badgeYellow, badgeInk),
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
export function ZippLogo({ symbol, className, pStyle = "closed" }: {
  symbol: keyof typeof logos;
  className?: string;
  pStyle?: keyof typeof pPaths;
}) {
  const logo = logos[symbol];
  return (
    <svg viewBox={logo.viewBox} fill="currentColor" role="img" aria-label="ZIPP" className={className}>
      {logo.symbol}
      {"wordmark" in logo ? logo.wordmark(pStyle) : (
        <path
          transform={`translate(${logo.lettersX} 19.2) scale(.576) skewX(-10)`}
          fill="none"
          stroke="currentColor"
          strokeWidth={logo.lettersWeight}
          d="M8 17.5H88L12 82.5H98M136 10V90M174 90V56H222A19.25 19.25 0 0 0 222 17.5H174M274 90V56H322A19.25 19.25 0 0 0 322 17.5H274"
        />
      )}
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

/** The yellow bolt symbol, in its own colours whatever the theme. */
const boltSymbol = (
  <g transform="translate(-0.403 -1.6121) scale(0.403)">
    <g fill={badgeYellow}>
      <circle cx="795" cy="798" r="794" />
      <path d="M243 1254L125 1454L196 1443L295 1413L560 1300L450 1150Z" />
    </g>
    <path
      fill={badgeInk}
      d="M431 419Q831 320 1245 244Q1063 473 892 723Q994 690 1059 662Q956 745 828 835Q761 895 624 1106Q823 1045 1064 985Q1208 920 1329 779Q1253 945 1183 1114Q889 1170 623 1250Q378 1321 197 1435Q166 1504 143 1460Q359 1181 574 884Q540 872 473 891Q565 836 640 759Q740 634 848 485Q670 520 498 562Q382 610 261 700Q352 567 431 419Z"
    />
  </g>
);

/** The yellow bolt symbol with wide lettering. The symbol keeps its own colours; the letters take the surrounding text's. */
export function ZippWideLogo({ className }: { className?: string }) {
  return (
    <svg viewBox={wideViewBox} role="img" aria-label="ZIPP" className={className}>
      {boltSymbol}
      <path
        transform="translate(608.5949 -69.9323) scale(0.5128)"
        fill="currentColor"
        fillRule="evenodd"
        d="M408.74 498.29H1060.76V595.41L582.78 921.83H1060.76V1022.45H385.72V926.69L867.38 599.09H408.74ZM1165.42 498.29H1281.52V1022.45H1165.42ZM1394.9 498.29H1814.4C1912.7 498.29 1973.5 547.87 1973.5 640.95V698.71C1973.5 791.79 1912.7 844.37 1814.4 844.37H1512V1022.45H1394.9ZM1512 599.09V744.25H1800.18C1832.92 744.25 1855.58 734.31 1855.58 706.93V638.23C1855.58 610.85 1832.92 599.09 1800.18 599.09ZM2059.5 498.29H2479C2577.3 498.29 2638.1 547.87 2638.1 640.95V698.71C2638.1 791.79 2577.3 844.37 2479 844.37H2176.6V1022.45H2059.5ZM2176.6 599.09V744.25H2464.78C2497.52 744.25 2520.18 734.31 2520.18 706.93V638.23C2520.18 610.85 2497.52 599.09 2464.78 599.09Z"
      />
    </svg>
  );
}

/** The yellow bolt symbol with rounded lowercase lettering. Colours work as in ZippWideLogo. */
export function ZippRoundedLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1806 640" role="img" aria-label="ZIPP" className={className}>
      {boltSymbol}
      <g transform="translate(538.112 -69.1079) scale(0.7596)">
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="63.72"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M426.53 379.52H685.39L418.75 650.81H678.39M807.32 379.52V650.81M952.82 804.77V513.64a141.72 141.72 0 1 1 283.44 0a141.72 141.72 0 1 1 -283.44 0M1352.82 804.77V513.64a141.72 141.72 0 1 1 283.44 0a141.72 141.72 0 1 1 -283.44 0"
        />
        <circle cx="807.32" cy="236.16" r="48.29" fill="currentColor" />
      </g>
    </svg>
  );
}
