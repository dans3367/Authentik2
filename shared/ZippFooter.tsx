import React from "react";

export const wideViewBox = "0 0 1962 640";
export const badgeYellow = "#FFC93D";
export const badgeInk = "#14151C";
/** The yellow bolt symbol, in its own colours whatever the theme. */
export const boltSymbol = (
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
export function ZippWideLogo({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox={wideViewBox} role="img" aria-label="ZIPP" className={className} style={style}>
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

/** Works in the app, hosted forms, static blogs and server-rendered responses. */
export function ZippFooter({ onPhoto = false, inline = false }: { onPhoto?: boolean; inline?: boolean }) {
  const Tag = inline ? "div" : "footer";
  return (
    <Tag className="zipp-footer" style={{
      background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", gap: 9,
      width: "fit-content", margin: inline ? "4px auto 0" : "22px auto 0",
      font: "500 13px/1.4 Jakarta, system-ui, sans-serif", letterSpacing: "-.018em",
      ...(onPhoto && { background: "#fffffff2", color: "#14151c", padding: "7px 14px", borderRadius: 24 }),
    }}>
      <span style={{ opacity: .75 }}>Powered by</span>
      <ZippWideLogo style={{ width: 80, height: "auto" }} />
    </Tag>
  );
}
