// Animated covers for ages 60 and over. A 640 x 320 viewBox, with p running
// from 0 to 1. Keep the greeting still and the scene complete on frame zero.
import { at, list, wave, type Loop } from "./toddler-cards";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const bg = (fill: string) => path("M0 0H640V320H0Z", fill);
const line = (d: string, color: string, w = 2) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const title = (word: string, y: number, size: number, color: string, spacing = -2) =>
  `<text y="${y}" font-size="${size}" fill="${color}" letter-spacing="${spacing}">${word}</text>`;
const script = (content: string, color: string, w = 1) =>
  `<g class="serif" stroke="${color}" stroke-width="${w}">${content}</g>`;
function sparkles(p: number, points: number[][], fill: string) {
  return list(points, ([x,y],i) => at(x, y,
    path("M0-16Q1-2 12 0Q1 2 0 16Q-1 2-12 0Q-1-2 0-16", fill),
    `scale(${.59+.41*wave(p,i*.29,2)})`));
}

// A pair of blue butterflies above an asymmetrical border of garden roses.
function garden(p: number) {
  const green = "#174c41", gold = "#bf803b";
  const rose = (a: string, b: string, c: string) => {
    const petals = (n: number, size: number, fill: string, edge: string) =>
      list(range(n), i => at(0,0,
        path("M0 0C-8-7-40-9-31-32Q-28-46-12-46Q11-60 27-38Q36-20 0 0",fill)
        +path("M0 0Q-32-9-31-30Q-20-9 16-23Q8-6 0 0",edge)
        +line("M-24-35Q-19-43-8-42","#ffdbb6",2),
        `rotate(${360*i/n+size*90}) scale(${size})`));
    return petals(7,1,a,b)+petals(5,.7,b,c)+petals(4,.44,c,b)
      +dot(0,0,11,"#9e3445")
      +list(range(10),i=>at(0,0,dot(0,-10+i%2*4,2.6,"#ffcc63"),`rotate(${36*i})`));
  };
  const pink = rose("#ffad99","#ef726d","#ca3b56");
  const peach = rose("#ffd1a4","#ffa271","#ed6a4b");
  const sprig = (x: number, y: number, r: number, scale: number, color: string) => at(x,y,
    line("M0 0Q8-64 0-133",green,2.8)
    +list(range(7),i=>at(i===6?0:4,-20-i*16,
      path("M0 0Q-27-10-6-50Q18-23 0 0",color)+line("M0 0L-5-34","#b6c885",1.6),
      `rotate(${i===6?0:i%2?65:-54}) scale(${1-i*.045})`)),`rotate(${r}) scale(${scale})`);
  const wing = path("M0 7C12-60 51-51 40-21Q37-12 20-7C52-2 13 42 1 10", "#123754")
    +path("M5-4Q19-39 33-38Q44-18 5-4M5 3Q35-9 21 11Q10 26 5 3","#2a91bf")
    +path("M9-11L22-31 27-26ZM9 6L20 0 14 10Z","#89e9da")
    +dot(36,-24,2,"white")+dot(28,-17,1.8,"white")+dot(18,15,1.8,"white");
  const butterfly = (phase: number) =>
    list([-1,1],s=>at(0,0,wing,`scale(${s*(.66+.31*wave(p,phase,3))} 1)`))
    +line("M0 13V-12","#132439",4)+line("M0-9Q2-22 9-23M0-9Q-2-22-9-23","#132439",1.6);
  return bg("#fff6e4")
    + sprig(22,250,13,1.1,green)+sprig(56,303,58,.87,"#4f8b68")
    + sprig(15,126,40,1.04,"#78a078")+sprig(61,319,92,1.24,green)
    + sprig(586,32,-111,.9,green)+sprig(638,162,-30,1.2,"#619973")
    + sprig(635,207,-142,.84,green)+sprig(626,288,-96,1.28,"#699872")
    + at(28,112,pink,"scale(.74)")+at(95,280,peach,"scale(.95)")+at(25,222,pink,"scale(1.24)")
    + at(532,24,peach,"scale(.88)")+at(617,78,pink,"scale(1.24)")+at(610,268,pink,"scale(.84)")
    + at(321,132,script(title("Happy",0,80,green)+title("Birthday",85,83,green),green,1.4))
    + at(320,254,line("M-69 0H-15M15 0H69",gold,2)+path("M0-6L8 0 0 6-8 0Z",gold))
    + at(142+15*wave(p),90+17*wave(p,.25),butterfly(.14),`rotate(${-26+9*wave(p)})`)
    + at(536+12*wave(p,.57),204+20*wave(p,.4),butterfly(.38),`rotate(${34+12*wave(p)}) scale(.8)`)
    + sparkles(p,[[107,160],[254,43],[386,43],[459,111],[419,267],[211,273],[550,151]],gold);
}

