import React from "react";
import type { Settings } from "./loyalty";

type Theme = Settings["theme"];
export const paper: Record<Theme, string> = {
  coffee: "#623521", citrus: "#ffe58c", bloom: "#ffcfde",
  forest: "#c9e7c9", ocean: "#bce9fc", midnight: "#29254e",
};

const radial = (count: number) => Array.from({ length: count }, (_, i) => i * 360 / count);

export function Illustration({ theme, iconSize }: { theme: Theme; iconSize?: number }) {
  const art = {
    coffee: <g transform="rotate(-13 72 63)">
      <ellipse cx="74" cy="95" rx="51" ry="9" fill="#492313" />
      <path d="M96 51Q131 45 118 68Q112 78 96 76" fill="none" stroke="#ffcd8b" strokeWidth="8" />
      <path d="M33 46H103Q102 95 68 95T33 46" fill="#ffcd8b" />
      <ellipse cx="68" cy="46" rx="35" ry="13" fill="#fff3db" />
      <ellipse cx="68" cy="48" rx="29" ry="9" fill="#a8542d" />
      <path d="M68 54Q46 43 61 43Q66 43 68 47Q75 40 80 45Q84 49 68 54" fill="#fff3db"/>
      <path d="M60 28q5 -5 0 -10t0 -11m14 23q6 -4 1 -9t0 -10" stroke="#fff3db" strokeWidth="3" strokeLinecap="round" fill="none"/>
    </g>,
    citrus: <g transform="rotate(22 77 55)">
      <path d="M86 29Q104 -4 140 9Q119 40 86 29" fill="#155345"/>
      <path d="M81 36Q41 36 33 5Q71 1 81 36" fill="#529447"/>
      <circle cx="80" cy="68" r="44" fill="#ff8634"/>
      <circle cx="80" cy="68" r="38" fill="#fff6c7"/>
      {radial(8).map(a => <path key={a} transform={`rotate(${a} 80 68)`} d="M79 61L68 40Q80 34 92 40L81 61Z" fill={a%90 ? "#ff762b" : "#ffa526"}/>)}
    </g>,
    bloom: <g>
      <path d="M80 55Q83 79 48 114M66 94Q39 88 33 68Q59 65 66 94M61 98Q84 72 106 93Q85 111 61 98" stroke="#5b3157" strokeWidth="3" fill="#5b3157"/>
      {radial(7).map(a => <ellipse key={a} transform={`rotate(${a} 82 46)`} cx="82" cy="23" rx="14" ry="22" fill="#de3973"/>)}
      <circle cx="82" cy="46" r="14" fill="#ffdc54"/>
    </g>,
    forest: <g>
      <circle cx="84" cy="47" r="39" fill="#efd695" />
      <path d="M9 80L59 30L88 69L110 49L146 90L102 98Z" fill="#78ae84"/>
      <path d="M41 48L59 30L75 52L58 45L52 51Z" fill="#fff5d4"/>
      {[43,78,113].map((x,i) => <path key={x} transform={`translate(${x} ${i===1?27:44}) scale(${i===1?1:.77})`} d="M0 0L-22 35H-12L-30 58H-15L-35 80H35L15 58H30L12 35H22Z" fill={i===1?"#173e35":"#3b7357"}/>)}
    </g>,
    ocean: <g>
      <circle cx="91" cy="46" r="35" fill="#ff9769"/>
      <path d="M4 78Q24 13 74 48Q100 66 150 49V91Q73 127 4 78" fill="#0782af"/>
      <path d="M13 85Q53 42 90 71T151 67V94Q85 127 13 85" fill="#164998"/>
      <path d="M35 45Q59 34 76 51T126 55M50 84Q65 79 82 90T129 89" stroke="white" strokeWidth="4" strokeLinecap="round" fill="none"/>
    </g>,
    midnight: <g>
      <path d="M93 10A47 47 0 1 0 126 77A48 48 0 0 1 93 10" fill="#ffda83"/>
      {[[112,32,1],[83,59,.55],[26,22,.5],[129,65,.4],[36,96,.4]].map(([x,y,s]) =>
        <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M0 -20Q2 -2 17 0Q2 2 0 20Q-2 2 -17 0Q-2 -2 0 -20" fill="#f8edff"/>)}
    </g>,
  };
  if (iconSize) return <svg xmlns="http://www.w3.org/2000/svg" width={iconSize} height={iconSize} viewBox="0 0 152 152">
    <rect width="152" height="152" fill={paper[theme]}/>
    <g transform="translate(0 17)">{art[theme]}</g>
  </svg>;
  return <svg aria-hidden="true" className="lc-art" viewBox="0 0 152 118">{art[theme]}</svg>;
}
