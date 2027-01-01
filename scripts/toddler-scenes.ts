// Original SVG artwork for the toddler library. The first frame of each loop
// also serves as the full greeting in email clients that don't play GIFs.
import type { AgeCardColor } from "../shared/ageCards";

const wave = (p: number) => Math.sin(2 * Math.PI * p);
const sky = (fill: string) => `<rect width="640" height="320" fill="${fill}"/>`;
const dot = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line = (d: string, stroke: string, width = 3) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const at = (x: number, y: number, body: string, angle = 0, size = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">${body}</g>`;
const word = (x: number, y: number, size: number, color: string, text: string) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" letter-spacing="-2.4">${text}</text>`;
const cloud = '<path fill="#fff" d="M-44 0a15 15 0 0 1 9-29 25 25 0 0 1 49-5 16 16 0 0 1 23 9 13 13 0 1 1 4 25Z"/>';
const sparkle = '<path fill="#ffda64" d="M0-13Q1-2 11 0 1 2 0 13-2 2-11 0-2-2 0-13Z"/>';
const ink = "#392842";
const hat = `<path d="M-25 0 0-53 25 0Q0 9-25 0" fill="#fc5962"/>
  <path d="m-16-19 5-11 20-5 5 10Z M-25 0l5-10 37-9 5 11Z" fill="#ffd659"/>
  ${dot(0,-53,8,"#ffb930")}`;
function eyes(p: number, distance: number) {
  const blink = Math.abs(p - .7) < .03;
  return [-distance, distance].map(x => blink ? line(`M${x-4} 1q4-5 8 0`, ink) :
    dot(x, 0, 5, ink) + dot(x-1, -1.6, 1.6, "white")).join("");
}
function confetti(p: number, spots: number[][]) {
  return spots.map(([x,y],i) => {
    const color = ["#fb6078", "#ffb526", "#8e74dd", "#2eb6a1"][i % 4];
    const shape = i % 3 === 2 ? dot(0,0,4,color) : line("M-2-4Q2-1 2 4",color,5);
    return at(x + 4 * wave(p+i*.24), y+8*wave(p+i*.13), shape, i*67+45*wave(p+i*.12));
  }).join("");
}

// A long-necked friend nods to a fluttering butterfly.
function dino(p: number) {
  const flower = Array.from({length: 6}, (_,i) => at(0,0,dot(0,-7,5,"#fffdf4"),i*60)).join("") + dot(0,0,5,"#ffaf31");
  const leaves = `<path fill="#157969" d="M0 0Q-79-10-74-55Q-30-59 0 0M0 0Q-45-105-7-119Q21-104 0 0"/>
    <path fill="#32af83" d="M0 0Q4-95 44-84Q52-45 0 0M0 0Q55-62 73-28Q59-4 0 0"/>`;
  const wing = '<path d="M0 0C-36-41-46 8-16 6C-38 21-6 30 0 5Z" fill="#ff7181"/><circle cx="-17" cy="-6" r="6" fill="#ffd365"/>';
  const flap = .68+.31*wave(p*3);
  const head = `
    <path d="M37-3Q75-18 53-30Q42-50 23-27Q58-57 29-61Q9-66 8-43" fill="#168976"/>
    <path d="M-56-13Q-47-64 5-59C58-56 53-9 44 20C31 61-86 57-97 29Q-111-9-56-13" fill="#40c89b"/>
    <path fill="#a5edac" d="M-98 10Q-78-11-36 5T34 32C7 59-97 56-98 24Z"/>
    ${dot(-81,9,3,"#25876e")}${dot(-63,7,3,"#25876e")}
    ${at(-12,-14,eyes(p,22))}${dot(20,5,9,"#ff9b85")}
    ${line("M-40 20Q-25 36-12 16",ink,4)}
    ${at(-4,-50,hat,12)}
  `;
  return sky("#fff1c9") + at(53,78,cloud,0,.82) + at(599,61,cloud,0,.76) + `
    <path d="M0 255Q85 203 213 259T460 251T640 219V320H0" fill="#bde791"/>
    <path d="M0 261Q109 292 259 260T640 264V320H0" fill="#80d496"/>
    ${at(202,165,word(0,-18,70,"#14675b","Happy")+word(0,51,69,"#ed6540","Birthday!"),-5)}
    ${confetti(p,[[68,95],[236,45],[329,74],[377,210],[272,244],[151,261],[362,145],[600,117]])}
    ${at(28,332,leaves,12,.84)}${at(633,332,leaves,-15,1.15)}
    <path d="M447 293Q398 313 371 280Q434 297 449 234Q455 181 491 143L546 153Q518 199 574 236Q605 286 541 292H447Z" fill="#40c89b"/>
    <path d="M453 218Q432 204 465 188Q438 169 481 162L494 174L452 231Z" fill="#40c89b"/>
    <path d="M528 195q40-16 33 14q44-1 25 23q38 9 12 29L584 267Q567 224 528 195" fill="#168976"/>
    <path d="M490 167Q471 221 461 248Q450 284 483 292H519Q498 267 493 242T512 169" fill="#a5edac"/>
    <path d="M471 267v26q0 13-13 13h-16q-11 0-7-18l4-21M563 267v26q0 13-13 13h-18q-12 0-8-18l4-23" fill="#34bb91"/>
    ${[444,456,534,546].map(x=>dot(x,300,4,"#9be5b5")).join("")}
    ${[ [535,230,7],[553,241,5],[522,242,4],[527,217,4],[407,290,4] ].map(([x,y,r])=>dot(x,y,r,"#139c83")).join("")}
    ${at(508,139+4*wave(p),head,4*wave(p+.1))}
    ${at(380+11*wave(p),77+9*wave(p*2),`<g transform="scale(${flap} 1)">${wing}<g transform="scale(-1 1)">${wing}</g></g>${line("M0-4V12",ink,4)}`,18+10*wave(p),.86)}
    ${[[65,282],[171,299],[225,275],[338,295],[610,282]].map(([x,y],i)=>at(x,y,flower,15*i,i%2 ? .7 : 1)).join("")}
    ${at(595,344,leaves,-45,.54)}`;
}

// Steam rings, turning wheels and a bear waving from the cab.
function train(p: number) {
  const wheel = `${dot(0,0,24,"#263f60")}${dot(0,0,17,"#ffcf56")}${dot(0,0,12,"#f18c35")}
    ${line("M0-15V15M-15 0H15","#ffcf56",4)}${dot(0,0,6,"#263f60")}`;
  const parcel = (box: string, ribbon: string) => `<rect x="-28" y="-45" width="56" height="45" rx="4" fill="${box}"/>
    ${line("M0-44V-2M-27-39H27",ribbon,7)}${line("M0-44C-39-51-18-76 0-44C39-51 18-76 0-44",ribbon,5)}`;
  const puff = `${dot(0,0,16,"white")}${dot(10,-6,11,"white")}${dot(-9,-9,12,"white")}`;
  return sky("#b9e6f9") + at(24,104,cloud) + at(609,79,cloud) + `
    <path d="M0 212Q140 124 291 227Q504 128 640 192V320H0" fill="#86cfa7"/>
    <path d="M0 203Q69 161 166 236T440 237T640 214V320H0" fill="#48ab94"/>
    ${word(320,91,60,"#234477","Happy Birthday!")}
    ${at(57,61,sparkle,0,1+.25*wave(p))}${at(583,122,sparkle,0,1-.25*wave(p))}
    <path fill="#ffda8c" d="M0 291H640V320H0z"/>
    ${Array.from({length: 20},(_,i)=>line(`M${i*38-38*p} 301l-7 12`,"#ae5942",14)).join("")}
    ${line("M0 298H640","#293d5a",7)}
    ${[0,1,2].map(i=>{
      const u=(p+i/3)%1;
      return at(522-u*101,177-u*64,`<g opacity="${Math.min(1,(1-u)*4)}">${puff}</g>`,0,.42+u*.85);
    }).join("")}
    ${line("M80 258H546","#2c405a",12)}
    ${at(0,0,`
      ${at(98,229,parcel("#ff7391","#bf3054"),-9)}
      ${at(161,229,parcel("#ffbc34","#fff1a8"),8,1.2)}
      ${at(251,228,parcel("#42c3bc","#146481"),6,1.3)}
      ${at(312,228,parcel("#a488e2","#654a9d"),-8)}
      <rect x="64" y="222" width="133" height="46" rx="8" fill="#ed5444"/>
      <rect x="220" y="222" width="129" height="46" rx="8" fill="#ffb242"/>
      ${line("M65 224H196M220 224H347","#293d5a",7)}
      ${[91,132,172,246,284,323].map(x=>at(x,245,sparkle,0,.76)).join("")}
      <rect x="367" y="136" width="108" height="134" rx="10" fill="#2676ad"/>
      <rect x="380" y="150" width="82" height="75" rx="9" fill="#223c60"/>
      <rect x="356" y="127" width="129" height="18" rx="8" fill="#f35843"/>
      ${at(420,193,`
        ${dot(-21,-17,11,"#c36c3c")}${dot(21,-17,11,"#c36c3c")}${dot(0,0,31,"#ed9c58")}
        ${at(0,-4,eyes(p,13),0,.78)}${dot(0,9,12,"#ffdda3")}${dot(0,4,4,ink)}
        ${line("M-4 11q4 5 8 0",ink,2.5)}
        <path fill="#fdcb33" d="M-16-21q-7-19 16-19t17 19Z"/>${line("M-15-22H21","#f37036",6)}
        ${at(-20,30,line("M0 0L-23-18","#ed9c58",15)+dot(-23,-18,10,"#ed9c58")+dot(-23,-18,5,"#ffcca0"),31*wave(2*p))}
      `)}
      ${line("M380 226h81","#ffcd5f",7)}
      <path d="M512 213l-5-36h32l-4 36Z" fill="#223c60"/>
      ${line("M505 178h35","#ef5844",10)}
      <rect x="464" y="205" width="104" height="58" rx="17" fill="#f35843"/>
      ${line("M484 210v48M544 210v48","#ffbc34",8)}
      ${dot(569,227,12,"#ffbb29")}${dot(569,227,7,"#fff7c5")}
      <path d="M546 256h27l20 29h-47" fill="#ec5142"/>
      ${line("M363 264H570","#223c60",10)}
    `)}
    ${[93,168,247,321,414,489,546].map((x,i)=>at(x,i===4?263:271,wheel,360*p,i===4?1.33:1)).join("")}
    ${line(`M${414+11*wave(p)} ${263-11*wave(p+.25)}l75 8h57`,"#d1e6f0",6)}`;
}

// A whale surfaces in a little shower of heart-shaped spray.
function whale(p: number) {
  const heart = '<path fill="#ff6185" d="M0 12C-33-6-9-22 0-9C9-22 33-6 0 12"/>';
  const bubble = '<circle r="10" stroke="#fff" stroke-width="2" fill="none"/><circle cx="-3" cy="-4" r="2.5" fill="white"/>';
  const swell = (y: number, color: string, phase: number) =>
    at(10*wave(p+phase),y,`<path d="M-70 0${"q32 23 64 0".repeat(13)}v90H-70Z" fill="${color}"/>`);
  const tail = '<path fill="#4861bd" d="M0 14C-48-12-54-51-51-66Q-12-68 1-34Q16-72 56-67Q52-12 0 14"/>';
  return sky("#94e3e5") + at(555,58,dot(0,0,39,"#ffdc65")) + at(600,97,cloud) +
    at(38,65,cloud,0,.76) + swell(208,"#32becb",0) + `
    ${word(460,141,63,"#183e72","Happy")}
    ${word(460,200,62,"#183e72","Birthday!")}
    ${at(163,158+7*wave(p),`
      ${at(-91,33,tail,-23+9*wave(p+.24),.81)}
      <path d="M-104 17Q-66 35-58 4C-42-93 106-75 114 13Q126 98 33 98Q-75 95-99 16Z" fill="#4861bd"/>
      <path fill="#a7ccff" d="M-65 53Q23 97 113 23Q101 110-5 95Q-54 88-72 51"/>
      <path fill="#7294e5" d="M-38-14Q-5-65 51-46Q3-46-38-14"/>
      ${at(53,4,eyes(p,29),0,1.2)}${dot(4,20,9,"#ff9aaa")}${dot(101,18,8,"#ff9aaa")}
      ${line("M40 19Q55 36 68 18",ink,4)}
      ${at(-13,32,'<path d="M0 0C-8 48-66 38-57 26Q-26 5 0 0" fill="#334897"/>',-12*wave(p))}
      ${[[-21,8,6],[-32,22,4],[-46,12,3]].map(([x,y,r])=>dot(x,y,r,"#92b8fa")).join("")}
      ${at(16,-50,`
        ${line("M0 0Q-5-51-46-37M0 0Q10-51 48-30M0 0V-44","#fff",7)}
        ${at(0,-59,heart,10*wave(p),1+.15*wave(p*2))}
        ${dot(-53,-26,5,"white")}${dot(53,-18,5,"white")}
      `,0,.93+.09*wave(2*p))}
    `)}
    ${swell(244,"#1695be",.3)}
    ${[30,131,242,320,551,610].map((x,i)=>at(x,269+8*wave(p+i*.23),bubble,0,i%2?.5:.82)).join("")}
    ${swell(282,"#126fad",.65)}
    ${[0,1,2].map((i)=>at(380+55*i+9*wave(p+.28*i),267+7*wave(p+i*.16),`
      <path d="M-9 0l-14-10v20Z" fill="#ff9162"/><ellipse rx="16" ry="10" fill="#ffcf55"/>
      ${dot(8,-2,2.3,ink)}`,7*wave(2*p+i*.3),i===0?1:.76)).join("")}
    ${at(293,65,bubble)}${at(66,103+6*wave(p),bubble,0,.7)}
    ${at(342,97,sparkle,0,1+.27*wave(p))}${at(597,123,sparkle,0,.7)}`;
}

// Long ears follow the bounce as the bunny peeks over the gift box.
function bunny(p: number, color?: AgeCardColor) {
  const hop = Math.pow((1-wave(p+.25))/2, 2);
  const cap = `
    ${dot(0,-36,6,"#ffb325")}
    <path d="M-48 2C-46-49 42-51 47 2Q1 13-48 2" fill="#1756ab"/>
    <path d="M-21 1Q-19-33 0-36Q31-34 34 2Z" fill="#288af1"/>
    <path d="M7-30l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z" fill="#ffdc5f"/>
    <path d="M-36 1Q6-6 47 0C86 13 60 23 31 14Q-2 5-36 7Z" fill="#123f89"/>
    ${line("M-35 1Q6-6 45 0","#53bcff",4)}`;
  const ear = '<ellipse cy="-35" rx="20" ry="55" fill="#fffdf5"/><ellipse cy="-37" rx="11" ry="40" fill="#ffb4c0"/>';
  const balloon = (color: string) => `
    ${line("M0 40q-17 25 0 53t-2 55","#ac6e84",2)}
    <path d="M-7 44l7-14 7 14Z" fill="${color}"/>
    <ellipse rx="31" ry="39" fill="${color}"/>${line("M-19-12q2-10 10-14","white",5)}`;
  return sky("#ffdfed") + `
    <path d="M0 262Q103 232 217 265T452 265T640 258V320H0" fill="#f7b8d6"/>
    ${at(36,72+6*wave(p),balloon("#ff7a73"),-12)}
    ${at(81,50+5*wave(p+.22),balloon("#ffbf32"),9,.75)}
    ${at(585,94+7*wave(p+.5),balloon("#9c80e3"),12,.96)}
    ${at(207,168,word(0,-15,69,"#8a418b","Happy")+word(0,51,67,"#dc4169","Birthday!"),-6)}
    ${confetti(p,[[162,54],[290,63],[345,79],[308,247],[31,236],[115,265],[360,35],[535,54],[603,182],[550,214],[339,130],[219,277],[58,155],[195,89]])}
    <ellipse cx="460" cy="292" rx="124" ry="13" fill="#e896b9"/>
    <rect x="371" y="192" width="178" height="94" rx="8" fill="#c33d65"/>
    ${at(460,150+45*hop,`
      ${at(-27,-35,ear,-13-14*hop+4*wave(2*p))}
      ${at(27,-35,ear,13+14*hop-4*wave(2*p+.12))}
      <ellipse rx="71" ry="61" fill="#fffdf5"/>
      ${eyes(p,31)}${dot(-46,16,10,"#ffbac3")}${dot(46,16,10,"#ffbac3")}
      ${line("M-12 16q6 8 12-1q6 9 12 1M0 15V8",ink,3)}
      <path d="M-6 9Q-8 3 0 4Q8 3 6 9L0 14Z" fill="#ef7488"/>
      ${color === "boys" ? at(-5,-40,cap,-9-4*hop)
        : at(-45,-46,'<path d="M0 0Q-50-42-37 8Q-29 21 0 0Q33 29 34-5Q32-21 0 0" fill="#f74474"/>'+dot(0,0,9,"#ff8e86"),-12,.7)}
    `)}
    <rect x="371" y="202" width="178" height="91" rx="8" fill="#ef5075"/>
    <path d="M371 206h178v28H371Z" fill="#ce3767"/>
    <rect x="362" y="199" width="196" height="25" rx="6" fill="#ff778d"/>
    <path d="M445 199h30v94h-30Z" fill="#ffd354"/>
    ${[390,530].map(x=>at(x,260,sparkle,0,1.25)).join("")}
    <path d="M459 239l-38 39 22-5 4 14 14-48 16 48 6-16 21 4-43-36Z" fill="#ffab26"/>
    ${line("M460 241C368 229 426 183 460 241C496 187 548 230 460 241","#ffdc5f",12)}
    ${dot(460,239,12,"#ffb325")}
    ${[412,508].map(x=>at(x,196+2*wave(p),'<rect x="-17" y="-14" width="34" height="31" rx="15" fill="#fffdf5"/>')).join("")}
    ${[35,190,274,571].map((x,i)=>at(x,292-19*(i%2),sparkle,i*18,1+.25*wave(p+i*.32))).join("")}`;
}

// A sleepy cub rides the crescent while a tiny star sails by.
function moon(p: number) {
  const star = '<path d="m0-16 5 10 12 2-9 8 2 12-10-6-10 6 2-12-9-8 12-2Z" fill="#ffe482" stroke="#ffe482" stroke-width="3" stroke-linejoin="round"/>';
  const cub = `
    ${dot(-35,-30,19,"#d89461")}${dot(35,-30,19,"#d89461")}
    ${dot(-35,-30,11,"#f8b69b")}${dot(35,-30,11,"#f8b69b")}
    <ellipse rx="53" ry="48" fill="#ffc78e"/>
    <ellipse cy="17" rx="22" ry="17" fill="#ffefd6"/>
    ${dot(-36,13,7,"#f39181")}${dot(36,13,7,"#f39181")}
    ${line("M-28 1q7 9 14 0M14 1q7 9 14 0M0 16v5m-7 0q4 5 7 0q4 5 7 0",ink,3.2)}
    <ellipse cy="13" rx="7" ry="5" fill="${ink}"/>
    <path d="M-42-25Q-11-91 61-58Q27-58 26-33Z" fill="#ae8aec"/>
    ${line("M-41-24Q-8-39 31-29","#e2cafc",10)}
    ${dot(61,-58,10,"#fff7cd")}${at(0,-47,sparkle,12,.62)}`;
  return sky("#282655") + `
    ${Array.from({length:44},(_,i)=>dot((17+i*157)%640,(60+i*i*37)%268,1.2+i%3*.4,"#a69de9")).join("")}
    ${[[26,110],[272,45],[308,106],[578,54],[614,164],[349,225],[420,253],[110,212],[197,16],[549,251],[283,264]].map(([x,y],i)=>at(x,y,i%3?sparkle:star,10*wave(p+.1*i),.83+.26*wave(p+i*.17))).join("")}
    ${at(159,145+4*wave(p),`
      <circle r="124" fill="#42397e"/>
      ${at(7,-4,cub,-12)}
      <path d="M1-110C-169-77-107 163 37 104Q103 78 111-6C47 96-122 7 1-110" fill="#ffd068"/>
      <path d="M1-110C-141-64-92 120 39 89Q95 72 111-6C47 96-122 7 1-110" fill="#ffec9f"/>
      ${dot(-67,18,10,"#ffda78")}${dot(-47,41,6,"#ffda78")}${dot(26,72,8,"#ffda78")}
      ${dot(-19,44,14,"#ffbf84")}${dot(47,48,14,"#ffbf84")}
    `,4*wave(p+.2))}
    ${word(444,139,62,"#fff9ed","Happy")}${word(444,204,64,"#ffdd73","Birthday!")}
    ${at(340+190*p,32+38*p,`<g opacity="${Math.min(1,p*6,(1-p)*6)}">
      ${line("M-82 0H0","#998bdd",3)}${line("M-32 0H0","#fff9d2",4)}${star}</g>`,13,.72)}
    ${[0,1,2].map(i=>`<g fill="${["#6256a1","#9286d1","#c4bcf3"][i]}">
      ${Array.from({length:10},(_,j)=>`<circle cx="${j*78-38+i*30}" cy="${299+i*21+17*wave(.19*j+.12*i)+2*wave(p+i*.24)}" r="${53+7*(j%2)}"/>`).join("")}</g>`).join("")}
    ${at(71,255,star,-12,.76)}${at(467,294,star,12,.84)}`;
}

export const toddlerScenes = { dino, train, whale, bunny, moon };