// A bobbing sloop, wheeling gulls and sunlight on a sheltered bay.
function coast(p: number) {
  const navy = "#103b52", ivory = "#fff7df", red = "#cd493a";
  const boat = line("M0 2V-103",navy,3)
    + path("M-5-95L-12-9-57-5Q-35-47-5-95M5-80L50-12 7-9Z",ivory)
    + path("M-8-75L-10-53-27-49-15-69ZM6-62L34-18 6-15Z",red)
    + path("M-68 0H62L44 14H-52Z",navy)+line("M-55 3H54",ivory,2)
    + path("M0-104L26-98 0-93Z",red);
  const tower = path("M-36 0L-17-122H17L36 0Z",ivory)
    +path("M-31-33L-25-69H25L31-33ZM-20-99L-17-122H17L20-99Z",red)
    +path("M7-122H17L36 0H15Z","#173e5930")
    +path("M-8 0V-21A8 8 0 0 1 8-21V0M-4-80V-91H4V-80ZM-26-120V-130H26V-120ZM-16-130V-155H16V-130ZM-22-155L0-174 22-155Z",navy)
    +dot(0,-143,9,"#ffe472")+line("M0-172V-181",navy,3)
    +line("M-26-129V-139H26V-129M-21-139V-129M21-139V-129",navy,2);
  return bg("#ffde9c") + dot(497,136,114,"#ffb263")+dot(497,136,88,"#ff8c4b")
    +path("M0 208L77 190 149 211 241 198 307 214 426 195 503 216 640 201V320H0Z","#e38754")
    +path("M0 216H640V320H0Z","#27999a")
    +at(188,114,title("Happy",0,72,navy,-3)+title("Birthday",77,72,navy,-3))
    +at(542,222,tower)
    +path("M405 235L449 220 486 215 518 205 582 208 640 177V253H520Z",navy)
    +path("M446 221L495 206 522 199 579 202 640 174V194L569 213 527 206Z","#638555")
    +list(range(23),i=>line(`M${(i*91)%622-16+wave(p,i*.22)*14} ${226+i*4}h${i%3*13+21}`,i%3?"#a7e7cb":"#ffde9c",3))
    +path("M0 289Q160 324 311 289T640 272V320H0Z","#126778")
    +list(range(8),i=>at(i*91+17*wave(p,.12),309-14*wave(i*.13),line("M-20 0h34m8 0h4","#71c8bb",3)))
    +at(389+11*wave(p),263+4*wave(p,.3),boat,`rotate(${3*wave(p,.19)})`)
    +list([[77,40],[139,28],[299,43],[353,67],[419,35]],([x,y],i)=>
      at(x+12*wave(p,i*.13),y+6*wave(p,i*.14),line("M-17-5Q-9-9 0 4Q6-7 18-5",navy,3),
        `scale(${.76+i*.06} ${.72+.37*wave(p,i*.12,2)}) rotate(${i*9-21})`));
}

