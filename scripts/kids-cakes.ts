// Cake adventures for ages 5–12. Render with build-age-cards.ts.
// The first frame doubles as the still preview, including the whole greeting.
import { at, eye, list, partyHat, smile, wave, type Loop } from "./toddler-cards";
import type { AgeCardColor } from "../shared/ageCards";

const ink = "#242049", cream = "#fff7df";
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const path = (d: string, fill: string) => `<path fill="${fill}" d="${d}"/>`;
const bg = (fill: string) => path("M0 0H640V320H0Z",fill);
const oval = (x: number, y: number, rx: number, ry: number, fill: string) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const dot = (x: number, y: number, r: number, fill: string) => oval(x,y,r,r,fill);
const line = (d: string, color: string, w = 3) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const star = path("M0-17L5-6 18-5 9 4 11 16 0 10-11 16-9 4-18-5-5-6Z","#ffce3a");
const cloud = path("M-57 0Q-67-24-39-23C-31-58 10-53 15-31Q35-39 40-18Q62-19 59 0Z","white");
const greeting = (x: number, y: number, top: string, bottom: string, edge: string, tilt = -5) =>
  at(x,y-6,`<g stroke="${edge}" stroke-width="10" stroke-linejoin="round" paint-order="stroke" letter-spacing="-2">
    <text font-size="71" fill="${top}">Happy</text>
    <text y="80" font-size="62" fill="${bottom}">Birthday!</text></g>`,`rotate(${tilt})`);
const sparkles = (p: number, points: number[][], color = cream) =>
  list(points,([x,y],i)=>at(x,y,path("M0-17Q2-2 14 0Q2 2 0 17Q-2 2-14 0Q-2-2 0-17",color),
    `scale(${.75+.33*wave(p,i*.23,2)})`));
const sprinkles = (width: number, n: number) => list(range(n),i=>
  at(-width/2+width*i/(n-1),i%2?2:-3,line("M0-3V3",["#f93876","#35d9cd","#ffda43","#8451eb"][i%4],4),
    `rotate(${i*57})`));
const candle = (p: number, color: string) =>
  line("M0 0V-33",color,11)+line("M-4-6l8-5M-4-18l8-5M-4-30l7-4",cream,3)
  +at(0,-39,path("M0 0C-17-1-5-16 2-26Q16-2 0 0","#ff7818")
    +path("M0 0Q-8-2 2-15Q8 0 0 0","#fff464"),`rotate(${11*wave(p,0,3)})`);

// A party dinosaur ducks behind a chocolate cake and pops back up.
function roar(p: number) {
  const green = "#79db61", dark = "#197553";
  const hide = ((1-wave(p,.25))/2)**3;
  const leaf = path("M0 0Q-44-3-57-59Q-10-60 0 0",dark)+line("M-44-44L0 0","#369558",4);
  const head = `
    ${path("M-57 21L-99-5-66-12-91-52-40-40-43-82-10-56 15-84 32-43 67-53 54-19","#fc7c41")}
    ${oval(-4,0,74,66,green)}
    ${oval(30,20,67,41,green)}
    ${path("M-43 17Q20 26 94 16Q97 72 10 74Q-44 74-43 17","#cbf692")}
    ${path("M-30 22Q2 40 79 25Q68 60 22 60Q-20 60-30 22",ink)}
    ${path("M-8 51Q13 30 48 56Q17 66-8 51","#ff6e79")}
    ${path("M-14 28L-4 42 4 32M36 32L46 46 54 29M62 28L70 37 76 25",cream)}
    ${eye(-19,-15,12,hide>.75?0:1)}
    ${dot(-41,4,9,"#ffa078")}${dot(50,6,4,dark)}${dot(72,4,4,dark)}
    ${at(12,-56,partyHat("#814cd5","#ffde47"),"rotate(10) scale(1.05)")}
    ${dot(-59,-8,4,dark)}${dot(-51,-23,5,dark)}`;
  return bg("#ffcf54")+dot(177,165,148,"#ffe889")
    +path("M0 255Q100 174 305 259Q461 215 640 236V320H0Z","#7fcf5a")
    +path("M0 277Q179 228 324 284Q446 315 640 252V320H0Z","#36aa67")
    +list([[6,118,52],[88,302,-5],[651,86,-20],[576,312,35],[613,306,88],[640,272,4]],([x,y,r])=>
      at(x,y,leaf,`rotate(${r+4*wave(p)}) scale(1.3)`))
    +greeting(466,131,"white","#ffe959","#294b4c")
    +oval(173,289,140,15,dark)
    +at(155,118+88*hide,head,`rotate(${-6+8*wave(p)})`)
    +oval(172,278,135,14,cream)
    +path("M60 188H284V271Q172 294 60 271Z","#793548")
    +list([209,243],y=>at(60,y,path("M0 0Q112 21 224 0V13Q112 34 0 13Z","#ffb25a")))
    +path("M59 182H285V201Q266 238 250 206Q231 198 223 224Q213 242 200 222Q196 210 184 217Q161 232 142 214Q126 203 118 221Q102 237 94 209Q74 223 59 202Z","#4f223b")
    +oval(172,185,113,17,"#9f5147")
    +at(172,190,sprinkles(189,15))
    +list([80,263],(x,i)=>at(x,179,candle(p+i*.12,i?"#865cf4":"#f7426c")))
    +sparkles(p,[[72,51],[248,55],[328,92],[512,44],[389,246],[547,225]]);
}

