// Cake stories for ages 0–4. Render with build-age-cards.ts. Each opening
// frame includes the full scene and greeting for still previews.
import { at, eye, list, partyHat, smile, wave, type Loop } from "./toddler-cards";
import type { AgeCardColor } from "../shared/ageCards";

const cream = "#fff8df", cocoa = "#582e43";
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const path = (d: string, color: string) => `<path d="${d}" fill="${color}"/>`;
const bg = (color: string) => path("M0 0H640V320H0Z",color);
const oval = (x: number, y: number, rx: number, ry: number, fill: string) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const dot = (x: number, y: number, r: number, color: string) => oval(x,y,r,r,color);
const line = (d: string, color: string, width = 3) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const greeting = (x: number, y: number, top: string, bottom: string, outline = "white") =>
  at(x,y,`<g stroke="${outline}" stroke-width="9" stroke-linejoin="round" paint-order="stroke" letter-spacing="-2">
      <text font-size="75" fill="${top}">Happy</text>
      <text y="81" font-size="62" fill="${bottom}">Birthday!</text></g>`,"rotate(-5)");
const shine = (p: number, points: number[][], color = "white") =>
  list(points,([x,y],i)=>at(x,y,path("M0-16Q1-2 13 0Q1 2 0 16Q-1 2-13 0Q-1-2 0-16",color),
    `scale(${.73+.32*wave(p,i*.29,2)})`));
const heart = path("M0 15C-35-6-11-24 0-10C11-24 35-6 0 15","#f45a78");
const star = path("M-5-20Q0-33 5-20L9-10 22-9Q34-8 24 1L15 9 18 21Q20 31 10 25L0 19-10 25Q-20 31-18 21L-15 9-24 1Q-34-8-22-9L-9-10Z","#ffce42");
const candle = (p: number, fill: string) =>
  line("M0 0V-29",fill,11)+line("M-4-4l8-5M-4-15l8-5M-4-26l6-4",cream,3)
  +at(0,-33,path("M0 0C-19-2-4-23 1-27Q20-2 0 0","#ff792e")
    +path("M0 0Q-11-1 1-16Q10 0 0 0","#ffef63"),`rotate(${10*wave(p,0,3)})`);

// A kitten peeks over a strawberry shortcake, paws resting on the frosting.
function kitty(p: number, color?: AgeCardColor) {
  const ginger = "#fd9957", jam = "#ee4965";
  const hide = ((1-wave(p,.25))/2)**3;
  const girl = color === "girls";
  const bow = list([-1,1],s=>at(0,0,
    path("M2 0C28-27 35-17 32 0C35 21 24 22 2 6Z","#e42769")
    +path("M6 1Q23-8 23 0Q23 8 6 4","#ad2056")
    +line("M15-8Q22-13 26-11","#ff90ba",3),`scale(${s} 1)`))
    +dot(0,1,10,"#ff6192")+dot(0,1,6,"#ffdf6e");
  const berry = path("M0 18C-28-5-12-20 0-14C13-20 27-5 0 18",jam)
    +path("M0-11L-13-16-7-8-8-3 0-9 9-4 7-11 13-17Z","#4aa17d")
    +dot(-5,0,2,cream)+dot(6,-3,2,cream)+dot(1,8,2,cream);
  const kitten = `
    ${list([-1,1],s=>at(0,0,
      path("M34-41Q75-100 84-74Q95-36 75-3Z",ginger)
      +path("M47-38Q75-76 76-62L72-20Z","#f97476"),`scale(${s} 1)`))}
    ${oval(0,0,87,66,ginger)}
    ${path("M-28-62Q-23-25-15-65M-5-66Q0-18 7-66M17-65Q25-25 30-62","#d96940")}
    ${oval(0,32,53,30,cream)}
    ${list([-1,1],s=>at(0,0,
      eye(37,-3,11,hide>.68?0:1)+oval(55,15,11,7,"#f77878")
      +(girl && hide<=.68 ? line("M43-10q5-2 6-7M46-5q6 0 9-4","#2f2a44",3.5) : "")
      +line("M69 7l28-4M69 17l29 6",cocoa,3),`scale(${s} 1)`))}
    ${path("M-9 11Q-10 4 0 6Q14 5 6 14L0 19Z",cocoa)}
    ${line("M-18 19Q-11 30 0 18Q11 30 18 19",cocoa,3)}
    ${at(-9,-57,partyHat(girl ? "#e42769" : "#4985ce","#ffde52"),"rotate(-10) scale(1.13)")}
    ${girl ? at(54,-48,bow,"rotate(22)") : ""}`;
  return bg("#ffc7bf")
    +list(range(14),i=>line(`M${i*50} 0V320`,"#ffe5c957",25))
    +path("M0 254Q335 231 640 252V320H0Z","#f48c8c")
    +oval(173,284,143,18,"#d96d78")+oval(173,276,136,16,cream)
    +at(173,127+76*hide,kitten,`rotate(${4*wave(p)})`)
    +path("M65 176H281V269Q173 291 65 269Z","#ee9861")
    +path("M65 209Q173 232 281 209V245Q173 268 65 245Z",cream)
    +list(range(7),i=>at(81+i*30.5,229+10*Math.sin(i*Math.PI/6),berry,"scale(.74)"))
    +oval(173,176,111,17,cream)
    +list(range(10),i=>dot(74+i*22,179+11*Math.sin(i*Math.PI/9),14,cream))
    +list([-1,1],s=>at(173+s*67,170,oval(0,0,23,17,ginger)+line("M-7 14V8M7 14V8","#d96940",3)))
    +at(173,179,berry)+greeting(465,130,"#7d3858","#c72955")
    +list([[48,77],[282,48],[366,57],[542,41],[446,262],[578,240]],([x,y],i)=>
      at(x,y+8*wave(p,i*.22),heart,`rotate(${15*wave(p,i*.31)}) scale(${.7+.18*wave(p,i*.3,2)})`))
    +shine(p,[[61,134],[311,115],[206,41],[608,85],[345,250],[505,251]]);
}