// Gilded fans frame a foil greeting. The highlights travel along the borders.
function gilded(p: number) {
  const gold = "#e9b660", bright = "#fff0b3", teal = "#075552";
  const fan = path("M0 0L-86-85Q-84-103-60-105Q-55-122-33-120Q-17-144 0-144Q17-144 33-120Q55-122 60-105Q84-103 86-85Z",teal)
    + list(range(17),i=>{
      const h = 117+22*(1-Math.abs(8-i)/8)**4;
      return at(0,0,line(`M0-25V-${h}`,gold,1.7),`rotate(${(i-8)*5.5})`);
    })
    + path("M0-74L24-47 0-13-24-47Z",gold)
    + path("M0-66L15-47 0-26-15-47Z","#073538")
    + path("M0-58L7-47 0-36-7-47Z",bright)
    + line("M-86-85Q-84-103-60-105Q-55-122-33-120Q-17-144 0-144Q17-144 33-120Q55-122 60-105Q84-103 86-85",gold,3);
  const jewel = path("M0-16L15 0 0 16-15 0Z",gold)
    +path("M0-10L9 0 0 10-9 0Z",teal)
    +line("M-112 0H-23L0 23 23 0H112M-94 7H-38M38 7H94",gold,1.8);
  return bg("#063334")
    +list(range(11),i=>line(`M${i*64-320} 0l320 320M${i*64+320} 0L${i*64} 320`,"#104342",1))
    +line("M16 16H624V304H16ZM24 24H616V296H24Z",gold,2)
    +list([[0,0,135],[640,0,225],[640,320,315],[0,320,45]],([x,y,r])=>at(x,y,fan,`rotate(${r})`))
    +at(320,49,jewel)+at(320,271,jewel,"rotate(180)")
    +list([21,619],x=>at(x,160,`<g fill="#083b39" stroke="${gold}" stroke-width="2"><path d="M0-41L17 0 0 41-17 0Z"/></g>`+dot(0,0,6,bright)))
    +at(320,141,`<g class="serif" stroke="${bright}" stroke-width="1.3">
       ${title("Happy",0,75,bright,0)}</g>
       <text y="81" fill="${bright}" font-size="66" letter-spacing="3" style="font-family:Georgia,'Times New Roman',serif;font-weight:bold">BIRTHDAY</text>`)
    +list([0,1],i=>at(320+(i?-1:1)*152*wave(p),i?300:20,
      line("M-20 0H20",bright,3)+path("M0-16Q1-1 22 0Q1 1 0 16Q-1 1-22 0Q-1-1 0-16",bright)))
    +sparkles(p,[[98,144],[182,106],[482,102],[538,143],[156,250],[473,254],[320,49],[320,271]],bright);
}

// Raspberry layer cake with piped cream and three independently flickering flames.
function candles(p: number) {
  const cream = "#fff0cf", berry = "#a31948", plum = "#551530";
  const raspberry = list([[-7,0],[0,-6],[8,0],[-3,6],[5,6]],([x,y])=>
    dot(x,y,6,"#c70d42")+dot(x-1,y-2,2,"#fe7591"));
  const swirl = path("M-19 0Q-23-9-11-12Q-13-17-5-20Q3-22 0-31Q15-24 12-14Q26-5 18 1Q4 11-19 0",cream)
    +line("M-14-7Q1-4 10-15M-8-14Q0-13 4-21","#f3b891",3);
  const candle = (i: number) => {
    const h = i===1 ? 76 : 55;
    const flicker = wave(p,i*.41,3);
    return at(425+i*51,138,`<rect x="-7" y="-${h}" width="14" height="${h}" fill="#ffc566" rx="2"/>
      ${list(range(i===1?5:4),j=>line(`M-6 ${j*14+11-h}l12-8`,"#fff4ca",3))}
      ${at(0,-h,line("M0 0V-8",plum,3)
        +dot(0,-17,25+flicker*3,"#ffab4133")
        +at(0,-4,path("M0 0C-21-3 0-24 2-33Q21-4 0 0","#ffac25")
          +path("M0 0Q-10-4 1-21Q11-3 0 0","#fff9b5"),
          `rotate(${flicker*12}) scale(1 ${1+.13*wave(p,i*.28,2)})`))}`);
  };
  return bg("#681a3c")+dot(478,164,146,"#842344")+dot(478,164,120,"#ac3650")
    +at(174,126,script(title("Happy",0,80,cream),cream,1.5)+title("Birthday",85,69,cream,-3))
    +at(172,245,line("M-70 0Q0-10 70 0M-23 7H23","#ed9e68",3))
    +at(476,265,`<ellipse rx="139" ry="16" fill="#f6ae63"/><ellipse cy="-5" rx="139" ry="15" fill="${cream}"/>`)
    +path("M364 144H588V249Q476 272 364 249Z","#772641")
    +list([167,208,248],y=>at(364,y,path("M0-14Q112 5 224-14V1Q112 22 0 1Z","#ffc78f")
      +path("M0 1Q112 22 224 1V7Q112 28 0 7Z","#ee4762")))
    +path("M364 133H588V161q-9 25-18 0v-5q-18-10-23 4v15q-9 26-21 1v-8q-11-19-25 3q-25 12-42 1q-22-8-23 11q-12 29-22-3v-17q-8-9-22 0q-13 12-28-2Z",cream)
    +`<ellipse cx="476" cy="138" rx="112" ry="18" fill="#ffe4b6"/>`
    +list([0,1,2],candle)
    +list(range(7),i=>at(380+i*32,145-Math.abs(3-i)**2*1.2, i%2 ? raspberry : swirl))
    +list([375,402,561,582],(x,i)=>at(x,257-i%2*4,raspberry,"scale(.8)"))
    +sparkles(p,[[59,45],[159,34],[282,73],[329,125],[272,253],[79,256],[369,73],[593,88],[414,31],[531,35],[613,195]],"#ffdd88");
}

