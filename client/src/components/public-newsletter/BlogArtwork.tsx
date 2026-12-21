import { memo, useId } from "react";

const star = "M0 -25 Q2 -2 25 0 Q2 2 0 25 Q-2 2 -25 0 Q-2 -2 0 -25Z";

/** The orbit is drawn with the publication's own palette, including in the picker. */
export const GridOrbit = memo(function GridOrbit() {
  const gradient = useId();
  return (
    <svg className="pn-orbit" viewBox="0 0 480 274" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={gradient} x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="var(--orbit-start)" />
          <stop offset=".5" stopColor="var(--orbit-light)" />
          <stop offset="1" stopColor="var(--orbit-end)" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${gradient})`} strokeWidth="2.2">
        {Array.from({ length: 42 }, (_, i) => (
          <ellipse
            key={i}
            cx="246"
            cy="137"
            rx={194 - i * 1.5}
            ry={64 + i * 0.75}
            transform={`rotate(${i * 3 - 55} 246 137)`}
          />
        ))}
      </g>
      <g fill="var(--orbit-light)">
        <path d={star} transform="translate(72 74) scale(1.1)" />
        <path d={star} transform="translate(103 48) scale(.42)" />
        <path d={star} transform="translate(402 225) scale(.7)" />
      </g>
    </svg>
  );
});

// Each poster has its own base inks. The brand colors tint all three layers.
const inks = [
  ["#ccb5ff", "#5141ef", "#ffded7"],
  ["#adf3d5", "#143835", "#eaff86"],
  ["#ffb49c", "#f63614", "#ffed91"],
  ["#cadbff", "#3725c6", "#ffa8f1"],
  ["#ffdd91", "#462955", "#ff92ba"],
  ["#ffb8cc", "#f94619", "#ffe271"],
];

export const IssueCover = memo(function IssueCover({ id }: { id: string }) {
  // Stable across pagination, reordering and the article view.
  const key = Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const kind = key % inks.length;
  const [paper, ink, light] = inks[kind];
  const tilt = (Math.floor(key / inks.length) % 11) - 5;
  const background = `color-mix(in srgb, ${paper} 90%, var(--brand))`;
  const foreground = `color-mix(in srgb, ${ink} 82%, var(--brand-secondary))`;
  const highlight = `color-mix(in srgb, ${light} 85%, var(--brand-accent))`;
  return (
    <svg
      className="pn-cover"
      viewBox="0 0 360 144"
      preserveAspectRatio="xMidYMid slice"
      data-poster={kind}
      aria-hidden="true"
    >
      <rect width="360" height="144" fill={background} />
      {kind === 0 && (
        <>
          <circle cx={190 + tilt * 5} cy="72" r="55" fill={highlight} />
          <path d="M0 24 Q95 135 204 81 T360 96 V144 H0Z" fill={foreground} />
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              d="M-20 164 Q100 -36 242 86 T380 46"
              transform={`translate(0 ${i * 6})`}
              stroke={background}
              strokeWidth="2"
              fill="none"
            />
          ))}
          <path d={star} fill="white" transform="translate(90 38) scale(.62)" />
        </>
      )}
      {kind === 3 && (
        <g transform={`rotate(${-21 + tilt} 180 72)`}>
          {Array.from({ length: 11 }, (_, i) => (
            <ellipse
              key={i}
              cx={180}
              cy={174 - i * 20}
              rx={136 - i * 6}
              ry={45 - i * 1.6}
              fill={foreground}
              stroke={background}
              strokeWidth={2.5}
            />
          ))}
          <ellipse cx="180" cy="-26" rx="45" ry="17" fill={highlight} />
          <path d={star} fill="white" transform="translate(63 12) scale(1.25)" />
          <path d={star} fill="white" transform="translate(280 100) scale(.74)" />
        </g>
      )}
      {kind === 1 && (
        <>
          <circle cx={245 + tilt * 6} cy="50" r="102" fill={highlight} />
          <g fill="none" stroke={foreground} strokeWidth="3.4">
            {Array.from({ length: 19 }, (_, i) => (
              <path
                key={i}
                d="M-60 175 Q85 -80 178 65 T400 -18"
                transform={`translate(${i * 4 - 48} ${i * 5 - 36})`}
              />
            ))}
          </g>
        </>
      )}
      {kind === 2 && (
        <g transform={`rotate(${24 + tilt} 180 72)`} fill="none" strokeWidth="16">
          {Array.from({ length: 8 }, (_, i) => (
            <circle key={i} cx="186" cy="144" r={20 + 26 * i} stroke={i % 2 ? foreground : highlight} />
          ))}
        </g>
      )}
      {kind === 4 && (
        <>
          {Array.from({ length: 10 }, (_, i) => (
            <g
              key={i}
              transform={`translate(${(i % 5) * 72} ${i < 5 ? 0 : 72}) rotate(${(i % 4) * 90} 36 36)`}
            >
              <path d="M0 0 A72 72 0 0 1 72 72 H0Z" fill={foreground} />
              <path d="M0 0 A72 72 0 0 0 72 72 H0Z" fill={highlight} />
            </g>
          ))}
        </>
      )}
      {kind === 5 && (
        <>
          <circle cx="215" cy="80" r="119" fill={highlight} />
          <g transform={`translate(${166 + tilt * 4} 78)`} fill={foreground}>
            {Array.from({ length: 20 }, (_, i) => (
              <path key={i} d="M0 0 Q38 -26 134 -23 L161 12 Q55 -12 0 0" transform={`rotate(${18 * i})`} />
            ))}
            <path d={star} fill="white" transform="scale(1.7)" />
          </g>
        </>
      )}
    </svg>
  );
});

export function JournalLandscape() {
  return <span className="pn-landscape" aria-hidden="true" />;
}