// Two tiny bees circle a beehive cake above a meadow of daisies.
function honey(p: number) {
  const gold = "#ffc334", amber = "#e38925", green = "#1c6b54";
  const daisy = list(range(6),i=>at(0,0,oval(0,-10,6,10,cream),`rotate(${60*i})`))+dot(0,0,7,"#ffaf27");
  const bee = (t: number) => at(0,0,
    oval(-6,-22,10,18,"#fff")+at(7,-15,oval(0,-10,10,18,"#fff"),`rotate(${38+26*wave(t,0,4)})`)
    +path("M-23-6L-38 0-23 6Z",cocoa)+oval(0,0,29,21,gold)
    +path("M-11-19Q-18 0-11 19L-22 14Q-28 0-21-14ZM-3-21Q-9 0-3 21L6 20Q1 0 6-20Z",cocoa)
    +eye(16,-3,4)+dot(12,7,4,"#f67768"),`rotate(${8*wave(t)})`);
  return bg("#a7ebdf")+dot(471,169,132,"#d5f4ce")
    +path("M0 214Q93 178 237 234T640 209V320H0Z","#86d0a2")
    +path("M0 273Q190 203 393 268T640 238V320H0Z","#4cae82")
    +list([22,66,155,207,283,326,605,639],(x,i)=>at(x,270+20*wave(i*.32),
      line("M0 0V90",green,4)+daisy,`rotate(${7*wave(p,i*.2)}) scale(${i%2?.85:.63})`))
    +greeting(171,129,green,"#c45a16")
    +oval(468,284,134,16,green)+oval(468,272,130,16,cream)
    +list(range(4),i=>{
      const w=116-i*14;
      return at(468,247-i*42,
        `<rect x="-${w}" y="-31" width="${2*w}" height="57" rx="28" fill="${amber}"/>
        <rect x="-${w}" y="-34" width="${2*w}" height="52" rx="26" fill="${gold}"/>`
        +line(`M${-w+16}-11q1-11 13-13`,"#ffea8a",6));
    })
    +oval(468,101,69,17,cream)+list(range(7),i=>dot(408+i*20,107+i%3*4,12,cream))
    +at(468,98,candle(p,"#f56461"))
    +eye(426,174,9)+eye(510,174,9)+smile(468,184,31,cocoa,4)
    +oval(412,192,11,7,"#fa8673")+oval(524,192,11,7,"#fa8673")
    +at(467,237,daisy,"scale(1.23)")
    +at(356+23*wave(p),63+13*wave(p,.25,2),bee(p))
    +at(591+14*wave(p,.55),104+29*wave(p,.28),bee(p+.35),"scale(-.9 .9)")
    +shine(p,[[57,56],[210,42],[302,100],[401,34],[547,56],[609,199]]);
}