// Balloons drift at different speeds across a layered mountain landscape.
function alpine(p: number) {
  const pine = "#173e4c", white = "#fff7e6";
  const balloon = (a: string, b: string, phase: number) =>
    line("M-14 79L-9 110M14 79L9 110M0 79V110",pine,2)
    +at(0,106,path("M-13 0H13L10 18H-10Z","#914235")+line("M-13 1H13","#e2a54a",5),
      `rotate(${4*wave(p,phase,2)})`)
    +path("M-16 82C-36 57-78 30-78-15A78 76 0 0 1 78-15C78 30 36 57 16 82Z",a)
    +path("M-15 82C-41 33-51 18-51-18Q-51-91 0-91Q51-91 51-18C51 18 41 33 15 82Z",white)
    +path("M-7 82C-28 3-27-91 0-91C27-91 28 3 7 82Z",b)
    +path("M-78-12Q-50 56 0 59Q49 55 78-12C73 34 37 56 16 83H-16C-37 56-75 35-78-12","#80245236")
    +line("M-15 82H15",pine,6);
  const tree = path("M0-80L17-44 9-45 22-23 12-26 26 0H-26L-12-26-22-23-9-45-17-44Z",pine);
  return bg("#c8eced")+dot(129,138,111,"#ffe3a3")
    +list([[45,56],[216,134],[553,36]],([x,y],i)=>at(x+13*wave(p,i*.31),y,
      path("M-65 0Q-51-11-31-9Q-17-37 10-18Q32-20 41-6L71 0Z",white)))
    +path("M0 192L128 152 194 188 243 151 315 212 375 163 446 202 568 138 640 195V320H0Z","#7daebc")
    +path("M189 192L259 146 337 219 402 190 463 226 574 152 640 194V320H0Z","#49839d")
    +path("M207 180L259 146 306 190 273 175 277 187 254 168 245 179 241 172ZM511 194L574 152 631 189 586 176 585 184 563 171 555 184Z",white)
    +path("M0 201Q137 241 305 219T640 210V320H0Z","#659b8c")
    +path("M0 250Q307 214 640 248V320H0Z","#7fcac5")
    +list(range(14),i=>line(`M${(i*109)%620+14*wave(p,i*.13)} ${247+i*5}h${20+i*3}`,"#ffedae",3))
    +path("M0 216Q88 232 179 283Q238 305 384 320H0ZM640 225Q542 233 437 303L351 320H640Z","#24616b")
    +list(range(9),i=>at(4+i*26,274+7*i,tree,`scale(${1.2-i*.09+.2*wave(i*.4)})`)
      +at(639-i*21,286+6*i,tree,`scale(${1.33-i*.12+.16*wave(i*.3)})`))
    +path("M0 260L256 320H0ZM640 275L416 320H640Z",pine)
    +at(443,83,title("HAPPY",0,58,pine,6)+title("BIRTHDAY",58,55,pine,-2))
    +at(253+8*wave(p,.65),102+6*wave(p,.34),balloon("#2e7196","#23587c",.5),"scale(.33)")
    +at(122+10*wave(p),121+12*wave(p,.15),balloon("#d94c37","#f77733",0),`rotate(${3*wave(p,.12)})`);
}

