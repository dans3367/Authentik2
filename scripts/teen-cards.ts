// Original Teens covers. Each loop starts on a complete, legible poster for
// email clients that only display the first frame. Export via build-age-cards.ts.
import { at, list, part, wave, type Loop } from "./toddler-cards";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const disk = (r: number, fill: string, x = 0, y = 0) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line = (d: string, color: string, width = 2) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
const bg = (color: string) => `<path d="M0 0H640V320H0Z" fill="${color}"/>`;
const type = (label: string, size: number, color: string, y = 0, tracking = 0) =>
  `<text y="${y}" fill="${color}" font-size="${size}" letter-spacing="${tracking}">${label}</text>`;
const glint = (fill: string) =>
  `<path fill="${fill}" d="M0-19Q1-1 14 0Q1 1 0 19Q-1 1-14 0Q-1-1 0-19"/>`;
const gleam = (p: number, positions: number[][], color = "white") =>
  list(positions, ([x,y],i) => at(x,y,glint(color),`scale(${.63 + .36 * wave(p,.32*i,2)})`));
const star = '<path d="M0-46 12-15 46-14 20 8 28 41 0 23-28 41-20 8-46-14-12-15Z"/>';

// A 12-inch single with a rotating label, moving reflections and equalizer.
function vinyl(p: number) {
  const black = "#15141a", lime = "#d6ff37", hot = "#ff5eae";
  const label = `${disk(52,hot)}
    <path d="M0-52A52 52 0 0 1 0 52Z" fill="#ff9943"/>
    ${at(0,-28,type("SIDE A",12,black,0,1))}
    ${list(range(9),i=>line(`M${(i-4)*5} 20v${i%3===0?14:10}`,black,2.6))}
    ${disk(12,black)}${disk(5,"#f7f7ed")}`;
  const record = `${disk(153,black)}
    ${list(range(15),i=>`<circle r="${61+6*i}" stroke="#3c3946" stroke-width="1.7" fill="none"/>`)}
    ${list([0,180],r=>at(0,0,`<path fill="#b2afdc" opacity=".25" d="M-58-136A148 148 0 0 1 33-144L13-56A58 58 0 0 0-23-53Z"/>
      <path fill="#e8e6ff" opacity=".23" d="M44-141L53-138 21-54 17-55Z"/>`,`rotate(${r+37+5*wave(p)})`))}
    ${at(0,0,label,`rotate(${360*p})`)}`;
  return bg(lime) + `
    ${line("M24 30H301M24 286H304",black,3)}
    ${at(48,62,`<path fill="${black}" d="M-21-14L1 0-21 14ZM1-14L23 0 1 14Z"/>`)}
    ${at(177,67,type("BIRTHDAY MIX",16,black,0,3))}
    ${at(165,149,type("HAPPY",89,black,0,-5) + type("BIRTHDAY",72,black,71,-4),"scale(.86 1.05) skewX(-9)")}
    ${list(range(46),i=>{
      const h = 3 + 16 * Math.abs(wave(p,i*.31,2)*wave(p,i*.043));
      return line(`M${27+i*6} ${256-h}v${2*h}`,black,3.6);
    })}
    ${at(473,160,record)}
    ${disk(21,"#faf4e8",608,43)}${disk(15,black,608,43)}
    ${line("M608 43L598 151 561 181",black,11)}
    ${line("M608 43L598 151 561 181","#fffdf3",6)}
    ${at(557,184,'<rect x="-18" y="-10" width="36" height="20" rx="3" fill="#ff65b5" stroke="#15141a" stroke-width="3"/>',"rotate(-38)")}
    ${gleam(p,[[353,95],[566,250],[381,215]],lime)}`;
}

// Comets cross a sunset as a lit commuter train rolls along the viaduct.
function afterglow(p: number) {
  const skyline = (base: number, color: string, seed: number) =>
    list(range(26),i=>{
      const y = base - (i*seed)%49, x = i*26;
      return `<path fill="${color}" d="M${x} 274V${y}h8v-6h11v6h10V274Z"/>
        ${list(range(6),j=> (j+i)%3 ? `<rect x="${x+4+j%3*7}" y="${y+6+Math.floor(j/3)*8}" width="4" height="4" fill="#ffc6a2"/>` : "")}`;
    });
  const train = `<path fill="#36235c" d="M0 0H135V31H0Z"/>
    <path fill="#ff896f" d="M0 1H135V4H0ZM0 22H134V25H0Z"/>
    ${list(range(8),i=>`<rect x="${i*16+5}" y="8" width="13" height="10" rx="1" fill="#ffdf96"/>`)}
    ${line("M134 20h7","#42285e",4)}`;
  return `<defs><linearGradient id="dusk" x2="0" y2="1">
    <stop stop-color="#463794"/><stop offset=".44" stop-color="#db73a9"/><stop offset=".79" stop-color="#ffaa76"/><stop offset="1" stop-color="#ffe3a0"/>
    </linearGradient></defs>
    ${bg("url(#dusk)")}
    ${disk(48,"#ffe3ad",534,183)}
    ${list([[65,117,88],[129,159,149],[504,103,111],[420,194,120],[13,183,123],[586,79,104]],([x,y,w]) =>
      at(x,y,'<path fill="#ffb3a7" d="M-66 0L-23-5 5-5 17-10 31-10 42-4 84 0Z"/>',`scale(${w/150} .65)`))}
    ${list([0,.55],(t,i)=>{
      const s = (p+t)%1;
      return at(410+i*173-194*s,1+58*s,`<g opacity="${Math.sin(Math.PI*s)}">
        <path fill="#fff7cf" d="M0 2L84-36 0-2Z"/>${glint("#fff7dc")}</g>`);
    })}
    ${gleam(p,[[71,87],[219,23],[444,55],[566,38],[597,163],[112,174]])}
    ${skyline(245,"#ad517f",17)}${skyline(269,"#663a7c",29)}
    ${at(317,99,`<g class="serif" stroke="#fff4db" stroke-width="1.6">
      ${type("Happy",78,"#fff4db",0,-3)}${type("Birthday",82,"#fff4db",87,-4)}</g>`,"rotate(-5)")}
    ${list(range(7),i=>at((i-2)*140+140*p,241,train))}
    <path d="M0 271H640V283H0ZM0 292H640V299H0ZM57 280H83V320H57ZM287 280H313V320H287ZM517 280H543V320H517Z" fill="#261c49"/>
    ${line("M-10 26Q67 83 158-5M-10 49Q67 96 183-6M481-7Q577 93 660 47M525-6Q603 96 666 86","#231944",2)}
    ${line("M46 325V32M16 60H77M594 320V50M567 76H619","#251c49",7)}
    ${line("M20 49V62M71 50V63M574 66V76M612 66V76","#251c49",4)}`;
}

