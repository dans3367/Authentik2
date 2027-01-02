import { Pause, Play } from "lucide-react";
import { useId, useState } from "react";
import "./sky-drift.css";

/** The gallery and the live preview can both be on screen, so each scene owns its paint and symbol IDs. */
export function SkyDrift({ controls }: { controls: boolean }) {
  const id = useId();
  const [paused, setPaused] = useState(false);
  const action = paused ? "Play animation" : "Pause animation";
  return (
    <>
      <svg className="bt-art sky-drift" viewBox="0 0 480 300" aria-hidden="true" data-paused={paused}>
        <defs>
          <linearGradient id={id + "sky"} x2="0" y2="1">
            <stop stopColor="#292456" />
            <stop offset=".31" stopColor="#8364c7" />
            <stop offset=".56" stopColor="#f79b9e" />
            <stop offset=".72" stopColor="#ffcf8c" />
          </linearGradient>
          <linearGradient id={id + "lake"} x2="0" y2="1">
            <stop stopColor="#ffbd98" />
            <stop offset=".48" stopColor="#c87fb1" />
            <stop offset="1" stopColor="#6255ad" />
          </linearGradient>
          <linearGradient id={id + "silk"} x2=".9" y2=".35">
            <stop stopColor="#ffdc78" />
            <stop offset=".4" stopColor="#ff844e" />
            <stop offset="1" stopColor="#df365c" />
          </linearGradient>
          <linearGradient id={id + "shade"} x2="1" y2=".25">
            <stop offset=".42" stopColor="#64104b" stopOpacity="0" />
            <stop offset="1" stopColor="#531750" stopOpacity=".6" />
          </linearGradient>
          <linearGradient id={id + "cloud"} x2="0" y2="1">
            <stop stopColor="#ffcfcc" stopOpacity=".06" />
            <stop offset="1" stopColor="#ffcca8" stopOpacity=".64" />
          </linearGradient>
          <path id={id + "star"} d="M0-8Q1-1 6 0 1 1 0 8-1 1-6 0-1-1 0-8" fill="#fff7cc" />
          <path id={id + "pine"} d="M0 0l-5 18 3-1-7 16 5-2-9 19 7-3-10 18 32 0-10-18 7 3-9-19 5 2-7-16 3 1Z" />
          <path id={id + "canopy"} d="M-12 74C-19 55-64 36-64-5C-64-42-34-64 0-64S64-42 64-5C64 36 19 55 12 74Z" />
          <g id={id + "balloon"}>
            <path d="M-20 61-9 94M20 61 9 94M-7 69-4 93M7 69 4 93" fill="none" stroke="#452046" strokeWidth="2" />
            <path d="M-12 91H12L9 106Q0 109-9 106Z" fill="#582449" />
            <path d="M-10 94H5L3 104H-8Z" fill="#bd5050" />
            <path d="M-12 92H10" stroke="#ffc366" strokeWidth="4" strokeLinecap="round" />
            <path d="M0 86Q-9 77 0 69Q8 77 0 86" fill="#ffe095" />
            <use href={`#${id}canopy`} fill={`url(#${id}silk)`} />
            <path d="M0-64C-69-52-55 25-10 74H-5C-32 18-38-53 0-64M0-64C69-52 55 25 10 74H5C32 18 38-53 0-64" fill="#fff0b5" />
            <path d="M0-64C-17-58-14 21-2 74H2C14 21 17-58 0-64" fill="#ffbc53" />
            <path d="M-63 7Q-53 23-42 11Q-27 31-12 14Q0 32 12 14Q27 31 42 11Q53 23 63 7" fill="none" stroke="#ffefad" strokeWidth="3" />
            <use href={`#${id}canopy`} fill={`url(#${id}shade)`} />
            <path d="M-14 70H14L12 76H-12Z" fill="#592044" />
          </g>
        </defs>

        <path fill={`url(#${id}sky)`} d="M0 0H480V300H0Z" />
        <g fill="#fff7d7">
          {[[23,76],[61,54],[112,85],[135,45],[191,64],[210,19],[241,88],[287,14],[399,33],[442,16],[460,89]].map(([x,y]) =>
            <circle key={x} cx={x} cy={y} r="1.3" />)}
          <g className="sd-stars">
            <use href={`#${id}star`} x="159" y="68" />
            <use href={`#${id}star`} x="418" y="77" />
          </g>
          <g className="sd-stars sd-late">
            <use href={`#${id}star`} x="249" y="40" />
            <use href={`#${id}star`} x="33" y="102" />
          </g>
        </g>
        <circle cx="169" cy="170" r="68" fill="#ffca8a" opacity=".17" />
        <circle cx="169" cy="170" r="52" fill="#ffda8c" opacity=".29" />
        <circle cx="169" cy="170" r="38" fill="#fff4b7" />
        <g fill={`url(#${id}cloud)`} className="sd-clouds">
          <path d="M-42 145Q7 139 23 127Q43 107 70 128Q92 116 111 134L171 145Z" />
          <path d="M202 108Q227 104 236 99Q247 90 259 96Q290 63 321 95L361 108Z" />
          <path d="M366 137Q389 130 403 119Q420 109 433 116Q462 74 527 113V137Z" />
        </g>
        <path d="M0 155 46 164 87 151 139 180 169 174 196 179 248 150 288 175 347 169 409 145 480 157V230H0Z" fill="#b06598" />
        <path d="M0 134 48 158 62 154 131 189 196 199 268 177 283 181 301 174 345 190 480 133V230H0Z" fill="#775193" />
        <path d="M480 116 438 139 423 138 353 187 324 191 275 212 182 219 254 225H480Z" fill="#493779" />
        <path d="M0 156 73 181 94 181 138 204 222 224H0Z" fill="#543b83" />
        <path d="M0 221H480V300H0Z" fill={`url(#${id}lake)`} />
        <g className="sd-glints" fill="none" stroke="#ffe6aa" strokeLinecap="round" strokeWidth="3">
          <path d="M151 224h32m-20 6h37m-64 5h38m-18 6h25m-2 7h14m-53 5h33m-11 9h22m-36 8h9" />
          <path opacity=".6" d="M224 231h53m-37 15h11m-44 13h44m-70 18h35m-65 12h22" />
        </g>
        <g fill="#3a2b67">
          <path d="M0 182 98 221 148 228H0ZM480 179 375 204 340 224 251 239H480Z" />
          {[[313,218,.25],[335,204,.4],[347,206,.3],[358,190,.46],[380,176,.6],[97,202,.33],[87,194,.4],[69,189,.44]].map(([x,y,s]) =>
            <use key={x} href={`#${id}pine`} transform={`translate(${x} ${y}) scale(${s})`} />)}
        </g>
        <g fill="#211e4c">
          <path d="M0 211Q69 236 128 256L57 260 137 300H0ZM480 194Q439 225 390 231L343 252 272 264 320 271 232 300H480Z" />
          {[[12,114,2],[41,162,1.35],[69,192,1],[90,220,.5],[337,215,.8],[366,199,1],[395,153,1.5],[424,175,1],[454,128,1.6],[475,108,2]].map(([x,y,s]) =>
            <use key={x} href={`#${id}pine`} transform={`translate(${x} ${y}) scale(${s})`} />)}
        </g>
        <g className="sd-far">
          <use href={`#${id}balloon`} transform="translate(87 105) scale(.37)" />
        </g>
        <g className="sd-near">
          <use href={`#${id}balloon`} transform="translate(333 81)" />
        </g>
      </svg>
      {controls && (
        <button type="button" className="sd-toggle" aria-label={action} title={action}
          onClick={() => setPaused(value => !value)}>
          {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
        </button>
      )}
    </>
  );
}