const oval = (x: number, y: number, rx: number, ry: number, fill: string) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;

// A soda fountain slice. The cherry hops off the whipped cream and settles back.
function cherry(p: number) {
  const red = "#c52e40", cocoa = "#5d2530", milk = "#fff9e7";
  const bounce = (start: number, length: number) => {
    const t = Math.min(1, Math.max(0, (p-start)/length));
    return 4*t*(1-t);
  };
  const hop = bounce(.12,.39) + .28*bounce(.51,.18);
  const topping = line("M0-10Q4-36 32-46","#185b49",4)
    +path("M19-39Q-7-64-28-45Q-4-24 19-39","#248262")
    +dot(0,0,23,"#aa1735")+dot(-3,-4,20,"#f23447")
    +line("M-15-6Q-14-13-7-14",milk,5);
  const greeting = (fill: string) => script(title("Happy",0,77,fill)+title("Birthday",82,76,fill),fill,2.7);
  return bg("#9fe2d2")
    +`<defs><pattern id="cloth" width="48" height="48" patternUnits="userSpaceOnUse">
      ${path("M0 0H48V48H0Z",milk)}${path("M0 0H24V48H0ZM0 0H48V24H0Z","#ef56704f")}
      ${path("M0 0H24V24H0Z","#e75662")}</pattern></defs>`
    +path("M0 264H640V320H0Z","url(#cloth)")+line("M0 264H640",milk,6)
    +oval(165,274,147,21,"#9f355033")+oval(164,263,148,24,"#2f887f")
    +oval(164,257,148,22,milk)+oval(164,257,122,15,"#f0bf98")
    +path("M53 142L235 166V265L53 245Z","#ffaf97")
    +list(range(3),i=>at(53,149+33*i,
      path("M0 0L183 22V34L0 13Z",milk)
      +line("M0 0L183 22",red,5)
      +list(range(8),j=>dot(12+22*j,20+j*2.7,2.4,"#de695b"))))
    +path("M231 161Q268 155 274 129V230Q265 254 231 266Z",cocoa)
    +path("M52 139L219 102Q259 104 274 129Q275 158 232 176L209 172V192Q200 208 192 191V178Q187 163 165 170Q157 205 144 185V170Q140 157 119 160L104 156Q91 179 82 154L52 150Z",cocoa)
    +path("M62 139L217 109Q250 109 267 129Q264 144 232 158Z","#924040")
    +line("M229 181V249M248 174V242M263 163V231","#a24e42",4)
    +at(185,139,path("M-38 0Q-47-19-25-22Q-31-32-12-37Q-8-42-12-56Q18-53 18-33Q35-27 28-16Q43-12 37 1Q0 17-38 0",milk)
      +line("M-29-13Q5-9 25-22M-19-27Q3-24 15-37","#ffcfab",4))
    +at(183+10*hop,101-46*hop,topping,`rotate(${9*hop})`)
    +at(460,128,greeting("#378f85")+at(-2,-4,greeting(red)),"rotate(-6)")
    +line("M361 236Q470 215 564 221",red,4)
    +sparkles(p,[[56,83],[99,49],[296,114],[278,59],[341,65],[516,40],[590,95],[596,228]],milk);
}