// Paper cutouts and sticker shapes on a checkered scrapbook page.
function collage(p: number) {
  const ink = "#24182e", pink = "#ff85c6", cream = "#fff9ea";
  const flower = `${list(range(8),i=>at(0,0,disk(19,cream,0,-33),`rotate(${i*45})`))}
    ${disk(24,"#ffe531")}${disk(3,ink,-7,-4)}${disk(3,ink,7,-4)}
    ${line("M-12 4Q0 19 12 4",ink,3)}`;
  const heart = `<path d="M0 36C-88-18-29-60 0-24C29-60 88-18 0 36Z" fill="#ed2754" stroke="white" stroke-width="6"/>
    ${line("M-32-11Q-30-22-21-22","#ffa6b3",6)}`;
  const tiles = (word: string, space: number, size: number) => list([...word],(letter,i)=>{
    const bg = [ink,cream,"#ceff44","#9768fc",cream,"#ff4253",ink,"#fff39d"][i];
    const color = [cream,ink,ink,cream,"#d72e52",cream,cream,ink][i];
    const angle = [3,-7,5,-4,3,7,-5,4][i];
    return at((i-(word.length-1)/2)*space,i%2 ? 4 : -3,`
      <path fill="${bg}" d="M-29-40L27-42 30 36 17 40-30 38Z"/>
      <g class="${i%3===1 ? "serif" : ""}">${type(letter,size,color,22)}</g>`,
      `rotate(${angle+(word === "HAPPY" ? 3*wave(p,.17*i) : 0)})`);
  });
  return bg(pink) + `
    <defs><pattern id="check" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(-13)">
      <path d="M0 0H36V36H0Z" fill="${cream}"/><path d="M0 0H18V18H0ZM18 18H36V36H18Z" fill="${ink}"/></pattern></defs>
    <path fill="url(#check)" d="M0 0H174L166 23 124 34 128 53 96 62 83 85 50 93 46 121 0 129ZM640 195L610 202 613 218 571 237 575 250 527 267 504 297 449 320H640Z"/>
    ${line("M-10 252Q5 146 66 166Q122 189 44 243T85 284Q137 260 187 315M475-10Q451 71 558 105T656 168",cream,4)}
    ${at(311,104,tiles("HAPPY",63,62),"rotate(-5) scale(1.11 1.08)")}
    ${at(319,202,tiles("BIRTHDAY",58,56),"rotate(-3)")}
    ${at(82,99,flower,`rotate(${16*wave(p)})`)}
    ${at(554,62,heart,`rotate(14) scale(${1+.13*wave(p,0,2)})`)}
    ${at(105,271,`<g fill="#b995ff" stroke="white" stroke-width="6">${star}</g>`,`rotate(${-17+11*wave(p)}) scale(.85)`)}
    ${at(581,253,flower,`rotate(${15-16*wave(p)}) scale(.87)`)}
    ${line("M199 281Q335 242 440 263L354 281 447 277",ink,5)}
    ${gleam(p,[[187,41],[413,31],[588,147],[43,224],[483,267]],ink)}`;
}

// An arcing jump shot. Split the rim and net so the ball passes behind the front.
function swish(p: number) {
  const navy = "#121d47", paper = "#fff1d3";
  const ball = `${disk(38,navy)}${disk(34,"#ff932d")}
    <path fill="#f75229" d="M-30 16Q13 29 30-16A34 34 0 0 1-30 16"/>
    ${line("M-35 0H35M0-35V35M-24-27Q1 0-24 27M24-27Q-1 0 24 27",navy,3)}`;
  const t = (p + .36) % 1;
  const shot = part(t,0,.62), fall = part(t,.62,.92);
  const x = 331+145*shot+11*fall;
  const y = 382-226*shot-206*4*shot*(1-shot)+220*fall;
  const kick = Math.sin(Math.PI*part(t,.6,.95));
  const net = `<path d="M-62 0L-39 88H39L62 0Z" fill="#ff7540" fill-opacity=".2"/>
    ${list(range(6),i=>{
      const nx = (i-2.5)*23;
      return line(`M${nx} 0l${10-nx*.1} 23l${-10-nx*.1} 23l${10-nx*.1} 22L${nx*.66} 88`,paper,3)
        +line(`M${nx} 0l${-10-nx*.1} 23l${10-nx*.1} 23l${-10-nx*.1} 22L${nx*.66} 88`,paper,3);
    })}`;
  return bg("#fa5129") + `
    <defs><pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse">
      ${disk(2,"#d43830",3,3)}</pattern></defs>
    <path fill="url(#dots)" d="M0 0H345L0 122ZM190 320L640 203V320Z"/>
    ${line("M-12 74L326 9M-9 285L269 239",paper,3)}
    <path fill="${navy}" d="M0 85L343 18 305 243 0 302Z"/>
    ${at(164,154,type("HAPPY",89,paper,0,-5)+type("BIRTHDAY",68,"#ffce39",67,-4),"rotate(-11) skewX(-12) scale(.87 1.15)")}
    ${list([0,1,2],i=>at(93+i*34,265-i*7,`<g fill="${paper}">${star}</g>`,"scale(.23) rotate(-11)"))}
    <path d="M547 52L606 17V212L547 192Z" fill="#f9dcab" stroke="${navy}" stroke-width="8"/>
    ${line("M558 158V99L585 89V164Z",navy,5)}
    ${line("M528 153H598",navy,13)}
    ${line("M407 159Q474 143 545 159",navy,8)}
    ${at(x,y,ball,`rotate(${t*540})`)}
    ${at(476,163,net,`skewX(${-8*kick}) scale(1 ${1+kick*.21})`)}
    ${line("M406 159Q475 170 546 159",navy,14)}
    ${line("M406 158Q475 169 546 158","#ffb433",6)}
    ${list([-1,1],dir=>at(476+dir*79,193,
      line("M0 0l22 8M0 13l13 14M4-11l19-5",paper,4),`scale(${dir*(.35+kick)} ${.35+kick})`))}
    ${at(356,281,type("SWISH!",19,paper,0,1),"rotate(-11) skewX(-11)")}`;
}

