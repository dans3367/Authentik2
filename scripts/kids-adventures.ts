// Five new 640 × 320 scenes for the Kids library. Draw the opening frame as
// a complete birthday card so the greeting also works in static email clients.
import { at, eye, list, part, smile, smooth, wave, type Loop } from "./toddler-cards";

const ink = "#192048";
const sky = (fill: string) => `<path fill="${fill}" d="M0 0h640v320H0Z"/>`;
const dot = (x: number, y: number, r: number, color: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const stroke = (d: string, color: string, width = 3) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const text = (x: number, y: number, size: number, color: string, label: string) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" letter-spacing="-2">${label}</text>`;
const flash = '<path d="M0-14Q2-2 12 0Q2 2 0 14Q-2 2-12 0Q-2-2 0-14" fill="#fff5a0"/>';
const star = '<path d="M0-16 5-5 17-4 8 4 10 16 0 10-10 16-8 4-17-4-5-5Z" fill="#ffd043" stroke="#ffd043" stroke-linejoin="round" stroke-width="3"/>';
const cloud = '<path d="M-56 0a15 15 0 0 1 17-23 26 26 0 0 1 51-6 18 18 0 0 1 26 9 12 12 0 0 1 16 20Z" fill="#fffaee"/>';
function sparks(p: number, spots: number[][]) {
  return list(spots, ([x, y], i) => at(x, y, flash, `scale(${.8 + .32 * wave(p, i * .31, 2)})`));
}

// A star-sailed pirate ship pitches on the swells while its pennant ripples.
function pirate(p: number) {
  const tide = (y: number, phase: number, color: string) => at(11 * wave(p, phase), y,
    `<path d="M-64 0${"q16-16 32 0t32 0".repeat(12)}v100H-64Z" fill="${color}"/>`);
  const flag = 6 * wave(p, 0, 2);
  const ship = `
    ${stroke("M-100 30L-98-105M28 30V-171M-96-97L27-153 123 15", "#733245", 4)}
    ${stroke("M-166 12L-89 43", "#82334a", 8)}
    <path d="M-95-103Q-130-49-145 5Q-117-5-91 9Z" fill="#ffeeba"/>
    <path d="M-98-94Q-116-56-119-10L-96-14Z" fill="#ff6862"/>
    <path d="M27-170Q48-180 67-167T117 ${-165 + flag}L99 ${-145 + flag}L117 ${-126 + flag}Q92 ${-118 + flag} 67-129T27-131Z" fill="${ink}"/>
    ${at(56,-151,star,"scale(.68) rotate(12)")}
    ${dot(28,-173,6,"#ffbc2e")}
    <path d="M-62-113H100Q74-56 102-2Q5-28-86 1Q-90-64-62-113" fill="#fff7d9"/>
    <path d="M-62-113H-37Q-65-61-64-5L-86 1Q-90-64-62-113M67-113H100Q74-56 102-2L73-9Q50-63 67-113" fill="#f64d4d"/>
    ${stroke("M-70-113H107", "#7e3445", 7)}
    ${at(6,-65,'<circle r="32" fill="#f88642"/>'+star,"rotate(-10)")}
    ${stroke("M-94 16V4H-33V25M-75 4V17M-55 4V19M61 21V-6H130V15M83-6V19M106-6V16","#893849",4)}
    <path fill="#8b3844" d="M-143 8Q-68 22 30 17L56 6H139L124 68H-92Q-123 53-143 8"/>
    <path fill="#522c46" d="M-128 36Q15 59 132 30L115 71H-90Z"/>
    ${stroke("M-144 8Q-68 22 30 17L56 6H139","#ffc542",8)}
    ${list([-81,-40,1,42,83], (x,i) => dot(x,i===4?28:36,10,"#ffb741")+dot(x,i===4?28:36,6,ink))}
  `;
  return sky("#ff956a") + dot(140,151,121,"#ffba64") + dot(140,151,95,"#ffe375") + `
    <path d="M0 214L62 188 109 220 222 191 308 232 419 208 477 236 640 194V320H0Z" fill="#ec7163"/>
    ${at(29,111,cloud,"scale(.67)")}${at(613,62,cloud,"scale(.82)")}
    ${list([0,1,2],i=>at(65+40*i,50+17*(i%2)+4*wave(p,i*.12),
      stroke("M-11-4Q-3-5 0 2Q5-6 12-4",ink,2.6),`rotate(${-12+i*10})`))}
    ${tide(235,.25,"#189fa6")}
    ${at(177,207+6*wave(p),ship,`rotate(${-3+4*wave(p,.23)})`)}
    ${tide(253,.56,"#096b85")}${tide(284,0,"#154665")}
    ${list([32,115,202,283,384,481,591], (x,i)=>at(x+13*wave(p,i*.17),i%2?303:271,stroke("M-17 0h28m9 0h5","#5dced1",4)))}
    ${at(464,138,`<g stroke="#632547" stroke-width="7" stroke-linejoin="round" paint-order="stroke">
      ${text(0,-17,68,"#fff6dc","Happy")}${text(0,56,62,"#ffdc57","Birthday!")}</g>`,"rotate(-6)")}
    ${sparks(p,[[326,60],[533,48],[594,108],[369,215],[539,228],[46,176]])}`;
}

// The ball spins on its way into the top corner. A short burst marks the hit.
function goal(p: number) {
  const kick = smooth(part(p,.08,.55));
  const bounce = part(p,.55,1);
  const size = 1 - .52 * kick + .52 * smooth(bounce);
  const x = 433 + 112 * kick - 112 * smooth(bounce);
  const y = 210 - 106*kick - 58*4*kick*(1-kick) + 106*bounce*bounce + 43*wave(bounce,.0,.5)**2;
  const hit = Math.sin(Math.PI * part(p,.48,.8));
  const net = `<defs><pattern id="net" width="24" height="24" patternUnits="userSpaceOnUse">
    <path d="M0 0L24 24M0 24L24 0" fill="none" stroke="#91e4dd" stroke-width="2"/></pattern></defs>
    <path d="M378 63H591L614 242H367Z" fill="url(#net)"/>
    ${stroke("M365 254L378 63H591L614 254","#366799",14)}
    ${stroke("M365 250L378 63H591L614 250","#fff",9)}`;
  const ball = `<circle r="64" fill="white" stroke="${ink}" stroke-width="5"/>
    <path fill="#c8d6ff" d="M-61 14Q15 75 59-22A63 63 0 0 1-61 14"/>
    ${list([0,72,144,216,288],r=>at(0,0,`
      <path d="M0-21V-40L-19-54M0-40L19-54" fill="none" stroke="${ink}" stroke-width="2.5"/>
      <path fill="${ink}" d="M0-36L-20-49-17-61Q0-66 17-61L20-49Z"/>`,`rotate(${r})`))}
    <path d="M0-24L23-7 14 20H-14L-23-7Z" fill="${ink}"/>`;
  return sky("#18387d") + `
    <path fill="#1a519b" d="M0 0h119l225 159L268 0h75l35 159L513 0H640L392 187 640 106V223H0Z"/>
    ${list(Array.from({length:44},(_,i)=>i),i=>dot(6+i*15,186+12*wave(i*.38),5,["#14bfbb","#479de3","#ff9b49"][i%3]))}
    <path fill="#19bb86" d="M0 202H640V320H0Z"/>
    <path fill="#12a67d" d="M0 215H640V235H0ZM0 264H640V298H0Z"/>
    ${stroke("M0 248H640M80 248L5 320M285 248L186 320","#9aecbd",4)}
    ${net}
    ${at(182,145,`<g stroke="#142559" stroke-width="12" stroke-linejoin="round" paint-order="stroke">
      ${text(0,-5,79,"#fff","HAPPY")}${text(0,56,58,"#d9ff44","BIRTHDAY!")}</g>
      <path d="M-150 77L145 66L120 80H-156Z" fill="#ff7c45"/>`,"rotate(-7) skewX(-12)")}
    ${list([[50,63],[217,34],[303,35],[338,78],[117,278],[282,270],[602,31],[493,33],[605,182],[547,265]],([cx,cy],i)=>
      at(cx,cy+10*wave(p,i/9),stroke("M0-6V6",["#fb6967","#dbff46","#5de6fa"][i%3],6),`rotate(${i*40+50*wave(p,i/6)})`))}
    <ellipse cx="${x}" cy="280" rx="${54*size}" ry="${8*size}" fill="#106868"/>
    ${at(x,y,list([0,45,90,135,180,225,270,315],r=>at(0,0,stroke("M0-44V-68","#fff04b",7),`rotate(${r})`)),`scale(${hit})`)}
    ${at(x,y,ball,`scale(${size}) rotate(${360*p})`)}`;
}

// A tiny dragon lends a spark to the birthday candle.
function dragon(p: number) {
  const flap = wave(p, 0, 2);
  const puff = Math.sin(Math.PI * part(p,.1,.6));
  const mint = "#48d6ae";
  const deep = "#137c84";
  const wing = `<path d="M0 0Q25-91 92-93Q62-66 82-36Q48-44 44-7Q20-20 0 0" fill="#ff95ae" stroke="${deep}" stroke-width="7" stroke-linejoin="round"/>
    ${stroke("M4-4Q33-58 82-86M43-12L80-83",deep,4)}`;
  const head = `
    <path fill="#ffa746" d="M-32-34Q-55-44-48-77Q-37-56-11-56M33-36Q65-50 56-84Q42-59 13-55"/>
    <path fill="${deep}" d="M15-40L12-73 38-51 57-64 57-34 80-38 65-13 83 1 58 14"/>
    <path fill="${mint}" d="M-48-4C-53-69 48-83 58-15Q76 46-21 44L-64 39Q-86 35-80 10Q-76-6-48-4"/>
    <path fill="#c3f7bb" d="M-79 16Q-42 9-23 27Q-6 39 30 31Q13 50-53 44Q-79 45-79 16"/>
    <path fill="${mint}" d="M31-25Q55-50 87-48Q82-21 48-10"/>
    ${stroke("M52-26L70-37",deep,4)}
    ${dot(-66,7,4,deep)}${dot(-49,5,3,deep)}
    ${eye(-8,-10,11,puff>.85 ? 0 : 1)}
    ${dot(12,8,8,"#ff92a5")}
    ${list([0,1,2],i=>dot(18+i*8,-25+8*(i%2),3,deep))}
    <path d="M-43 34L-36 45-31 34" fill="white"/>
    ${smile(-49,25,55,ink,3)}`;
  const cake = `
    <path fill="#ff597b" d="M-45 0H45L35 48H-35Z"/>
    ${list([-3,-2,-1,0,1,2,3],i=>stroke(`M${i*12} 0L${i*9} 42`,"#be326c",5))}
    <path fill="#fff6df" d="M-46 8Q-59-10-36-21Q-41-33-19-37Q-5-58 22-39Q44-40 37-21Q58-12 46 7Q35 18 21 8Q0 24-17 8Q-35 20-46 8"/>
    ${stroke("M0-45V-80","#a950b9",12)}
    ${stroke("M-4-71l8-5M-4-56l8-5","white",4)}
    ${list([-32,-16,0,16,32],(x,i)=>stroke(`M${x} ${i%2?-25:-8}l5 3`,i%2?"#fd7473":"#27bea7",5))}`;
  return sky("#dec3ff") + `
    ${dot(505,139,119,"#ffe3ac")}
    ${at(78,62,cloud,"scale(.75)") }${at(591,92,cloud)}
    <path fill="#b094ef" d="M0 260L54 234V205L73 166 92 205V231H131V210H155V235H179V208H206V237H229V185L251 132 273 185V252L380 272 640 209V320H0Z"/>
    <path fill="#9775db" d="M0 269Q90 228 255 272Q495 206 640 250V320H0Z"/>
    <path fill="#7552b4" d="M0 284Q157 251 327 278Q531 238 640 268V320H0Z"/>
    ${at(171,130,`<g stroke="#fff7e9" stroke-width="9" stroke-linejoin="round" paint-order="stroke">
      ${text(0,-17,73,"#5d3296","Happy") }${text(0,58,62,"#b62b78","Birthday!")}</g>`,"rotate(-5)")}
    <ellipse cx="474" cy="283" rx="142" ry="12" fill="#523891"/>
    ${at(511,203,wing,`rotate(${flap*11})`)}
    <path d="M489 250Q574 283 605 218Q620 297 498 280Z" fill="#179d90"/>
    ${at(605,218,star,"scale(.84)")}
    <path fill="${mint}" d="M467 135Q438 248 459 271Q492 300 554 268Q569 244 513 142"/>
    <path fill="#fff4a6" d="M463 168Q423 299 505 275Q531 248 471 166Z"/>
    ${stroke("M464 212l22 4M463 233l33 4M468 254l23 3","#f5c768",4)}
    ${stroke("M513 201Q506 228 481 226","#169987",22)}
    ${stroke("M512 198Q505 221 480 222",mint,18)}
    ${stroke("M533 246L523 270H500",deep,28)}
    ${at(479-10*puff,119+5*puff,head,`rotate(${-4-7*puff})`)}
    ${at(358,238,cake)}
    ${at(358,155,`<path fill="#ff6827" d="M0 0Q-20-9 2-36Q22-6 0 0"/><path fill="#fff261" d="M0 0Q-10-6 1-22Q11-6 0 0"/>`,
      `rotate(${-6+flap*9-28*puff}) scale(${.84+.35*puff})`)}
    ${list([0,.1,.2],t=>{const s=part(p,.08+t,.42+t);return dot(396-39*s,150-24*Math.sin(Math.PI*s)-13*s,5*Math.sin(Math.PI*s),"#ff792f")})}
    ${sparks(p,[[301,52],[358,89],[214,231],[49,214],[571,42],[587,183],[630,147]])}`;
}

// The wheels turn as track markings pass the kart.
function racer(p: number) {
  const tire = `${dot(0,0,40,ink)}${dot(0,0,28,"#53506d")}${dot(0,0,21,"#fff3c2")}
    ${list([0,120,240],r=>at(0,0,stroke("M0-16V-5",ink,9),`rotate(${r+360*p})`))}
    ${dot(0,0,8,"#ee4458")}`;
  const fox = `
    <path d="M-44-30Q-75-122-7-54M24-50Q75-123 48-23" fill="#ff9238" stroke="${ink}" stroke-width="6"/>
    <path d="M-43-59L-39-33-19-48M48-62L29-48 45-36" fill="${ink}"/>
    ${dot(0,0,62,ink)}${dot(0,0,57,"#197ccb")}
    <path fill="#66deed" d="M-52-22Q-31-66 16-54L42-31Z"/>
    <path fill="#ff9632" stroke="${ink}" stroke-width="6" d="M-30 0Q-31-42 15-37Q62-40 62-1L77 18Q35 67-34 20Z"/>
    <path fill="#fff6df" d="M-28 2Q10 2 22 25Q39 7 60 1L72 17Q36 62-29 18Z"/>
    ${eye(10,-3,7)}${eye(49,-7,7)}
    ${dot(33,11,7,ink)}${smile(32,21,19)}
    ${stroke("M-37-26L60-41",ink,12)}${stroke("M-37-29L60-44","#33c9eb",6)}
    ${dot(-40,0,20,ink)}${dot(-40,0,15,"#26cbea")}
    ${at(-40,0,star,"scale(.56)")}`;
  const kart = `
    ${stroke("M-127-39L-109 13M-152-43H-100",ink,13)}
    ${stroke("M-152-46H-100","#ff4951",9)}
    ${stroke("M-15 6L-29-42","#1375c2",47)}
    ${at(-35,-89,fox,`rotate(${3*wave(p,0,2)})`)}
    ${stroke("M61-4L36-45M25-30L49-56",ink,10)}
    ${stroke("M-15-34L30-40",ink,25)}
    ${stroke("M-15-35L30-41","#ff942c",17)}${dot(29,-41,13,"white")}
    <path fill="#ff454c" stroke="${ink}" stroke-width="6" d="M-128-22H-58L-35-8H44L67-32Q134-31 153 19L157 32H-128Z"/>
    <path d="M-76 13L-2 3 18 8 82-18 55 13 15 23H-65ZM131-5L139 8H116L109-6Z" fill="#ffe942"/>
    ${stroke("M-115 34H155",ink,10)}
    ${dot(-3,7,23,"white")}${at(-3,7,star,"rotate(-13) scale(.94)")}
    ${at(-86,24,tire)}${at(93,24,tire)}`;
  return sky("#ffb82b") + `
    <defs><pattern id="finish" width="40" height="40" patternUnits="userSpaceOnUse">
      <path fill="white" d="M0 0H40V40H0Z"/><path fill="${ink}" d="M0 0H20V20H0ZM20 20H40V40H20Z"/></pattern></defs>
    <path fill="#ff8527" d="M0 34L343 0 0 89ZM0 244L640 32V214H0Z"/>
    <path fill="url(#finish)" d="M0 0h640v40H0Z"/>
    <path fill="#52426b" d="M0 240L640 213V320H0Z"/>
    ${stroke("M0 240L640 213","#fffbd9",7)}
    ${list([0,1,2,3,4],i=>stroke(`M${i*180-180*p} 304h95`,"#ffc730",7))}
    ${list([0,1,2,3],i=>stroke(`M${345-90*((p+i*.27)%1)} ${79+42*i}h96`,"#fff498",7))}
    ${at(166,144,`<g stroke="${ink}" stroke-width="11" stroke-linejoin="round" paint-order="stroke">
      ${text(0,-2,75,"#ff5258","HAPPY") }${text(0,56,55,"#fff","BIRTHDAY!")}</g>`,"rotate(-8) skewX(-18)")}
    <ellipse fill="${ink}" cx="468" cy="284" rx="147" ry="8"/>
    ${list([0,.3,.65],(t,i)=>dot(328-64*((p+t)%1),264+8*i-12*((p+t)%1),15*(1-(p+t)%1),"#ffefcf"))}
    ${at(469,219+2*wave(p,0,2),kart)}`;
}

// Jellyfish pulse through a bed of branching coral.
function reef(p: number) {
  const jelly = (phase: number, cap: string, rim: string, glow: string) => {
    const beat = wave(p,phase);
    return `
      ${list([-54,-27,0,27,54],(x,i)=>{
        const sway = wave(p,phase+i*.12)*15;
        return stroke(`M${x} 0q${sway} 25 0 46t${sway} ${i%2?33:49}`,i%2 ? glow : rim,10);
      })}
      ${at(0,0,`<path fill="${rim}" d="M-85 0C-84-119 84-119 85 0Q70 26 52 11Q37 32 17 14Q1 33-18 14Q-40 32-52 11Q-72 26-85 0"/>
        <path fill="${cap}" d="M-85 0C-84-119 84-119 85 0Q68 14 52 0Q37 17 17 2Q1 18-18 2Q-40 17-52 0Q-72 14-85 0"/>
        ${stroke("M-55-46Q-44-67-18-72",glow,9)}${dot(-6,-74,4,glow)}
        ${eye(-33,-29,8)}${eye(33,-29,8)}${smile(0,-21,23)}
        ${dot(-50,-17,6,rim)}${dot(50,-17,6,rim)}`,`scale(${1+.06*beat} ${1-.06*beat})`)}`;
  };
  const coral = (color: string) => stroke("M0 0Q6-33 0-98M0-36Q-35-38-36-62V-75M1-64Q26-64 26-87V-112M26-83Q51-79 51-97",color,14);
  return sky("#142157") + `
    <path d="M38 0H160L280 320H238ZM185 0H263L335 320H314ZM530 0H592L451 320H430Z" fill="#1b2e6c"/>
    ${dot(168,152,134,"#193779")}${dot(168,152,108,"#225199")}
    <path d="M0 246Q107 258 145 295Q291 249 377 269T640 234V320H0Z" fill="#263893"/>
    ${at(11,339,coral("#ca53b5"),"rotate(9)") }${at(71,343,coral("#7168f0"),"scale(.75)")}
    ${at(634,324,coral("#04b7bf"),"scale(-1 1)")}${at(544,347,coral("#f471a4"),"scale(.78)")}
    <path d="M0 295Q73 273 170 300T440 295Q576 268 640 294V320H0Z" fill="#0b1840"/>
    ${list([22,58,107,213,270,328,405,462,513,570,608],(x,i)=>
      `<circle cx="${x+4*wave(p,i*.2)}" cy="${284-270*((p+i*.37)%1)}" r="${4+i%4*2}" fill="none" stroke="#4c98ce" stroke-width="2.4"/>`)}
    ${at(164,149+12*wave(p),jelly(0,"#75f6eb","#1fc4e6","#efffff"))}
    ${at(277,222+11*wave(p,.42),jelly(.42,"#fcb9ed","#f776cc","#fff"),"rotate(14) scale(.50)")}
    ${at(46,83+8*wave(p,.7),jelly(.7,"#ffe577","#ff936a","#fff"),"rotate(-17) scale(.38)")}
    ${text(458,133,71,"#ffdb71","Happy") }${text(458,209,64,"#fff","Birthday!")}
    ${sparks(p,[[92,46],[256,85],[283,142],[372,55],[546,54],[595,131],[431,241],[154,270],[85,192]])}`;
}

export const kidsAdventures: Record<string, Loop> = {
  pirate: { frames: 16, delay: 120, draw: pirate },
  goal: { frames: 20, delay: 100, draw: goal },
  dragon: { frames: 20, delay: 100, draw: dragon },
  racer: { frames: 20, delay: 100, draw: racer },
  reef: { frames: 18, delay: 110, draw: reef },
};