// Three sparklers burst in staggered waves above a gold-trimmed tiered cake.
function midnight(p: number) {
  const gold = "#f3bb5c", light = "#ffe5a4", blue = "#172d5d";
  function bursts(x: number, y: number, phase: number, scale: number) {
    return at(x,y,dot(0,0,14,"#fda94333")+dot(0,0,5,"#fffbdc")
      +list(range(21),i=>{
        const t = (2*p+phase+(i%3)*.31)%1;
        const r = t*(i%2?50:64);
        const color = [gold,light,"#ffffff"][i%3];
        return at(0,0,`<g opacity="${1-t*t}">
          ${line(`M0-${r*.55}V-${r}`,color,2.4)}${dot(0,-r-5,2.1,color)}</g>`,`rotate(${i*360/21})`);
      }),`scale(${scale})`);
  }
  const tier = (y: number, r: number, count: number) => at(472,y,
    path(`M-${r} 0H${r}V53Q0 66 -${r} 53Z`,blue)
    +oval(0,0,r,8,"#42598c")
    +line(`M-${r} 0Q0 15 ${r} 0M-${r} 46Q0 60 ${r} 46M-${r} 53Q0 67 ${r} 53`,gold,3)
    +list(range(count),i=>{
      const w = r*2/count, d = Math.sin(Math.PI*i/count);
      return at(-r+i*w,5+6*d,line(`M0 0q${w/2} 49 ${w} 0`,light,2)
        +dot(w/2,31,3,gold));
    }));
  return bg("#081431")+dot(472,155,151,"#0d1e42")
    +list(range(48),i=>dot(i*97%640,i*i*17%319,1+i%3*.44,"#827568"))
    +at(174,134,script(title("Happy",0,77,light),light,1.5)
      +title("Birthday",79,68,"#fff9e4",-3)
      +line("M-86 105H-13M13 105H86",gold,2)+path("M0 98L7 105 0 112-7 105Z",gold))
    +oval(472,287,134,11,"#846039")+oval(472,282,134,10,light)
    +tier(226,114,6)+tier(170,86,5)+tier(114,58,4)
    +line("M433 114L389 84M472 114V55M511 114L555 84",gold,3)
    +bursts(389,84,.4,.85)+bursts(472,55,.1,1)+bursts(555,84,.72,.85)
    +sparkles(p,[[75,62],[223,35],[282,77],[42,252],[317,261],[384,152],[575,170],[616,233]],light);
}

// Lemon drizzle, powdered sugar and olive branches on a blue ceramic platter.
function lemon(p: number) {
  const blue = "#184879", cream = "#fffae6", gold = "#ffc220";
  const leaf = path("M0 0Q-27-9-19-44Q12-26 0 0","#40784f")
    +path("M0 0L-19-44Q9-25 0 0","#7fa147");
  const sprig = line("M0 0Q58 5 131-33","#386842",3)
    +list(range(6),i=>at(25+i*18,-i*i*.9-3,leaf,`rotate(${i%2?140:33}) scale(.85)`));
  const slice = dot(0,0,35,gold)+dot(0,0,30,cream)
    +list(range(9),i=>at(0,0,path("M1-4L-7-25Q0-29 8-25Z","#ffd339"),`rotate(${i*40})`));
  const branch = at(0,0,sprig,"scale(1.3)")
    +at(50,0,path("M-23-8Q-34-20-20-24Q2-50 23-15Q33 1 24 14L19 25Q8 43-3 31Q-28 22-23-8",gold)
      +line("M-13-12Q-9-22 1-21",cream,5),"rotate(-40)");
  return bg("#fff3d0")
    +list([14,306],y=>at(0,y,line("M0 0H640","#77afc0",2)
      +list(range(20),i=>at(16+i*32,0,path("M-8 0L0-6 8 0 0 6Z",blue)))))
    +at(-5,43,branch,`rotate(${9+4*wave(p)})`)
    +at(646,281,branch,`rotate(${189+4*wave(p,.3)})`)
    +at(456,129,script(title("Happy",0,76,blue)+title("Birthday",83,76,blue),blue,1.8))
    +at(460,58,oval(0,0,5,5,"#e89515")+line("M-49 0H-14M14 0H49",blue,2))
    +oval(166,254,147,23,blue)+oval(166,248,145,21,"#74b4c6")
    +oval(166,244,135,17,cream)
    +list(range(15),i=>at(40+i*18,258-11*((i-7)/7)**2,path("M-6 1L0-2 6 1 0 4Z",blue)))
    +list(range(11),i=>{
      const x = (i-5)*20;
      return at(162+x,238-14*(x/100)**2, path("M-17-4L-12-87Q0-111 12-87L17-4Q16 11 0 9Q-15 11-17-4","#ca6620")
        +path("M-11-3L-9-85Q0-100 7-83L10-8Q7 9-11-3","#f49b26")
        +line("M-5-19L-5-59","#ffca54",4));
    })
    +oval(162,136,112,24,"#fffdf5")
    +list(range(11),i=>at(62+i*20,136+16*Math.sin(i*Math.PI/10),
      path(`M-10-5H10V10Q6 8 5 13V${23+i%3*9}q-5 11-10 0V13Q-6 8-10 12Z`,"#fffdf5")))
    +oval(162,129,42,9,"#ae5415")
    +at(148,118,sprig,"rotate(-24) scale(.71)")
    +at(155,117,slice,"rotate(-22) scale(1 .79)")
    +at(194,128,slice,"rotate(22) scale(.87 .64)")
    +at(243,237,leaf,"rotate(93) scale(1.3)")
    +at(239,226,slice,"rotate(19) scale(1 .94)")
    +list(range(29),i=>{
      const t = (p+i*.17)%1;
      return dot(82+i*47%175+7*wave(p,i*.27),35+t*183,2.8*Math.sin(Math.PI*t),i%3 ? "white" : "#edaa2a");
    })
    +sparkles(p,[[68,114],[105,83],[234,64],[282,109],[339,77],[562,63],[381,252]],"#da891b");
}