// A tethered astronaut drifts between two planets. The visor reflects the horizon.
function orbit(p: number) {
  const ink = "#100f35", ice = "#81f4ff", violet = "#8467fa", white = "#f7f7ff";
  const suit = (d: string, w: number) =>
    line(d,ink,w+7) + line(d,"#bdbcf5",w) + line(d,white,w-10);
  const arm = `${suit("M0 0L24 17 49-8",24)}
    ${line("M32-6L49 10",violet,8)}
    ${line("M49-8L60-20M49-8V-22",white,11)}`;
  const astronaut = `
    <rect x="-55" y="-27" width="105" height="96" rx="13" fill="#7974d8" stroke="${ink}" stroke-width="4"/>
    ${suit("M-17 52L-45 79-32 107",30)}${suit("M12 51L25 79 64 91",31)}
    ${line("M-46 100l21-9M52 74l-9 26",violet,8)}
    ${suit("M-29 115L-16 108M69 96L73 78",22)}
    ${at(31,1,arm,`rotate(${-21+11*wave(p)})`)}
    ${at(-32,-2,arm,`scale(-1 1) rotate(${36+6*wave(p)})`)}
    <rect x="-37" y="-8" width="74" height="74" rx="19" fill="${white}" stroke="${ink}" stroke-width="4"/>
    ${line("M-36 47H36",violet,9)}
    <rect x="-21" y="11" width="38" height="25" rx="5" fill="${ink}"/>
    ${line("M-14 19H10",ice,4)}${disk(3,"#ff7388",-11,28)}${disk(3,"#ffdf76",-2,28)}
    ${disk(58,ink,0,-52)}${disk(54,white,0,-52)}
    ${line("M-54-58V-39M54-58V-39",violet,14)}
    <rect x="-48" y="-85" width="89" height="71" rx="34" fill="url(#visor)" stroke="${ink}" stroke-width="4"/>
    <path d="M-45-40Q-17-65 38-49Q34-15-3-17Q-35-15-45-40Z" fill="#372477"/>
    ${line("M-44-40Q-17-65 38-49",ice,3)}
    ${line("M-34-61Q-29-73-14-74",white,5)}
    ${at(16,-54,glint(white),"scale(.74)")}`;
  return `<defs><linearGradient id="visor" x2="0" y2="1">
      <stop stop-color="#7243eb"/><stop offset="1" stop-color="#ff99c0"/></linearGradient>
      <linearGradient id="planet" x2=".4" y2="1">
      <stop stop-color="#4fd3ff"/><stop offset=".32" stop-color="#5847db"/><stop offset="1" stop-color="#1c1352"/></linearGradient></defs>
    ${bg(ink)}
    ${list(range(62),i=>disk(.6+(i%5)*.24,i%3 ? "#9678ff" : white,(i*127)%643,(i*i*13)%317))}
    ${disk(322,"url(#planet)",191,584)}
    ${line("M-6 329Q171 203 384 325",ice,3)}
    ${at(574,48,`${disk(44,"url(#visor)")}
      ${line("M-44-8Q-100 12 6 12T45-7",white,4)}`,"rotate(-26) scale(.85)")}
    ${at(201,141,`<ellipse rx="192" ry="52" stroke="#8567ff" stroke-width="2" fill="none"/>${disk(6,ice,192*wave(p,.25),52*wave(p))}`,"rotate(-24)")}
    ${at(197,144,type("HAPPY",65,ice,0,6)+type("BIRTHDAY",58,white,63,-2))}
    ${line(`M652 296C559 339 571 203 477 ${168+10*wave(p)}`,"#9e8bff",5)}
    ${at(478,163+10*wave(p),astronaut,`rotate(${15+6*wave(p,.25)})`)}
    ${gleam(p,[[59,57],[145,240],[312,40],[370,112],[595,196],[544,288],[366,275]],ice)}`;
}

// Neon tubes, a moving horizon and chaser lights around the frosting.
function neon(p: number) {
  const pink = "#ff43c3", cyan = "#4cf9ff", dark = "#140d3a";
  const tube = (d: string, color: string) =>
    line(d, color+"30",16)+line(d,color,7)+line(d,"#ffffee",2);
  const flames = list([-1,0,1],i => {
    const h = i ? 56 : 71;
    return at(466+i*50,151,
      tube(`M-7 0V-${h}H7V0`,i?pink:cyan)
      +at(0,-h-9,`<path d="M0 0C-23-7 0-26 1-38C7-18 24-11 0 0Z" fill="#ff9841"/>
        <path fill="#fffd97" d="M0-2Q-11-6 1-24Q11-6 0-2"/>`,
        `rotate(${10*wave(p,i*.22,3)}) scale(1 ${1+.15*wave(p,i*.4,2)})`));
  });
  const words = type("HAPPY",79,"#fff8ff",0,-4)+type("BIRTHDAY",59,"#fff8ff",66,-3);
  const icing = `M347 177V162Q347 149 359 149H573Q585 149 585 162V177${"q-17 30-34 0".repeat(7)}`;
  return bg(dark)+`
    <defs><linearGradient id="haze" x2="0" y2="1">
      <stop stop-color="#26104b"/><stop offset=".79" stop-color="#60217d"/><stop offset="1" stop-color="#bc4287"/>
    </linearGradient></defs>
    <path fill="url(#haze)" d="M0 0H640V251H0Z"/>
    ${list(range(18),i=>line(`M${150+i*20} 251L${i*70-275} 320`,"#6535b5",2))}
    ${list(range(5),i=>line(`M0 ${251+70*((p+i)/5)**2}H640`,"#8c49d6",2))}
    ${line("M0 251H640","#ec7fff",3)}
    ${at(163,140,`<g paint-order="stroke" stroke-linejoin="round">
      ${at(-4,6,`<g stroke="#6626a4" stroke-width="13">${words}</g>`)}
      <g stroke="${pink}" stroke-width="6">${words}</g></g>
      ${tube("M-102 87H102",cyan)}`,"rotate(-7) skewX(-14)")}
    ${flames}
    <rect x="353" y="151" width="226" height="112" rx="12" fill="${dark}"/>
    ${tube("M353 175V253Q353 263 365 263H567Q579 263 579 253V175",cyan)}
    <path d="${icing}" fill="#791866"/>
    ${tube(icing,pink)}
    ${list(range(11),i=>at(376+i*18,226,disk(4+2*wave(p,-i/7,2),wave(p,-i/7,2)>0 ? cyan : pink)))}
    ${tube("M335 277H597",pink)}
    ${gleam(p,[[69,63],[248,37],[324,75],[401,42],[553,52],[605,107],[310,221],[610,238]],cyan)}`;
}