// Three cupcake friends take turns bouncing. Their shadows shrink as they rise.
function cupcakes(p: number) {
  const plum = "#52296f";
  const friends = [
    ["#ec638c","#c83461","#fff1c0"],["#42caca","#0f979a","#ffabc2"],["#f69f3b","#e27322","#fff4eb"],
  ];
  const note = oval(-7,10,10,7,plum)+line("M1 10V-16Q17-16 14-6",plum,5);
  return bg("#e7cdff")
    +list(range(13),i=>at(i*54,0,path("M-24 0L1 29 24 0Z",["#ff819c","#ffcb47","#5ac7c7"][i%3])))
    +path("M0 284Q318 252 640 284V320H0Z","#c1a2eb")
    +`<text x="320" y="90" font-size="57" word-spacing="11" fill="${plum}" stroke="white" stroke-width="10" paint-order="stroke" letter-spacing="-2" stroke-linejoin="round">Happy Birthday!</text>`
    +list(friends,([wrap,shade,icing],i)=>{
      const t=(p+i/3)%1, hop=t<.4 ? Math.sin(Math.PI*t/.4) : 0;
      const x=147+i*173, y=287-29*hop;
      const cake = `
        ${line("M-21-32V-11M21-32V-11",plum,8)}
        ${oval(-26,-7,15,7,shade)}${oval(26,-7,15,7,shade)}
        ${list([-1,1],s=>at(56*s,-63,line(`M0 0l${22*s} ${-6-20*hop}`,plum,6)
          +dot(22*s,-6-20*hop,9,icing)))}
        ${path("M-65-92H65L50-23Q0-9-50-23Z",shade)}
        ${path("M-54-92H54L41-26Q0-14-41-26Z",wrap)}
        ${eye(-24,-57,7,hop>.75?0:1)}${eye(24,-57,7,hop>.75?0:1)}
        ${smile(0,-51,20,cocoa,4)}
        ${path("M-66-77Q-83-100-53-110Q-58-134-23-134Q-2-163 19-134Q57-133 51-111Q83-101 66-77Q52-64 36-76Q15-60 1-78Q-15-60-35-77Q-50-63-66-77",icing)}
        ${list(range(7),j=>at(-45+j*15,j%2?-115:-95,
          line("M-3 0H3",["#f64e79","#ff9d25","#9562d6"][j%3],5),`rotate(${j*44})`))}
        ${dot(0,-144,15,"#ef4166")}${dot(-5,-149,4,"#ffc0bd")}`;
      return oval(x,288,56-20*hop,9,"#ab80d4")
        +at(x,y,cake,`rotate(${5*wave(t)}) scale(${.93-.04*hop} ${.89+.02*hop})`);
    })
    +list([[40,150],[238,144],[404,146],[590,175]],([x,y],i)=>at(x,y+9*wave(p,i*.14,2),note,`rotate(${18*wave(p,i*.23)}) scale(.78)`))
    +shine(p,[[53,65],[315,129],[481,128],[590,66],[223,263],[404,251]]);
}

// An elephant waves a balloon while a little candle flickers on the cake.
function ellie(p: number) {
  const blue="#80bcea", deep="#5588ca", pink="#f582a4";
  const lift = wave(p), x=353+14*lift, y=69+8*wave(p,.25);
  const tip=395+7*lift;
  const ears = list([-1,1],s=>at(s*58,-5,oval(0,0,47,56,deep)+oval(0,0,37,46,"#e7a3c7"),
    `rotate(${s*(22+10*wave(p,0,2))})`));
  return bg("#ffdf9f")
    +path("M0 253Q213 217 640 250V320H0Z","#fba66f")
    +list(range(12),i=>dot(i*59,297-6*wave(i*.2),6,"#ffd092"))
    +greeting(160,135,"#345194","#ce3d61")
    +line(`M${x} ${y+38}Q${328-14*lift} 134 ${tip} 154`,cocoa,2)
    +at(x,y,oval(0,0,35,42,"#ed546b")+path("M0 39L-6 49H6Z","#ca3347")
      +line("M-20-11Q-18-22-7-26","#ffafb7",7)+at(4,6,star,"scale(.67)"),`rotate(${lift*6})`)
    +at(494,132,ears+oval(0,0,73,68,blue)
      +at(7,-59,partyHat("#44aa93","#fff9ae"),"rotate(10) scale(1.25)")
      +eye(-33,-3,9)+eye(33,-3,9)+oval(-48,14,11,7,pink)+oval(48,14,11,7,pink)
      +smile(14,30,24,cocoa,3))
    +line(`M487 143C485 201 390 208 ${tip} ${149+7*lift}`,deep,28)
    +line(`M487 141C484 193 390 201 ${tip} ${146+7*lift}`,blue,25)
    +line(`M${tip-11} ${143+7*lift}l23 3`,blue,9)
    +oval(487,283,133,15,"#db7665")+oval(487,276,131,14,cream)
    +path("M385 208H589V266Q487 287 385 266Z","#e55c86")
    +line("M385 243Q487 262 589 243","#fff0bc",10)
    +oval(487,206,103,16,cream)
    +list(range(9),i=>dot(397+i*22.5,210+9*Math.sin(i*Math.PI/8),13,cream))
    +at(554,202,candle(p,"#9569e1"))
    +list([416,471,523,558],(x,i)=>at(x,249,star,`scale(.43) rotate(${i*14})`))
    +shine(p,[[46,67],[241,38],[330,198],[407,59],[580,54],[613,184]]);
}