// Steam curls over porcelain beside a strawberry shortcake.
function tea(p: number) {
  const wine = "#72304e", milk = "#fff9e9", green = "#326a5e";
  const rose = dot(0,0,11,"#f1888b")+line("M3-7Q-9-9-6 2T6 4Q10-3 2-3Q-4-4-2 1","#c34461",3)
    +path("M-10 4Q-24 7-25-6Q-13-7-10 4M10 4Q24 7 25-6Q13-7 10 4",green);
  const berry = path("M0 24C-42-16-12-28 0-20C17-28 36-10 0 24","#dd344a")
    +path("M0-19L-17-23-7-16-11-9 1-16 14-11 8-19 18-24 2-22 2-32Z",green)
    +list([[-10,-9],[6,-6],[-5,1],[3,10],[12,-13]],([x,y])=>oval(x,y,1.3,2.2,"#ffe4a2"));
  const steam = list([-1,0,1],i=>{
    const dx = wave(p,i*.23)*10;
    return at(417+i*23,180,line(`M0 0C${dx+21}-24 ${dx-24}-32 0-56S${dx}-85 3-94`,milk,4),
      `scale(.86 ${.73+.17*wave(p,i*.28)})`);
  });
  return bg("#fad9cc")
    +list(range(16),i=>line(`M${i*42} 0V320`,"#f7c8bc",12))
    +path("M0 261Q314 210 640 244V320H0Z","#79a899")
    +path("M0 278Q331 228 640 258V320H0Z","#54887c")
    +at(169,124,script(title("Happy",0,75,wine),wine,2)+title("Birthday",82,67,wine,-3))
    +at(166,49,rose)
    +oval(535,248,102,19,"#b6755b")+oval(535,241,102,19,milk)
    +path("M451 117H610V235Q533 254 451 235Z","#d7854a")
    +list([119,162,202],y=>at(451,y,path("M0 0Q80 16 159 0V18Q80 38 0 18Z",milk)
      +line("M2 20Q81 39 157 20","#f1b45e",5)))
    +list(range(6),i=>at(464+i*26,175+8*Math.sin(Math.PI*i/5),
      path("M-10 7Q0-23 10 7Q0 12-10 7","#e25361")))
    +oval(531,117,80,16,milk)
    +list(range(9),i=>dot(461+i*17,116+8*Math.sin(i*.39),11,milk))
    +at(530,85,berry,"scale(1.18)")+at(496,101,berry,"rotate(-26)")+at(565,99,berry,"rotate(25)")
    +oval(402,281,105,16,"#255954")+oval(402,275,104,15,milk)
    +line("M340 209C286 174 287 255 350 248",milk,12)
    +path("M329 193Q331 263 385 270H431Q483 255 483 193Z",milk)
    +line("M335 211Q401 227 478 211M381 270H435","#bf8436",4)
    +oval(406,194,77,14,"#c29055")+oval(406,194,74,11,milk)+oval(406,196,67,8,"#a54f28")
    +at(408,242,rose,"scale(1.35)")+steam
    +sparkles(p,[[54,66],[281,51],[421,57],[599,67],[615,149],[277,253]],"#c2812a");
}