// A winking robot topper with a pulsing antenna and a lightning-bolt sugar badge.
function robotCake(p: number) {
  const navy = "#102855", blue = "#2164d6", aqua = "#5ff5f0", orange = "#ff712e";
  const pulse = (1+wave(p,.25,2))/2;
  const bolt = path("M-2-21H14L4-5H16L-9 23-4 4H-16Z","#ffdc37");
  const head = `
    ${line("M0-42V-66",navy,8)}
    ${dot(0,-69,13+6*pulse,"#fff69980")}${dot(0,-69,12,orange)}${dot(-3,-72,5,"#fff69a")}
    ${list([-1,1],s=>at(0,0,`
      <rect x="64" y="-21" width="21" height="43" rx="9" fill="${navy}"/>
      <rect x="73" y="-17" width="15" height="35" rx="7" fill="${orange}"/>
      ${line("M80-10V2","#ffcf4e",5)}
      ${line("M25-76l8-6M27-65l10 1",cream,3+2*pulse)}`,`scale(${s} 1)`))}
    <rect x="-74" y="-46" width="148" height="98" rx="29" fill="${blue}"/>
    <rect x="-74" y="-48" width="148" height="92" rx="29" fill="#60cbff"/>
    ${line("M-56-34Q-51-39-41-39H-23","#c3faff",5)}
    <rect x="-63" y="-31" width="126" height="66" rx="24" fill="${navy}"/>
    ${list([-1,1],s=>at(34*s,-3,
      (s===1 && wave(p)<-.77 ? line("M-6 0L6-6M-6 0L6 6",aqua,5)
        : line("M0-7V6",aqua,14)+dot(-2,-7,3,"white"))
      +line(`M${s*3} 19h${s*10}`,"#ff9266",5)))}
    ${smile(0,10,24,aqua,4)}`;
  return oval(469,272,116,12,blue)
    +path("M357 164H581V264Q469 294 357 264Z","#854043")
    +path("M357 202Q469 233 581 202V224Q469 255 357 224Z","#ffb641")
    +path("M357 245Q469 276 581 245V264Q469 295 357 264Z",blue)
    +oval(469,162,115,19,cream)
    +path("M354 161Q469 186 584 161V183Q578 204 562 189Q550 176 542 201Q531 219 521 197Q516 185 499 192Q469 210 434 191Q418 186 409 203Q396 216 388 194Q383 181 370 192Q354 200 354 181Z",cream)
    +at(469,111,head,`rotate(${4*wave(p)})`)
    +list([-1,1],s=>at(469+s*101,160,candle(p+s*.12,blue),"scale(.84)"))
    +at(469,175,sprinkles(200,17))
    +list([-1,1],s=>at(469+s*68,220,
      `<g stroke="${blue}" stroke-width="7" stroke-linejoin="round" paint-order="stroke">${star}</g>`,
      `rotate(${s*12}) scale(.75)`))
    +dot(469,224,33,cream)+dot(469,224,28,blue)+at(469,224,bolt)
    +list(range(13),i=>dot(366+i*17,260+12*Math.sin(i*Math.PI/12),8,i%2?aqua:"#3597fa"));
}