function spaceToppers(p: number) {
  const rocket = at(0,20,path("M-9 0Q-12 13 0 27Q12 13 9 0","#ff8b30")
    +path("M-5 0Q-5 9 0 17Q5 9 5 0","#fff174"),`scale(1 ${.85+.15*wave(p,0,3)})`)
    +path("M-10-3Q-26 4-23 27L-10 18H10L23 27Q26 4 10-3Z","#ff573c")
    +path("M0-37Q-23-17-12 18H12Q23-17 0-37","white")
    +path("M0-37Q-9-29-13-17H13Q9-29 0-37","#ff573c")
    +dot(0,-3,10,"#13448c")+dot(0,-3,7,"#41d4fa")+dot(-2,-5,2.5,"white")
    +line("M-10 19H10","#104486",5);
  const planet = oval(0,0,32,8,"#ffb12e")+dot(0,0,21,"#ff8e36")
    +path("M-19-9Q0-2 19-9L21-1Q0 6-21-1Z","#ffca54")
    +line("M-30-2C-43 11 43 11 30-2","#fff19c",6);
  return at(-73,-107,rocket,`rotate(${-24+4*wave(p)})`)
    +line("M71-62V-92",cream,5)+at(71,-99,planet,`rotate(${-22+9*wave(p)})`);
}

// A floating cake rocks gently beneath a field of shooting stars.
function starlight(p: number, color?: AgeCardColor) {
  const space = color === "boys";
  const cloud = path("M-92 0C-107-26-82-42-57-37C-48-87 17-91 32-51Q63-62 73-31Q105-20 91 0Z","#fff9ef");
  const topper = star+eye(-9,1,3)+eye(9,1,3)+smile(0,6,10,cocoa,2);
  const cake = `
    ${oval(0,64,131,18,"#9c82df")}
    ${oval(0,57,133,18,"#d2bafa")}
    ${list(space ? ["#ff8b30","#ffda55","#7ce5df","#37beee","#1654b2"]
      : ["#ff7c9c","#ffb650","#ffe88c","#6cd4c3","#9988fb"],(color,i)=>
      at(0,-64+i*23,path("M-101 0Q0 21 101 0V24Q0 47-101 24Z",color)))}
    ${oval(0,-62,103,15,"#fff9ef")}
    ${list(range(10),i=>dot(-91+i*20,-59+10*Math.sin(Math.PI*i/9),14,"#fff9ef"))}
    ${line("M0-64V-106",cream,6)}
    ${at(0,-116,topper,`rotate(${7*wave(p,0,2)}) scale(1.52)`)}
    ${space ? spaceToppers(p) + list(range(5),i=>at(-80+i*40,40+9*Math.sin(i*Math.PI/4),star,"scale(.31)"))
      : at(-64,-64,candle(p,"#fb7da4"),"scale(.72)")+at(64,-64,candle(p+.17,"#fb7da4"),"scale(.72)")}
    ${list([-1,1],s=>at(45*s,0,eye(0,0,8,wave(p,.11)<-.84 ? 0 : 1)+oval(s*10,16,11,6,"#f88b91")))}
    ${smile(0,9,31,cocoa,4)}`;
  return bg("#3a347c")+dot(171,142,133,"#594fad")
    +list(range(31),i=>dot(i*137%640,i*i*17%308,1.6+i%2,"#ad9af1"))
    +list([0,.46],(phase,i)=>{
      const t=(p+phase)%1;
      return at(623-i*222-145*t,6+44*t,`<g opacity="${Math.sin(Math.PI*t)}">
        ${path("M0 2L70-25 0-2Z","#ffd272")}${star}</g>`,"scale(.55)");
    })
    +greeting(468,136,"#fff6dd","#ffda70","#282158")
    +at(space ? 168 : 168+6*wave(p),184+9*wave(p,.25),cake,space ? "" : `rotate(${3*wave(p)})`)
    +list([0,126,231,359,476,617],(x,i)=>at(x,353+10*wave(p,i*.18),cloud,`scale(1 ${i%2?1.26:1})`))
    +shine(p,[[56,49],...(space ? [[36,112],[289,71]] : [[70,90],[267,83]]),
      [301,126],[349,59],[560,50],[597,237],[442,261]],cream);
}

export const toddlerCakes: Record<string, Loop> = {
  kitty: { frames: 20, delay: 120, draw: kitty },
  honey: { frames: 20, delay: 120, draw: honey },
  cupcakes: { frames: 20, delay: 120, draw: cupcakes },
  ellie: { frames: 20, delay: 120, draw: ellie },
  starlight: { frames: 20, delay: 120, draw: starlight },
};