// Rainbow sponge on a footed stand, with swaying pennants and falling confetti.
function rainbow(p: number) {
  const colors = ["#f55272","#ff9049","#ffcd37","#55b993","#3b8fdc","#9861cb"];
  const white = "#fffaf0", ink = "#312060";
  const pennants = list(range(14),i=>{
    const t=(i+.5)/14;
    return at(t*640,4+125*t*(1-t),
      path("M-19 0L19 0 1 23Z",colors[i%6]),`rotate(${11-22*t+4*wave(p,i*.1)})`);
  });
  return bg("#e2dafa")
    +dot(166,176,129,"#f8edff")
    +list(range(39),i=>{
      const t=(p+i*.183)%1;
      const x=8+i*139%627+9*wave(p,i*.176,2);
      const y=340*t-10;
      if(x>296 && x<630 && y>60 && y<276) return "";
      return at(x,y,line("M0-5V5",colors[i%6],5),`rotate(${i*33+p*360})`);
    })
    +pennants+line("M0 4Q320 66 640 4",ink,2.5)
    +at(463,139,title("Happy",0,79,ink,-4)+title("Birthday",78,73,ink,-4))
    +list(range(6),i=>at(367+i*33,258,dot(0,0,6,colors[i]),`translate(0 ${4*wave(p,i*.13)})`))
    +path("M145 244H180Q174 283 224 290V297H100V290Q151 283 145 244","#51449b")
    +oval(162,247,130,20,ink)+oval(162,242,130,17,"#8077ce")
    +list(range(6),i=>at(63,121+i*20,
      path("M0 0Q99 17 198 0V20Q99 37 0 20Z",colors[i])
      +line("M1 0Q99 17 197 0",white,4)))
    +oval(162,120,100,16,white)
    +list(range(12),i=>dot(71+i*16.5,123+8*Math.sin(i*Math.PI/11),11,white))
    +list(range(5),i=>{
      const h=33+5*(2-Math.abs(i-2));
      return at(99+i*32,121,line(`M0 0V-${h}`,colors[i],9)
        +list(range(4),j=>line(`M-3 ${j*9-h+7}l6-4`,white,2.6))
        +at(0,-h-5,path("M0 0Q-15-5 1-23Q16-3 0 0","#f88227")+path("M0 0Q-8-4 1-14Q8-2 0 0","#ffe364"),
          `rotate(${12*wave(p,i*.43,3)})`));
    })
    +sparkles(p,[[55,87],[283,134],[322,95],[592,92],[567,259],[233,276]],white);
}

export const seniorLoops: Record<string, Loop> = {
  garden: { frames: 24, delay: 120, draw: garden },
  coast: { frames: 24, delay: 120, draw: coast },
  gilded: { frames: 24, delay: 120, draw: gilded },
  candles: { frames: 24, delay: 120, draw: candles },
  alpine: { frames: 24, delay: 120, draw: alpine },
  cherry: { frames: 24, delay: 120, draw: cherry },
  midnight: { frames: 24, delay: 120, draw: midnight },
  lemon: { frames: 24, delay: 120, draw: lemon },
  tea: { frames: 24, delay: 120, draw: tea },
  rainbow: { frames: 24, delay: 120, draw: rainbow },
};