// The two cakes share the greeting, clouds and platter.
function unicorn(p: number, color?: AgeCardColor) {
  const robot = color === "boys";
  const glints = robot ? [[375,54],[563,51],[611,189],[328,219]] : [[395,88],[532,64],[608,172],[344,236]];
  const backdrop = robot ? dot(469,166,149,"#57b5f4")
    +dot(469,166,127,"#3789e8")
    : list(["#ff659e","#ffac56","#fff487","#35d6ce","#86a9ff"],(c,i)=>{
      const r=203-i*17;
      return line(`M${466-r} 228a${r} ${r} 0 0 1 ${2*r} 0`,c,18);
    });
  return bg("#dbbaff")+backdrop
    +list([24,128,256,358,489,619],(x,i)=>at(x,314+5*wave(p,i/6),cloud,"scale(1.6 2.1)"))
    +path("M0 290H640V320H0Z","white")
    +greeting(166,136,"#733caf","#cb2873","white")
    +oval(469,281,138,17,"#af83d6")+oval(469,276,139,12,"#ffc9ed")
    +(robot ? robotCake(p) : unicornCake(p))
    +sparkles(p,[[41,62],[174,43],[249,247],[322,63],...glints]);
}

function unicornCake(p: number) {
  const pink = "#ff659e", mint = "#35d6ce";
  const wink = wave(p) < -.77;
  const rosette = (fill: string) => list(range(6),i=>at(0,0,dot(0,-11,12,fill),`rotate(${i*60})`))
    +line("M-13 1Q-12-14 2-11Q16-8 9 5Q5 12-3 5Q-7 0 0-3","#ffffffaa",4);
  const ear = path("M0 3Q-47-25-27-70Q12-66 23-10Z",cream)
    +path("M0-11Q-27-26-20-54Q6-43 10-16Z","#ff91ae");
  return at(401,155,ear)+at(537,155,ear,"scale(-1 1)")
    +path("M357 157H581V266Q469 300 357 266Z","#eba2db")
    +path("M364 157Q468 126 574 157V263Q469 292 364 263Z","#fff9ee")
    +oval(469,159,105,16,cream)
    +path("M445 143L464 46Q469 35 474 46L493 143Z","#ffa229")
    +line("M456 98L479 82M452 119L484 99M462 73L473 66","#fff47d",8)
    +list([pink,mint,"#a883ff",pink,"#ffd248",mint,"#9d66f3"],(c,i)=>
      at(370+i*33,155-24*Math.sin(i*Math.PI/6),rosette(c),`rotate(${i*35})`))
    +list([-1,1],s=>at(469+s*48,212,
      (s===1&&wink?line("M-14 0L11-6M-14 0L11 6",ink,5):eye(0,0,12))
      +oval(11,19,13,7,"#ffa2b6"),`scale(${s} 1)`))
    +smile(469,231,27,ink,4)
    +list(range(12),i=>dot(373+i*17.5,261+11*Math.sin(i*Math.PI/11),10,i%2?pink:mint))
    +at(470,136,star,`rotate(${14*wave(p)}) scale(.83)`);
}