// Heart-shaped red velvet cake with piped cream and fluttering bows.
function velvet(p: number) {
  const berry = "#ab1640", cream = "#fff5e4";
  const heart = '<path d="M0 27C-67-11-20-42 0-17C20-42 67-11 0 27Z"/>';
  const bow = `<path fill="${berry}" d="M-3 0Q-62-52-46-5Q-42 13-5 4Q-10 30-35 35L-20 37-17 47Q1 27 0 5Q10 32 32 39L31 27 41 22Q16 23 6 3Q52 21 47-16Q46-37 3 0Z"/>
    ${line("M-33-13L-11-3M12-3L36-14","#f88198",4)}${disk(8,"#d72548")}`;
  const outline = "M0 76C-42 59-154 15-126-34C-105-76-37-81 0-44C37-81 105-76 126-34C154 15 42 59 0 76Z";
  const icing = list(range(15),i=>at(120*(i-7)/7,74-Math.abs(i-7)*7.9-19*(Math.abs(i-7)/7)**5,
    disk(10,cream)+disk(4,"#ffb9b6",0,2)));
  const cherries = line("M-24 0Q1-18 14-57Q33-30 25 9","#6c2738",3)
    +disk(18,berry,-25,0)+disk(18,"#ce173b",26,8)
    +line("M-34-5l4-4M17 3l4-4",cream,5);
  return bg("#ffe7e6")+`
    ${list(range(14),i=>line(`M${i*48} 0v320`,"#f4879b32",24))}
    ${list(range(7),i=>line(`M0 ${i*48}h640`,"#f4879b32",24))}
    <ellipse cx="169" cy="261" rx="153" ry="31" fill="#cc597866"/>
    <ellipse cx="169" cy="253" rx="154" ry="31" fill="${cream}"/>
    ${at(169,138,`
      <path d="M-130-19V41Q-131 81 0 135Q131 81 130 41V-19Z" fill="#e96887"/>
      <path d="M-130 3V19Q-131 60 0 114Q131 60 130 19V3Q128 42 0 95Q-128 42-130 3" fill="${berry}"/>
      ${at(0,55,icing)}
      <path d="${outline}" fill="#fff1de" stroke="#f67a97" stroke-width="14"/>
      <path d="${outline}" stroke="${cream}" stroke-width="10" stroke-linecap="round" stroke-dasharray="1 10" fill="none"/>
      <path d="${outline}" fill="#ff9eb6" transform="scale(.82 .78)"/>
      ${icing}
      ${at(-88,-8,bow,"rotate(-15) scale(.64)")}${at(88,-8,bow,"rotate(15) scale(.64)")}
      ${at(0,-6,cherries,`rotate(${4*wave(p)})`)}
      ${at(0,96,bow,`scale(${.88+.06*wave(p,0,2)})`)}`)}
    ${at(468,130,`<g class="serif" stroke="${berry}" stroke-width="1.9">
      ${type("Happy",76,berry,0,-3)}${type("Birthday",78,berry,89,-4)}</g>`,"rotate(-5)")}
    ${list([[53,40],[132,29],[254,32],[332,74],[566,49],[578,267],[391,277]],([x,y],i)=>
      at(x,y+10*wave(p,i*.25),`<g fill="${i%2 ? berry : "#ed5881"}">${heart}</g>`,`rotate(${15*wave(p,i*.22)}) scale(${.38+.15*wave(p,i*.07,2)})`))}
    ${gleam(p,[[25,149],[297,85],[308,230],[488,49],[584,138],[490,267]])}`;
}

// Five-column letters and stepped silhouettes keep the whole scene on a pixel grid.
function quest(p: number) {
  const navy = "#22184d", yellow = "#ffdd48", milk = "#fff8d7";
  const letters: Record<string, number[]> = {
    H:[17,17,17,31,17,17,17], A:[14,17,17,31,17,17,17], P:[30,17,17,30,16,16,16],
    Y:[17,17,10,4,4,4,4], B:[30,17,17,30,17,17,30], I:[31,4,4,4,4,4,31],
    R:[30,17,17,30,20,18,17], T:[31,4,4,4,4,4,4], D:[30,17,17,17,17,17,30],
  };
  const label = (word: string, unit: number, color: string) => {
    const pixels = list([...word],(char,i)=>list(letters[char],(row,y)=>
      list(range(5),x=> row & (16>>x) ? `M${6*i+x} ${y}h1v1h-1Z` : "")));
    return at(-(word.length*6-1)*unit/2,0,`<path d="${pixels}" fill="${navy}" transform="translate(0 1)" stroke="${navy}" stroke-width="1.4"/>
      <path d="${pixels}" fill="${color}"/>`,`scale(${unit})`);
  };
  const coin = `<path fill="#ef8520" stroke="${navy}" stroke-width="4" d="M-11-25H11V-19H18V19H11V25H-11V19H-18V-19H-11Z"/>
    <path fill="${yellow}" d="M-11-19H10V-13H14V13H10V19H-11V13H-15V-13H-11Z"/>
    <path fill="#e88d27" d="M-4-12H5V12H-4Z"/><path fill="white" d="M-11-17H-5V-6H-11Z"/>`;
  const cake = `<path d="M-95 25V-54H-85V-64H85V-54H95V25Z" fill="#ff9763" stroke="${navy}" stroke-width="8"/>
    <path d="M-91-22H91V-4H-91Z" fill="#fa4471"/><path d="M-91-15H91V-2H-91Z" fill="${milk}"/>
    <path d="M-99-35V-56H-89V-66H89V-56H99V-35${"h-8v8h-17v-8h-8".repeat(6)}Z" fill="${milk}" stroke="${navy}" stroke-width="6"/>
    ${list([-1,0,1],i=>at(i*60,-66,
      '<path d="M-16 0V-20H-8V-30H8V-20H16V0Z" fill="#ff4168" stroke="#22184d" stroke-width="6"/><path d="M-10-20h7v8h-7Z" fill="white"/>'))}
    <path fill="#74edda" stroke="${navy}" stroke-width="7" d="M-111 25H111V38H97V45H-97V38H-111Z"/>`;
  return bg("#6050c9")+`<g shape-rendering="crispEdges">
    <path fill="#8d71f1" d="M0 225H39V202H79V178H140V238H250V204H297V177H337V226H420V192H563V209H608V157H640V320H0Z"/>
    ${list(range(16),i=>at(i*40,275,'<path fill="#2b205a" d="M0 0H40V46H0Z"/><path fill="#39cda6" d="M0 0H40V12H16V19H6V12H0Z"/><path d="M0 0H40V6H0Z" fill="#a4f55c"/>'))}
    ${at(167,77,label("HAPPY",9,milk))}${at(167,169,label("BIRTHDAY",6.25,yellow))}
    ${at(478,204+Math.round(7*wave(p)),cake)}
    ${list([-1,0,1],i=>at(478+i*67,65+Math.round(12*wave(p,i*.27)),coin,`scale(${.15+.85*Math.abs(wave(p,.25+i*.1))} 1)`))}
    ${list([[35,39],[163,35],[291,44],[338,144],[365,87],[593,108],[611,217],[244,246],[78,236]],([x,y],i)=>
      at(x,y,'<path fill="#affbf4" d="M-3-11H3V-3H11V3H3V11H-3V3H-11V-3H-3Z"/>',`scale(${.72+.32*wave(p,i*.25,2)})`))}
    </g>`;
}

// A comic panel with a springing lightning bolt and a flying slice.
function popart(p: number) {
  const ink = "#1e173e", yellow = "#ffe536", pink = "#ff3962";
  const pow = list(range(28),i=>{
    const a = i*Math.PI/14, r = i%2 ? 106 : 176;
    return `${r*Math.cos(a)},${r*Math.sin(a)} `;
  });
  const slice = `<g stroke="${ink}" stroke-width="7" stroke-linejoin="round">
    <path fill="#ffa23e" d="M-110-42L94-16V78L-110 49Z"/>
    <path fill="#fffbdc" d="M-110-12L94 16V44L-110 16Z"/>
    <path fill="${pink}" d="M-110-14L94 14V23L-110-5Z" stroke-width="4"/>
    <path fill="#b41d57" d="M88-18L119-52V40L88 78Z"/>
    <path fill="#ff93ba" d="M-110-42L48-84Q99-81 119-52L88-15Q66-24 64 5Q56 22 43 6V-9Q43-23 29-23L-13-29Q-31-30-29-10Q-37 6-49-7V-29L-110-35Z"/>
    ${line("M-104-40L87-15",ink,4)}
    ${line("M-57-46L22-66","#fffadc",6)}
    ${list([[54,-47],[70,-68],[29,-39],[-14,-47],[11,-56],[88,-51]],([x,y],i)=>
      at(x,y,line("M0-5V5",i%2?ink:yellow,6),`rotate(${i*67})`))}
    ${at(20,-54,`<path d="M2-78H38L6-41H30L-24 9-8-30H-33Z" fill="${yellow}"/>`,
      `rotate(${-8+8*wave(p,.25)}) scale(${.97+.1*wave(p,0,2)})`)}
    </g>`;
  const words = (shadow: boolean) => type("HAPPY",82,shadow ? ink : yellow,0,-3)+type("BIRTHDAY",59,shadow ? ink : "#fffce8",65,-3);
  return bg("#eb3546")+`
    <defs><pattern id="print" width="11" height="11" patternUnits="userSpaceOnUse">
      ${disk(2.3,"#ae244f",3,3)}</pattern></defs>
    ${bg("url(#print)")}
    <path fill="#4234ad" stroke="${ink}" stroke-width="6" d="M274 55L640 7V244L304 301Z"/>
    ${at(164,163,`<polygon points="${pow}" fill="${yellow}" stroke="${ink}" stroke-width="6"/>`)}
    ${at(164,187+6*wave(p),slice,`rotate(${-14+3*wave(p)})`)}
    ${at(467,150,`<g stroke-linejoin="round" paint-order="stroke">
      ${at(-2,6,`<g stroke="${ink}" stroke-width="16">${words(true)}</g>`)}
      <g stroke="${ink}" stroke-width="10">${words(false)}</g></g>`,"rotate(-9) skewX(-14)")}
    ${list([[45,55],[302,90],[256,275],[376,59],[567,265]],([x,y],i)=>
      at(x,y,`<g fill="white" stroke="${ink}" stroke-width="7">${star}</g>`,
      `rotate(${i*22+22*wave(p)}) scale(${.39+.11*wave(p,i*.33,2)})`))}
    ${line("M399 248L555 224",yellow,5)}`;
}

// A melting mint ice-cream cake under a tipped waffle cone.
function sundae(p: number) {
  const ink = "#34223f", pink = "#f45489", mint = "#52e7be", cream = "#fffadf";
  const confetti = ["#ffcd32","#ed3976","#6f59eb",cream];
  const cone = `<path d="M0-107L-45 0H45Z" fill="#c27534" stroke="#743b2b" stroke-width="4" stroke-linejoin="round"/>
    <path d="M0-106L-45 0H45Z" fill="url(#waffle)"/>`;
  const drip = (x: number, i: number) => {
    const length = 21+12*wave(p,i*.17,1);
    return at(x,182,`<path d="M-16 0Q-9 1-9 11V${length}a9 9 0 0 0 18 0V11Q9 1 16 0Z" fill="${ink}"/>`);
  };
  return bg("#9bf7de")+`
    <defs><pattern id="waffle" width="19" height="19" patternUnits="userSpaceOnUse">
      ${line("M0 0L19 19M0 19L19 0","#ffbb57",3)}</pattern></defs>
    ${list(range(4),i=>at(0,i*90,line("M-50 0Q0-25 50 0T150 0T250 0T350 0T450 0T550 0T650 0","#76ebce",17)))}
    ${at(176,129,`<g stroke="${ink}" stroke-width="11" paint-order="stroke" stroke-linejoin="round">
      ${type("Happy",78,cream,0,-4)}${type("Birthday",69,pink,86,-4)}</g>`,"rotate(-5)")}
    ${at(177,251,line("M-91 0Q-73-20-55 0T-19 0T17 0T53 0T89 0",ink,6),"rotate(-4)")}
    <ellipse cx="478" cy="276" rx="140" ry="19" fill="#439f9b"/>
    <ellipse cx="478" cy="269" rx="140" ry="19" fill="${pink}"/>
    <ellipse cx="478" cy="264" rx="140" ry="19" fill="${cream}"/>
    <path d="M375 161H581V258Q478 280 375 258Z" fill="#6c3542"/>
    ${list([182,219],(y,i)=>at(375,y,`<path d="M0 0Q103 22 206 0V26Q103 48 0 26Z" fill="${i?mint:pink}"/>`))}
    ${list(range(16),i=>at(381+i*12,236+9*Math.sin(i*.21),line("M-2-2L2 2",ink,4),`rotate(${i*63})`))}
    <rect x="372" y="150" width="212" height="34" rx="13" fill="${ink}"/>
    ${list([388,424,461,499,536,569],drip)}
    ${at(495,121,cone,`rotate(${27+4*wave(p)})`)}
    ${list([[419,141,"#ff86b0"],[535,144,"#ffcc5a"],[476,129,mint]] as const,([x,y,c])=>
      at(x,y,disk(40,c)+disk(12,c,-34,13)+disk(15,c,34,10)+line("M-26-14Q-22-24-11-28",cream,6)))}
    ${list(range(24),i=>{
      const t=(p+i*.173)%1;
      return at(381+(i*47)%193,18+144*t,line("M0-4V4",confetti[i%4],5),`rotate(${i*59+p*360})`);
    })}
    ${gleam(p,[[52,66],[171,36],[302,66],[369,118],[426,61],[592,72],[616,222]],cream)}`;
}

// A high-top floats above a racing stripe. Only the shoe and its shadow move together.
function kicks(p: number) {
  const ink = "#101b42", court = "#204ce3", pop = "#d5ff39", paper = "#fffcf2";
  const shoe = `<g stroke="${ink}" stroke-width="4" stroke-linejoin="round">
    <path d="M-128 31Q-125 8-84 5L-4-58L-12-96L24-105L47-89L96-97Q116-102 114-81L120 29L83 52L-116 53Z" fill="${paper}"/>
    <path d="M1-54L-12-96L24-105L42-76L105-90L112-53L45-26Z" fill="${ink}"/>
    <path d="M28-69Q48-57 108-90L114-54L50-28Z" fill="${court}"/>
    <path d="M69-38L115-54L121 41L60 42L84 9Z" fill="${court}"/>
    <path d="M-128 37Q-135 12-87 5Q-61 6-55 36Z" fill="${court}"/>
    <path d="M-95 6L3-78L33-52L-61 18Z" fill="${court}"/>
    <path d="M-130 28Q-76 44 118 26L124 56Q-14 72-113 58Q-140 55-130 28Z" fill="${paper}"/>
    <path d="M-131 45Q-62 62 123 44L123 59Q-32 77-114 61Q-128 58-131 45Z" fill="${pop}"/>
    ${disk(22,paper,76,-43)}
    </g>
    ${at(76,-44,`<g fill="${court}">${star}</g>`,"scale(.38)")}
    <path d="M26-29L62-29L30-7H58L-22 26L5 3H-19Z" fill="${pop}" stroke="${ink}" stroke-width="3"/>
    ${list(range(5),i=>at(-67+i*16,-10-i*13,
      disk(6,ink,10,6)+line("M-9-5L10 6",paper,6)))}
    ${line("M91 14h26M95 2h22",pop,6)}
    ${line("M-118 25q8-10 22-11",paper,3)}
    ${list(range(6),i=>line(`M${48+i*11} 55l2-6`,ink,2))}`;
  const checks = list(range(40),i=>`<rect x="${i*16}" y="${i%2*16}" width="16" height="16" fill="${ink}"/>`);
  return bg(court)+`
    <path fill="${ink}" d="M433 0H625L453 320H261Z"/>
    <path fill="${pop}" d="M518 0H583L411 320H346Z"/>
    ${at(0,0,checks)}${at(0,288,checks)}
    ${at(174,153,type("HAPPY",90,paper,0,-6)+type("BIRTHDAY",66,pop,66,-4),"skewX(-12) scale(.94 1.1)")}
    ${at(94,55,list(range(4),i=>at(28*i,0,`<path d="M-23-9H-6L4 0L-6 9H-23L-13 0Z" fill="${pop}"/>`)))}
    ${line("M45 244H272M35 254H195",paper,4)}
    ${at(473,263,`<ellipse rx="${111-10*wave(p)}" ry="9" fill="${ink}" opacity=".54"/>`)}
    ${at(474,169-8*wave(p),shoe,`rotate(${-15+3*wave(p,.25)})`)}
    ${gleam(p,[[347,72],[398,122],[599,241],[618,119],[278,51]],paper)}`;
}

// Ice bobs in a cup of fruit tea while tapioca pearls bounce at the bottom.
function boba(p: number) {
  const ink = "#55233e", tea = "#ff93a9", syrup = "#e23862", milk = "#fff6da";
  const cup = `
    <path fill="${milk}" stroke="${ink}" stroke-width="5" d="M-85-66H85L63 108Q0 133-63 108Z"/>
    <path fill="${tea}" d="M-76-48Q-16-24 75-49L57 102Q0 123-57 102Z"/>
    <path fill="${syrup}" d="M-66 41Q-50 87-1 67T62 49L57 102Q0 123-57 102Z"/>
    ${line("M12 75L40-134",ink,25)}${line("M12 75L40-134","#ffbd40",16)}
    ${line("M31-116l12-6M28-96l12-6",milk,5)}
    ${list([-47,-10,42],(x,i)=>at(x,-30+4*wave(p,i/3),
      '<rect x="-15" y="-15" width="30" height="30" rx="7" fill="#ffffff80"/>'+line("M-9 0V-8H1","white",3),`rotate(${i*35-16+5*wave(p,i/3)})`))}
    ${list(range(9),i=>at(-47+(i%5)*23+(i>4?11:0),89-(i>4?22:0)-4*wave(p,i*.24,2),
      disk(11,ink)+disk(3,"#ffffff88",-3,-4)))}
    <rect x="-92" y="-77" width="184" height="25" rx="10" fill="${milk}" stroke="${ink}" stroke-width="5"/>
    ${line("M-81-62H80",tea,6)}
    ${line("M-64-35L-53 46",milk,5)}
    ${disk(41,milk,0,14)}${disk(34,"#ffce52",0,14)}
    ${list([-11,11],x=>line(`M${x} 2v10`,ink,6))}
    ${line("M-17 21Q0 42 17 21",ink,4)}`;
  const daisy = list(range(6),i=>at(0,0,disk(9,milk,0,-12),`rotate(${i*60})`))+disk(8,"#ffb730");
  return bg("#ffc4ba")+`
    ${disk(148,"#f7778f",157,154)}
    ${list(range(3),i=>at(0,269+i*19,line("M-40 0Q0-21 40 0T120 0T200 0T280 0T360 0T440 0T520 0T600 0T680 0",i===1?milk:tea,10)))}
    <ellipse cx="155" cy="295" rx="103" ry="12" fill="#c35168"/>
    ${at(157,168,cup,`rotate(${-11+3*wave(p)})`)}
    ${at(459,127,`<g stroke="${milk}" stroke-width="11" stroke-linejoin="round" paint-order="stroke">
      ${type("Happy",81,ink,0,-5)}${type("Birthday!",65,syrup,78,-4)}</g>`,"rotate(-6)")}
    ${list([[47,62],[268,223],[574,45],[412,247]],([x,y],i)=>at(x,y,daisy,`rotate(${60*p}) scale(${i%2?.7:1})`))}
    ${gleam(p,[[52,187],[242,48],[314,106],[513,242],[611,206]],milk)}`;
}

// Chasing bulbs, searchlights and popcorn frame a two-line cinema marquee.
function cinema(p: number) {
  const navy = "#101634", red = "#cc293b", gold = "#ffb433", butter = "#fff1b7";
  const kernel = disk(13,"#ffbf50",0,3)+disk(10,butter,-9,0)+disk(11,butter,8,1)
    +disk(10,butter,0,-10)+line("M-3-4L1 0L5-4","#ffa52d",3);
  const tub = `
    <path d="M-57 0L-42 109H42L57 0Z" fill="white" stroke="${navy}" stroke-width="4"/>
    ${list([-2,-1,0,1,2],i=>`<path d="M${i*21-9} 0h18L${i*16+7} 108h-14Z" fill="${red}"/>`)}
    ${list(range(12),i=>at(-45+i%4*29+6*Math.sin(i),-4-Math.floor(i/4)*16+7*Math.cos(i),kernel,`rotate(${71*i})`))}
    ${line("M-55 1H55",red,10)}
    ${at(0,42,`<g fill="${gold}" stroke="${navy}" stroke-width="4">${star}</g>`,"scale(.65)")}`;
  const row = list(range(19),i=>disk(5,(i+Math.floor(p*10))%2?butter:"#ff8036",122+i*22));
  const side = list(range(7),i=>disk(5,(i+Math.floor(p*10))%2?butter:"#ff8036",0,94+i*22));
  return bg(navy)+`
    ${list([-1,1],s=>at(320+285*s,339,'<path d="M0 0L-54-445H54Z" fill="#87bfff" opacity=".22"/>',`rotate(${-s*(29+8*wave(p))})`))}
    ${gleam(p,[[44,95],[143,31],[558,45],[606,143],[179,292],[466,284]])}
    <rect x="82" y="52" width="476" height="216" rx="27" fill="${red}" stroke="${gold}" stroke-width="5"/>
    <rect x="108" y="78" width="424" height="164" rx="7" fill="${butter}" stroke="${navy}" stroke-width="4"/>
    ${at(0,65,row)}${at(0,255,row)}${at(95,0,side)}${at(545,0,side)}
    ${line("M110 160H530","#e9b46c",3)}
    ${at(320,147,type("HAPPY",77,red,0,2)+type("BIRTHDAY",69,navy,77,-2))}
    ${list([-1,1],s=>at(320+s*164,120,`<g fill="${red}">${star}</g>`,"scale(.44)"))}
    ${list([-1,1],s=>at(320+s*260,235,tub,`rotate(${s*15})`))}
    ${list(range(6),i=>{
      const t=(p+i*.34)%1;
      return at((i%2?640:0)+(i%2?-1:1)*(13+72*t),223-109*Math.sin(Math.PI*t),kernel,`scale(.7) rotate(${i*49+360*t})`);
    })}`;
}

// A breaking wave curls around the sun as gulls glide above the spray.
function tide(p: number) {
  const sea = "#007d91", deep = "#103b57", foam = "#fffae7", sky = "#ffe5b0";
  const crest = `
    <path fill="${foam}" d="M-25 209C61 195 57 54 171 66Q202 48 221 72Q252 64 261 96Q298 95 287 132Q309 159 273 171Q253 118 198 151Q149 188 203 238L-25 303Z"/>
    <path fill="${sea}" d="M-18 194C67 177 57 62 178 79Q154 81 139 98Q246 55 273 142C238 111 181 135 184 181Q188 250 348 270L267 326H-18Z"/>
    <path fill="#39cbbb" d="M-8 207Q49 192 94 124C52 216 12 233-8 238ZM42 312Q101 270 131 170Q100 226 39 246Q62 252 83 240Z"/>
    <path fill="${deep}" d="M247 124C134 127 141 238 62 303H425C245 271 108 161 247 124Z"/>
    ${line("M-4 259C104 202 68 103 200 99M78 289C155 220 111 139 198 117M191 139Q111 206 250 270",foam,4)}
    ${line("M22 199Q67 164 78 129M109 281Q145 239 150 191","#91f1d2",5)}
    ${list([[178,62,13],[239,88,19],[266,114,15],[280,157,12],[143,71,11],[116,82,7]],([x,y,r])=>disk(r,foam,x,y))}`;
  return bg(sky)+`
    ${disk(98,"#ff784d",198,133)}
    ${list(range(6),i=>line(`M61 ${131+i*14}h250`,sky,i+2))}
    <path d="M0 207H640V320H0Z" fill="#39cbbb"/>
    ${list(range(23),i=>line(`M${(i*83)%633+9*wave(p,i*.23)} ${213+(i*13)%54}h${8+i%5*11}`,i%2?foam:sea,3))}
    ${at(456,95,`<g class="serif" stroke="${deep}" stroke-width="1.5">
      ${type("Happy",81,deep,0,-3)}${type("Birthday",83,deep,86,-4)}</g>`,"rotate(-5)")}
    ${at(0,4*wave(p,.25),crest)}
    ${list(range(13),i=>{
      const t=(p+i*.31)%1;
      return at(86+(i*47)%185+49*t,70+i%3*24-47*Math.sin(t*Math.PI),
        disk((4+i%5)*Math.sin(t*Math.PI),foam));
    })}
    ${list([[48,43],[84,26],[302,37]],([x,y],i)=>at(x+6*wave(p,i*.11),y+5*wave(p,i*.4),
      line("M-14-4Q-5-5 0 3Q6-6 15-5",deep,3),`rotate(${i*14-13})`))}
    ${list([foam,sea,deep],(color,i)=>at(-11+10*wave(p,i*.15),254+i*19,
      `<path d="M-20 0Q61-26 146 0T312 0T478 0T644 0T810 0V80H-20Z" fill="${color}"/>`))}
    ${gleam(p,[[329,219],[420,235],[564,222],[276,200]],foam)}`;
}

// Two jewel-toned butterflies open and close their wings in a moonlit garden.
function wings(p: number) {
  const night = "#24153f", violet = "#864acf", rose = "#ff84bf", light = "#ffe6a0";
  const wing = `
    <path d="M1 5C38-35 73 28 42 53Q8 79 1 5Z" fill="${violet}" stroke="${night}" stroke-width="4"/>
    <path d="M4 4C21-18 54 14 39 35Q21 57 4 4Z" fill="${rose}"/>
    <path d="M0 5C4-35 53-85 85-79C94-54 72-9 49 1Q25 14 0 5Z" fill="${violet}" stroke="${night}" stroke-width="5"/>
    <path d="M7 2Q32-46 73-64Q57-5 7 2Z" fill="${rose}"/>
    <path d="M5 1Q40-26 51-23Q42-7 5 1Z" fill="${light}"/>
    ${line("M4 5L70-62M6 8L36 44M4 7L50 21",night,2.5)}
    ${list([[75,-49],[68,-33],[58,-18],[46,-7],[48,31],[39,45],[27,47]],([x,y])=>disk(3,light,x,y))}
    ${disk(8,night,32,20)}${disk(4,light,32,20)}`;
  const butterfly = (phase: number) =>
    list([-1,1],s=>at(0,0,wing,`scale(${s*(.8+.2*wave(p,phase))} 1)`))
    +line("M0-10Q-3-32-17-34M0-10Q3-32 17-34",light,2)
    +line("M0-11V25",night,10)+line("M0-10V21",light,4);
  const sprig = line("M0 0Q6-57-2-119","#8187cc",2)+list(range(8),i=>
    at(1,-9-13*i,'<path fill="#6561ac" d="M0 0Q4-28 33-29Q30-6 0 0Z"/>',`scale(${(i%2?1:-1)*(1-i*.055)} ${1-i*.055})`));
  return `<defs><radialGradient id="garden"><stop stop-color="#573487"/><stop offset="1" stop-color="${night}"/></radialGradient></defs>
    ${bg("url(#garden)")}
    ${list(range(54),i=>disk(i%3===0?2:1,"#f4c4ff",i*139%640,i*i*13%320))}
    ${list([-1,1],s=>at(320,160,
      at(285,183,sprig,"rotate(-44) scale(1.4)")+at(316,148,sprig,"rotate(-6) scale(1.6)")
      +at(239,176,sprig,"rotate(-80)")+at(244,-170,sprig,"rotate(108)"),`scale(${s} 1)`))}
    ${at(320,44,`<path d="M19-23A29 29 0 1 0 24 18A23 23 0 0 1 19-23Z" fill="${light}"/>`,"rotate(-24)")}
    ${at(320,140,`<g class="serif">${type("Happy",76,light,0,-3)}${type("Birthday",84,"#fff6ff",84,-4)}</g>`)}
    ${line("M231 264Q272 276 305 264M335 264Q368 276 409 264",light,2)}
    ${at(320,264,glint(light))}
    ${at(106,127+5*wave(p),butterfly(.125),"rotate(-24) scale(.84)")}
    ${at(534,125-5*wave(p),butterfly(.32),"rotate(29) scale(.81)")}
    ${gleam(p,[[51,38],[89,221],[160,178],[246,52],[378,35],[460,75],[548,212],[600,48],[204,254],[444,261]],light)}`;
}

export const teenLoops: Record<string, Loop> = {
  vinyl: { frames: 20, delay: 100, draw: vinyl },
  afterglow: { frames: 20, delay: 120, draw: afterglow },
  collage: { frames: 16, delay: 120, draw: collage },
  swish: { frames: 24, delay: 80, draw: swish },
  orbit: { frames: 20, delay: 110, draw: orbit },
  neon: { frames: 20, delay: 100, draw: neon },
  velvet: { frames: 20, delay: 100, draw: velvet },
  quest: { frames: 20, delay: 100, draw: quest },
  popart: { frames: 20, delay: 100, draw: popart },
  sundae: { frames: 20, delay: 100, draw: sundae },
  kicks: { frames: 20, delay: 100, draw: kicks },
  boba: { frames: 20, delay: 110, draw: boba },
  cinema: { frames: 20, delay: 110, draw: cinema },
  tide: { frames: 18, delay: 130, draw: tide },
  wings: { frames: 16, delay: 140, draw: wings },
};