// The candle powers a flying three-layer cake, with passing stars and a fiery jet.
function launch(p: number) {
  const cyan = "#58eced", coral = "#ff4c52", yellow = "#ffdf44";
  const fin = path("M53 10Q104 26 100 97L49 67Z",coral)+line("M69 48L84 67","#ff9957",6);
  const rocket = `
    ${at(0,71,path("M-43 0Q-35 51 0 87Q37 46 42 0","#ff6a32")
      +path("M-31 0Q-22 37 0 59Q22 39 31 0",yellow)
      +path("M-21 0Q-16 21 0 38Q17 19 21 0",cream),
      `scale(1 ${.87+.13*wave(p,0,4)})`)}
    ${fin}${at(0,0,fin,"scale(-1 1)")}
    ${path("M-57 48H57L47 79H-47Z","#97adfc")}
    ${line("M-50 78H50",cyan,9)}
    ${path("M-71-53H71V58H-71Z","#ffb44b")}
    ${list([-24,19],y=>at(0,y,path("M-71 0H71V14H-71Z","#f54862")))}
    ${path("M-75-57Q-74-78 0-78T75-57V-31Q61-13 52-33Q43-56 32-36Q17-29 7-44Q-2-53-12-36Q-29-18-39-39Q-46-48-51-25Q-70-6-75-25Z",cream)}
    ${at(0,-56,sprinkles(119,11))}
    ${at(0,-78,candle(p,coral),"scale(1.2)")}
    ${dot(0,10,35,"#3c5294")}${dot(0,10,29,cyan)}${dot(0,10,23,ink)}
    ${at(0,10,star,`rotate(${18*wave(p,0,2)})`)}
    ${line("M-74 58H74",cream,10)}`;
  return bg("#241a63")
    +path("M0 257Q231 267 487 0H640V56Q265 310 0 320Z","#40258c")
    +list(range(21),i=>{
      const t=(p+i*.37)%1;
      return at(45+(i*137)%658-109*t,363*t-22,line("M0 0l5-13",i%2?"#9479ea":"#6f56cb",3));
    })
    +at(559,51,dot(0,0,29,"#fd935e")+line("M-26-6C-93 14 94 17 26-5","#ffd862",5),"rotate(-20)")
    +dot(132,407,138,"#3d64b6")+dot(132,420,139,"#579fee")
    +greeting(458,146,"white",cyan,"#301c69")
    +at(168+8*wave(p),163+7*wave(p,.25),rocket,`rotate(${18+4*wave(p)}) scale(.94)`)
    +sparkles(p,[[29,177],[88,69],[302,41],[370,63],[386,243],[490,259],[610,233],[225,273]],yellow);
}

// A dump truck carries a frosted load. Wheel hubs turn as the road passes by.
function truck(p: number) {
  const steel = "#243b54", yellow = "#ffbb25", coral = "#ff5f42";
  const wheel = dot(0,0,37,steel)+dot(0,0,27,"#51627a")+dot(0,0,19,yellow)
    +list(range(5),i=>at(0,0,dot(0,-12,3,steel),`rotate(${72*i+360*p})`))
    +dot(0,0,6,steel);
  const cake = `
    ${path("M-80-6H80V83H-80Z","#914947")}
    ${line("M-80 32H80M-80 65H80","#ffc569",12)}
    ${path("M-84 8Q-84-20-72-20H71Q84-20 84 4Q84 32 66 20Q50-1 45 26Q31 42 24 17Q11-2 0 17Q-16 30-25 15Q-39 9-43 31Q-58 48-62 23Q-86 27-84 8","#ff739c")}
    ${at(0,-5,sprinkles(136,12))}
    ${list([-50,0,50],(x,i)=>at(x,-20,candle(p+i*.25,i===1?yellow:"#6e54da")))}`;
  return bg("#8ce4fc")
    +dot(102,81,51,"#fff293")
    +at(23,91,cloud)+at(581,65,cloud,"scale(.9)")
    +path("M0 194L108 149 187 211 292 182 426 228 597 150 640 163V320H0Z","#59c799")
    +path("M0 212Q102 184 228 219Q434 261 640 192V320H0Z","#22a787")
    +path("M0 246H640V320H0Z",steel)
    +line("M0 247H640",cream,6)
    +list(range(7),i=>line(`M${i*110-110*p} 302h61`,yellow,7))
    +greeting(155,125,"white","#ffe663",steel)
    +at(475,194+3*wave(p,0,2),`
      ${line("M-122 28H137",steel,30)}
      ${path("M60 28V-84H119L152-19V30Z",coral)}
      ${path("M73-69H111L133-25H73Z",steel)}
      ${path("M85-66H98L78-31H75V-48Z","#a8f3fc")}
      ${line("M55-85H122",steel,8)}
      ${line("M76-11H90",steel,5)}
      ${line("M126 25H154",yellow,12)}
      ${dot(145,3,9,cream)}
      ${at(-47,-68,cake)}
      ${path("M-153-29H59L36 21H-137Z",yellow)}
      ${line("M-153-29H62","#dd7927",9)}
      ${list(range(5),i=>line(`M${-121+33*i}-15l10 23`,"#df7824",9))}
      ${at(96,-92,dot(0,0,9,"#ffb217")+dot(0,0,5,cream))}
    `)
    +list([370,452,576],x=>at(x,243,wheel))
    +list([0,.4,.7],t=>dot(336-57*((p+t)%1),265-13*((p+t)%1),13*(1-(p+t)%1),cream))
    +sparkles(p,[[55,42],[223,43],[307,75],[527,51],[615,89]]);
}

// A castle of sponge and frosting with candy turrets and fireworks.
function castle(p: number) {
  const rose = "#fa498d", grape = "#762f9b", vanilla = "#ffdb8e";
  const burst = (x: number, y: number, phase: number, color: string) => {
    const t = (p+phase)%1;
    return at(x,y,list(range(12),i=>at(0,0,
      line(`M0-${45*t*t}V-${55*t}`,color,5*(1-t*t))
      +dot(0,-65*t,4*Math.sin(Math.PI*t),cream),`rotate(${i*30})`)));
  };
  const tower = (scale: number, phase: number) => `
    ${line("M0-57V-111",grape,5)}
    ${path(`M0-114Q14-121 28-113T53 ${-113+6*wave(p,phase,2)}L42-101 54-90Q37-83 24-92T0-92Z`,"#ffdf35")}
    ${path("M-33 0H33V108H-33Z",vanilla)}
    ${path("M-33 12H33V21H-33ZM-33 53H33V64H-33Z",rose)}
    ${path("M-12 46V32A12 12 0 0 1 12 32V46Z",grape)}
    ${path("M-43 0L0-81 43 0Z",rose)}
    ${path("M-10-61L6-70 14-56-23-38ZM-32-21L21-41 29-27-40-6Z","#ffb3da")}
    ${list(range(6),i=>dot(i*14-35,0,10,cream))}
    ${at(0,-32,star,`scale(${scale})`)}`;
  return bg("#533896")
    +dot(460,203,173,"#7949c1")+dot(460,209,143,"#9968dc")
    +burst(67,44,.22,"#ff8d93")+burst(290,43,.61,"#68ead9")+burst(576,58,.45,"#ffad48")
    +path("M0 270Q165 211 332 271T640 246V320H0Z","#e393db")
    +list([9,102,229,314,521,647],(x,i)=>at(x,349+8*wave(p,i*.37),cloud,"scale(1.6)"))
    +greeting(165,147,"white","#ffe35a","#522572")
    +at(466,153,tower(.91,.25))
    +list([-1,1],s=>at(466+s*92,188,tower(.72,.43*s),"scale(.83)"))
    +oval(466,291,157,18,"#703a98")+oval(466,283,157,16,cream)
    +path("M330 211H602V276Q466 305 330 276Z",vanilla)
    +line("M330 249Q466 274 602 249",rose,15)
    +oval(466,211,136,18,"#ff9db9")
    +list(range(14),i=>dot(340+i*19.4,214+12*Math.sin(Math.PI*i/13),13,cream))
    +at(466,208,sprinkles(238,18))
    +path("M434 288V258A32 32 0 0 1 498 258V288Z",grape)
    +path("M441 288V258A25 25 0 0 1 491 258V288Z","#a05ae3")
    +at(466,260,star,`scale(${.75+.15*wave(p,0,2)})`)
    +sparkles(p,[[24,78],[176,36],[333,69],[395,83],[545,108],[623,210],[282,239],[116,253]]);
}

export const kidsCakes: Record<string, Loop> = {
  roar: { frames: 20, delay: 100, draw: roar },
  unicorn: { frames: 20, delay: 100, draw: unicorn },
  launch: { frames: 20, delay: 100, draw: launch },
  truck: { frames: 20, delay: 100, draw: truck },
  castle: { frames: 20, delay: 100, draw: castle },
};
