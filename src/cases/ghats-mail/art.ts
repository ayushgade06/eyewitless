/** The dining car of the 9:40 Ghats Mail, monsoon, 1958. All of it drawn for this game. */
import type { Box } from '../../scene/case.ts';
import { circle, draw, INK as C, Pen, rect, type Art } from '../../scene/pen.ts';

const blank = (box: Box): Art => ({ box, svg: '' });

// ---------------------------------------------------------------- figures

interface Face {
  skin: string;
  w?: number; h?: number;
  look?: number;
  brow?: string;
  browTilt?: number;
  mouth?: string;
  lids?: number;
}

/** Head and neck, centred on 0,0, chin near y = h. */
function face(p: Pen, { skin, w = 58, h = 74, look = 0, brow = C.ink, browTilt = 0, mouth = 'M-16 38q16 9 32 0', lids = 0.35 }: Face): void {
  p.shape(`M-24 40v66h48v-66Z`, skin);
  p.dots('M-22 62q22 22 44 0v22q-22 16-44 0Z');
  p.shape(`M${-w} -6q-14 -4-13 12t16 20M${w} -6q14 -4 13 12t-16 20`, skin, 5);
  p.shape(`M${-w} ${-h * 0.35}q0 ${-h * 0.72} ${w} ${-h * 0.72}t${w} ${h * 0.72}q2 ${h * 0.7} ${-w * 0.42} ${h * 1.12}q${-w * 0.58} ${h * 0.36} ${-w * 1.16} 0q${-w * 0.44} ${-h * 0.42} ${-w * 0.42} ${-h * 1.12}Z`, skin);
  for (const s of [-1, 1]) {
    const x = s * w * 0.44;
    p.shape(`M${x - 15} -2q15 -15 30 0q-15 13-30 0Z`, C.paper, 3.5);
    p.fill(circle(x + look * 6, -2, 6.2), C.ink);
    p.line(`M${x - 17} ${-4 + lids}q17 -16 34 0`, 5.5);
    p.line(`M${x - 18} ${-24 - s * browTilt}q17 -10 36 ${s * browTilt * 2}`, 8, brow);
  }
  p.line(`M${look * 3} 2q-3 14-9 20q8 7 17 2`, 4.5);
  p.line(mouth, 5.5);
}

/** Shoulders and chest down to the table edge. */
const torso = (cx: number, y: number, half: number, bottom: number) =>
  `M${cx - 26} ${y}q${-half * 0.62} 14 ${-half * 0.82} 44q${-half * 0.2} 60 ${-half * 0.2} ${bottom - y - 44}h${(half + 26) * 2 - 2 * (half * 0.02)}q2 ${-(bottom - y - 90)} ${-half * 0.2} ${-(bottom - y - 44)}q${-half * 0.2} -32 ${-half * 0.82} -44Z`;

const TABLE = 722;

function fernandes(p: Pen): void {
  p.shape(torso(238, 512, 96, 760), C.brass);
  p.dots('M160 640q10 60 6 110h40l-10-120Z');
  p.shape('M212 512l26 62 26-62 24 30-42 96-14 4-46-100Z', C.paper, 5);
  p.shape('M222 528q16 14 32 0l8 22-24 14-24-14Z', C.vermilion, 5);
  p.shape('M168 560l44-44 8 130M308 560l-44-44-8 130', C.brass, 5);
  p.at('translate(238 428)', (f) => {
    f.shape('M-66 6q-26-104 66-108t66 108q14 28 6 60q-20-10-22-46l-100 0q-2 36-22 46q-8-32 6-60Z', C.ink);
    face(f, { skin: C.skinC, look: 1, browTilt: -3, mouth: 'M-9 42q9 5 18 0' });
    f.shape('M-60 -22q-2-66 62-64t58 64q-26-10-38-38q-24 34-82 38Z', C.ink, 4);
    f.fill('M0 30q-12-10-26 0q-10 7-16 2q8 14 24 10q12-2 18-8q6 6 18 8q16 4 24-10q-6 5-16-2q-14-10-26 0Z', C.ink);
  });
}

function mehraUpright(p: Pen): void {
  p.shape(torso(690, 520, 132, 760), C.paper);
  p.dots('M568 600q-14 80-10 150h50l-14-150Z');
  p.shape('M660 518l30 56 30-56 30 22-46 120h-28l-46-120Z', C.lamp, 5);
  p.shape('M650 524l-26 24 48 130 18-22-26-112ZM730 524l26 24-48 130-18-22 26-112Z', C.paper, 5);
  p.fill(circle(690, 690, 6), C.ink).fill(circle(690, 724, 6), C.ink);
  p.shape('M676 566l14 12 14-12v24l-14-10-14 10Z', C.vermilion, 4);
  p.at('translate(690 432)', (f) => {
    face(f, { skin: C.skinA, w: 76, h: 80, look: 1, browTilt: 3, mouth: 'M-20 46q20 14 40 0', lids: 2 });
    f.shape('M-76 -24q-6-60 76-62t76 62q-14-24-34-28q-44-12-84 0q-20 4-34 28Z', C.ink, 4);
    f.fill('M0 30q-14-8-34 4q14 8 34 2q20 6 34-2q-20-12-34-4Z', C.ink);
    f.line('M-30 64q30 18 60 0', 4);
  });
}

function mehraSlumped(p: Pen): void {
  p.shape('M556 760q-22-124 62-150q90-30 156 26q44 40 40 124Z', C.paper);
  p.dots('M572 760q-12-90 40-128q-10 70 6 128Z');
  p.line('M640 616q-10 60 6 140M742 640q10 50 4 110', 5);
  p.shape('M612 604q60-22 118 4l-14 26q-44-18-92-2Z', C.lamp, 5);
  p.at('translate(664 672) rotate(-82) scale(.92)', (f) => {
    f.shape('M-76 -6q-14 -4-13 12t16 20M76 -6q14 -4 13 12t-16 20', C.skinA, 5);
    f.shape('M-76 -28q0-58 76-58t76 58q2 56-32 90q-44 28-88 0q-34-34-32-90Z', C.skinA);
    f.shape('M-76 -24q-6-60 76-62t76 62q-14-24-34-28q-44-12-84 0q-20 4-34 28Z', C.ink, 4);
    for (const x of [-33, 33]) f.line(`M${x - 14} -8l28 14M${x - 14} 6l28 -14`, 6).line(`M${x - 17} -26q17-8 34 0`, 8);
    f.line('M0 4q-3 14-9 20q8 7 17 2', 4.5);
    f.fill('M0 32q-14-8-34 4q14 8 34 2q20 6 34-2q-20-12-34-4Z', C.ink);
    f.shape('M-9 46q9-6 18 0q0 13-9 13t-9-13Z', C.maroon, 4);
  });
}

function sathe(p: Pen): void {
  p.shape(torso(1204, 506, 84, 760), C.smoke);
  p.dots('M1262 560q36 70 30 190h-40l-10-160Z');
  p.shape('M1180 506l24 64 24-64 18 20-34 130h-16l-34-130Z', C.paper, 5);
  p.shape('M1197 560h14l8 74-15 18-15-18Z', C.peacock, 4);
  p.shape('M1172 512l-22 22 38 146 14-20-20-120ZM1236 512l22 22-38 146-14-20 20-120Z', C.smoke, 5);
  p.at('translate(1204 418)', (f) => {
    face(f, { skin: C.skinB, w: 50, h: 82, look: -1, brow: C.ash, browTilt: 7, mouth: 'M-14 44q14-5 28 0', lids: 3 });
    f.shape('M-50 -22q-10-46 10-60q-2 34-4 58ZM50 -22q10-46-10-60q2 34 4 58Z', C.ash, 4);
    f.line('M-22 -78q22-10 44 0', 4);
    f.line(`${circle(-22, -1, 18)}${circle(22, -1, 18)}M-4 -3q4-4 8 0M-40 -3l-12 -4M40 -3l12 -4`, 4);
    f.shape('M-14 58q14-8 28 0q-2 30-14 36q-12-6-14-36Z', C.ash, 4);
  });
}

function kulkarni(p: Pen): void {
  p.shape(torso(1476, 512, 92, 760), C.vermilion);
  p.shape('M1450 512q26 22 52 0l8 24q-34 26-68 0Z', C.skinB, 5);
  p.shape('M1398 566q90 20 176 180l-20 14h-96q-10-100-74-150Z', C.lamp);
  p.line('M1412 560q92 26 168 176', 5, C.maroon);
  for (const [x, y] of [[1440, 620], [1480, 652], [1470, 710], [1514, 700], [1524, 740]]) p.fill(circle(x, y, 6), C.maroon);
  p.at('translate(1476 432)', (f) => {
    f.shape(circle(44, -78, 34, 30), C.ink, 4);
    face(f, { skin: C.skinA, w: 54, h: 72, look: 1, browTilt: 1, mouth: 'M-14 38q14 10 28 0' });
    f.shape('M-54 -14q-8-72 54-72t54 72q-6-34-54-46q-46 10-54 46Z', C.ink, 4);
    f.line(`${circle(-24, -1, 19)}${circle(24, -1, 19)}M-5 -3q5-5 10 0`, 4.5, C.ink);
    f.fill(circle(0, -34, 5), C.vermilion);
    f.fill(circle(-60, 34, 6), C.lamp).fill(circle(60, 34, 6), C.lamp);
  });
}

function raghu(p: Pen): void {
  p.shape(torso(952, 424, 92, 940), C.paper);
  p.dots('M1010 500q32 90 26 420h-34l-14-380Z');
  p.shape('M856 640h192v46h-192Z', C.vermilion, 5);
  p.shape('M930 640h44v46h-44Z', C.lamp, 5);
  p.line('M952 440v200M952 690v230', 4.5);
  for (const y of [468, 516, 564, 612]) p.fill(circle(936, y, 6.5), C.brass).fill(circle(968, y, 6.5), C.brass);
  p.shape('M926 424q26 18 52 0l4 22q-30 16-60 0Z', C.paper, 5);
  p.at('translate(952 338) scale(.94)', (f) => {
    face(f, { skin: C.skinD, w: 52, h: 72, look: -1, browTilt: -2, mouth: 'M-15 38q15 12 30 0' });
    f.shape('M-60 -30q-10-56 60-60t60 60q-60-22-120 0Z', C.vermilion);
    f.shape('M-60 -30q60-24 120 0l-2 16q-58-20-116 0Z', C.lamp, 5);
    f.shape('M-4 -90q-4-26 18-34q18 16 6 38Z', C.lamp, 5);
  });
  // the arm that carries the tray
  p.shape('M876 462q-44 26-54 104q-2 26 20 30q22 2 28-22q4-34 26-62Z', C.paper);
  p.line('M824 566q20 12 44 6', 4.5);
  p.shape('M822 592q-14-6-10-20q18-8 40 0q14 8 8 24q-18 8-38-4Z', C.skinD, 5);
}

/** A sleeve and hand resting on the table; `skin` paints the hand or its glove. */
const hand = (x: number, y: number, sleeve: string, skin: string, flip = 1) => (p: Pen) =>
  p.at(`translate(${x} ${y}) scale(${flip} 1)`, (h) => {
    h.shape('M-96 -30q50-18 74 0l4 34q-46 10-84 2Z', sleeve, 5);
    h.shape('M-24 -28q34-10 58 6q16 12 14 22q-6 8-18 4h-50q-10-14-4-32Z', skin, 5);
    h.line('M10 -16q22 4 28 16M0 -8q22 4 28 12', 3.5);
  });

// ---------------------------------------------------------------- objects

const cup = (x: number, rim: 'red' | 'blue') => (p: Pen) => {
  p.shape(`M${x - 46} 712q46 18 92 0l-10 14q-36 12-72 0Z`, C.paper, 5);
  p.shape(`M${x + 26} 668q28-2 22 20q-6 16-28 14`, 'none', 7);
  p.shape(`M${x - 32} 652h64q0 50-22 62h-20q-22-12-22-62Z`, C.paper, 5);
  // The two rims differ in pattern as well as in colour.
  if (rim === 'red') p.shape(`M${x - 32} 652h64v14q-8 12-16 0q-8 12-16 0q-8 12-16 0q-8 12-16 0Z`, C.vermilion, 4);
  else p.shape(`M${x - 32} 652h64l-1 18h-62Z`, C.peacock, 4).line(`M${x - 20} 654v14M${x - 7} 654v14M${x + 7} 654v14M${x + 20} 654v14`, 4, C.paper);
};

const cloth = (x: number, w: number) => (p: Pen) => {
  p.shape(`M${x + 24} 760h${w - 48}l-8 176h${-(w - 64)}Z`, C.maroon, 5);
  p.shape(`M${x} ${TABLE}h${w}l-6 78q${-(w - 12) / 12} 24 ${-(w - 12) / 6} 0q${-(w - 12) / 12} 24 ${-(w - 12) / 6} 0q${-(w - 12) / 12} 24 ${-(w - 12) / 6} 0q${-(w - 12) / 12} 24 ${-(w - 12) / 6} 0q${-(w - 12) / 12} 24 ${-(w - 12) / 6} 0q${-(w - 12) / 12} 24 ${-(w - 12) / 6} 0Z`, C.paper);
  p.line(`M${x + 8} ${TABLE + 56}h${w - 16}`, 5, C.vermilion);
  p.line(`M${x + 2} ${TABLE + 1}h${w - 4}`, 8);
};

const violinCase = (state: 'shut' | 'ajar' | 'glint') => (p: Pen) => {
  const body = 'M296 690h40q14-10 40-10h100q24 0 24 21t-24 21h-140q-44 2-40-32Z';
  if (state === 'ajar') {
    p.shape('M300 690q-14-56 24-78q60-34 150-24q24 8 20 26q-90 10-150 40Z', C.ink);
    p.shape('M312 684q-6-42 20-58q56-28 140-22q-70 14-124 48Z', C.vermilion, 4);
    p.shape('M328 690q20-26 60-16q40 2 90-4l4 14h-150Z', C.brass, 4);
  } else {
    p.shape('M296 690q-6-34 34-40q50 12 70 6h76q26 4 24 38h-204Z', C.ink);
    p.line('M318 662q20-8 60 4h86', 4, C.brass);
  }
  p.shape(body, C.ink);
  p.line('M306 696h190', 4, C.brass);
  p.shape(rect(388, 686, 26, 18, 3), C.lamp, 4);
  if (state === 'glint') p.shape('M440 696q14-17 32 0q-16 15-32 0Z', C.emerald, 4).fill(circle(451, 694, 3), C.paper);
};

const vial = (p: Pen) => {
  p.shape('M-9 -34h18v12l8 12v32q0 8-8 8h-18q-8 0-8-8v-32l8-12Z', C.paper, 4.5);
  p.shape(rect(-10, -46, 20, 13, 3), C.maroon, 4);
};

const specimenBox = (state: 'shut' | 'open' | 'emptied') => (p: Pen) => {
  if (state === 'shut') {
    p.shape(rect(1560, 634, 124, 88, 4), C.brass);
    p.line('M1560 662h124', 5);
    p.shape(rect(1610, 652, 24, 22, 3), C.paper, 4);
    p.line('M1600 634q0-20 22-20t22 20', 6);
    return;
  }
  p.shape('M1564 654l10-74h100l8 74Z', C.brass);
  p.shape('M1580 648l7-56h76l6 56Z', C.maroon, 4);
  p.shape(rect(1560, 654, 124, 68, 4), C.brass);
  p.shape(rect(1572, 648, 100, 20), C.ink, 4);
  p.at('translate(1590 640) scale(.62)', vial).at('translate(1654 640) scale(.62)', vial);
  if (state === 'open') p.at('translate(1622 628) scale(.98)', (v) => { vial(v); v.shape('M-13 -4h26v20h-26Z', C.vermilion, 3.5); });
  p.shape(rect(1564, 662, 116, 58, 3), C.brass, 5);
  p.shape(rect(1610, 676, 24, 20, 3), C.paper, 4);
};

const seat = (x: number, w: number) => (p: Pen) => {
  p.shape(rect(x, 540, w, 400, 26), C.maroon);
  p.dots(rect(x + 6, 548, 34, 380, 12));
  for (const dx of [0.28, 0.5, 0.72]) for (const y of [590, 650]) p.fill(circle(x + w * dx, y, 6), C.ink);
};

function windowFrame(p: Pen, x: number, hills: string): void {
  p.shape(rect(x, 178, 330, 330, 34), C.brass);
  p.shape(rect(x + 20, 198, 290, 290, 20), C.night, 5);
  p.fill(hills, C.hill);
  p.line(`M${x + 165} 200v286`, 7);
}

const window3Rain = (p: Pen) => {
  let d = '';
  for (let i = 0; i < 26; i++) d += `M${1356 + ((i * 67) % 276)} ${206 + ((i * 41) % 236)}l-9 34`;
  p.line(d, 3.5, C.ash);
};

function lamp(p: Pen, x: number): void {
  p.line(`M${x} 92v44`, 6);
  p.shape(`M${x - 44} 176q0-40 44-40t44 40Z`, C.lamp);
  p.shape(`M${x - 16} 178q16 22 32 0Z`, C.paper, 5);
}

const background = draw([0, 0, 1920, 1080], (p) => {
  p.fill(rect(0, 0, 1920, 1080), C.peacock);
  for (let x = 60; x < 1700; x += 118) p.line(`M${x} 96v470`, 3, C.deep);
  p.fill('M560 176L250 720h640ZM1366 176L1040 720h640Z', C.lamp, 0.13);
  // cornice, with the printed border of a label
  p.shape(rect(-10, -10, 1940, 74), C.vermilion);
  let teeth = 'M0 64';
  for (let x = 0; x < 1920; x += 48) teeth += `l24 26l24 -26`;
  p.shape(`${teeth}Z`, C.lamp, 5);
  for (let x = 24; x < 1920; x += 48) p.fill(circle(x, 30, 8), C.paper);
  // wainscot and floor
  p.shape(rect(-10, 566, 1730, 390), C.deep);
  for (let x = 20; x < 1700; x += 140) p.line(rect(x, 596, 108, 320, 8), 4, C.hill);
  p.shape(rect(-10, 936, 1940, 160), C.ink, 4);
  for (let x = -40; x < 1960; x += 96) p.shape(`M${x} 1010l48-46 48 46-48 46Z`, C.maroon, 4).fill(circle(x + 48, 1010, 9), C.lamp);
  // night outside
  windowFrame(p, 74, 'M94 430q60-70 110-30t80-40t100 50v78H94Z');
  windowFrame(p, 524, 'M544 440q50-60 90-20t110-90q50 20 90 70v88H544Z');
  windowFrame(p, 1330, 'M1350 400q60-50 110 10t80 0t100-50v128h-290Z');
  p.fill(circle(1590, 258, 30), C.paper);
  // racks
  for (const x of [74, 1330]) p.line(`M${x} 152h330M${x + 20} 152v-28M${x + 310} 152v-28`, 7, C.brass);
  p.shape(rect(120, 104, 130, 46, 8), C.smoke, 5).line('M150 104v46M222 104v46', 4);
  p.shape(rect(1480, 98, 150, 52, 8), C.maroon, 5).shape(rect(1400, 114, 70, 36, 6), C.lamp, 5);
  lamp(p, 560); lamp(p, 1366);
  p.shape(rect(1696, 150, 218, 800), C.brass);
});

const door = (open: boolean) => (p: Pen) => {
  p.shape(rect(1718, 176, 176, 760), open ? C.night : C.vermilion);
  if (open) {
    p.fill('M1720 640q60-90 100-40t74-60v394h-174Z', C.hill);
    for (const [x, y] of [[1752, 240], [1840, 226], [1800, 320], [1866, 372], [1748, 420], [1822, 468]]) p.fill(circle(x, y, 4.5), C.paper);
    p.line('M1760 520l-9 34M1812 560l-9 34M1860 500l-9 34M1790 660l-9 34M1850 700l-9 34M1744 740l-9 34', 3.5, C.ash);
    p.shape('M1718 176l34 26v708l-34 26Z', C.maroon, 5);
    p.line('M1876 420v300', 9, C.brass);
  } else {
    p.shape(circle(1806, 330, 58), C.night, 6).line(circle(1806, 330, 46), 4, C.brass);
    p.line(rect(1744, 440, 124, 200, 6), 5).line(rect(1744, 672, 124, 230, 6), 5);
    p.shape(circle(1870, 560, 11), C.lamp, 5);
  }
};

const clock = (minute: number) => draw([888, 88, 128, 128], (p) => {
  p.shape(circle(952, 150, 52), C.brass).shape(circle(952, 150, 40), C.paper, 4);
  for (let i = 0; i < 12; i++) p.line(`M${952 + 33 * Math.sin(i * Math.PI / 6)} ${150 - 33 * Math.cos(i * Math.PI / 6)}L${952 + 37 * Math.sin(i * Math.PI / 6)} ${150 - 37 * Math.cos(i * Math.PI / 6)}`, 3.5);
  const m = (40 + minute) * Math.PI / 30;
  const h = (9 + (40 + minute) / 60) * Math.PI / 6;
  p.line(`M952 150L${952 + 19 * Math.sin(h)} ${150 - 19 * Math.cos(h)}`, 7).line(`M952 150L${952 + 30 * Math.sin(m)} ${150 - 30 * Math.cos(m)}`, 4.5);
  p.fill(circle(952, 150, 5), C.vermilion);
});

const bellCord = (cut: boolean) => (p: Pen) => {
  p.shape(rect(1072, 88, 26, 16, 3), C.brass, 4);
  if (cut) p.line('M1085 104v44M1085 146l-8 16M1085 146l1 18M1085 146l9 14', 5, C.lamp);
  else p.line('M1085 104v156', 9).line('M1085 104v156', 4, C.lamp).shape('M1072 260h26l8 48h-42Z', C.vermilion, 5).line('M1076 308v14M1085 308v18M1094 308v14', 4);
};

// ---------------------------------------------------------------- quiet things

const tag = (colour: string) => draw([226, 120, 60, 80], (p) => p.line('M246 128v16', 4).shape('M232 146l14-8 14 8v40h-28Z', colour, 4.5));
const newspaper = (photo: boolean) => draw([96, 660, 176, 74], (p) => {
  p.shape('M108 722l14-46h134l-8 46Z', C.paper, 5);
  p.line('M130 688h112', 7);
  if (photo) p.shape('M130 698h46l-4 18h-46Z', C.smoke, 3).line('M188 700h48M186 708h48M184 716h48', 3);
  else p.line('M128 700h50M126 708h50M124 716h50', 3).shape('M190 698h48l-4 18h-48Z', C.smoke, 3);
});
const umbrella = (hooked: boolean) => draw([4, 480, 90, 470], (p) => {
  const dx = hooked ? 6 : 14;
  p.at(`translate(${40 + dx} 0) rotate(${hooked ? 0 : 5} 0 940)`, (u) => {
    u.line('M0 548v-34q0-18-15-18t-15 16', 8, C.brass);
    u.shape(hooked ? 'M-13 548h26l-10 350h-6Z' : 'M-13 548h26l5 200-15 150h-6l-15-150Z', hooked ? C.vermilion : C.ash, 5);
    if (!hooked) u.line('M0 556v320', 4);
  });
});
const curtain = (tied: boolean) => draw([376, 176, 70, 356], (p) => tied
  ? p.shape('M386 184h52q0 120-22 176q14 60 20 160h-50Z', C.vermilion).shape(rect(384, 350, 40, 18, 6), C.lamp, 4)
  : p.shape('M386 184h52l-2 336h-50Z', C.vermilion).line('M404 200v306M420 200v306', 4));
const ashtray = (full: boolean) => draw([524, 676, 60, 60], (p) => dish(p, full));
function dish(p: Pen, full: boolean): void {
  p.shape('M530 706h48l-8 18h-32Z', C.peacock, 4.5);
  if (full) p.shape('M540 706q12-16 26 0Z', C.ash, 4).line('M556 700l16-14', 5, C.paper);
}
const flowers = (n: 2 | 3) => draw([1384, 584, 70, 142], (p) => {
  const heads = n === 3 ? [[1402, 622], [1420, 604], [1438, 624]] : [[1404, 618], [1436, 616]];
  for (const [x, y] of heads) p.line(`M${x} ${y}L1420 690`, 4.5, C.deep);
  for (const [x, y] of heads) p.shape(circle(x, y, 13), C.vermilion, 4).fill(circle(x, y, 4.5), C.lamp);
  p.shape('M1406 674h28l6 48h-40Z', C.paper, 5);
});
const tassel = (long: boolean) => draw([1344, 186, 44, 74], (p) => p.line(`M1366 194v${long ? 26 : 10}`, 4).shape(`M1358 ${long ? 220 : 204}h16l5 ${long ? 28 : 22}h-26Z`, C.vermilion, 4));
const menu = (closed: boolean) => draw([1472, 640, 72, 92], (p) => p.at('translate(874 0)', (m) => closed
  ? m.shape('M612 652h44v70h-44Z', C.peacock, 5).line('M624 672h20', 4, C.lamp)
  : m.shape('M606 656l26 8 26-8v58l-26 8-26-8Z', C.paper, 5).line('M632 664v58M612 672l14 4M612 684l14 4M638 676l14-4M638 688l14-4', 3.5)));
const picture = (ship: boolean) => draw([1122, 176, 168, 156], (p) => {
  p.shape(rect(1132, 186, 148, 134), C.lamp).shape(rect(1148, 202, 116, 102), ship ? C.night : C.paper, 4);
  if (ship) p.fill('M1168 270h76l-14 20h-48Z', C.paper).fill('M1200 264v-46l34 44Z', C.vermilion);
  else p.fill('M1150 302l36-56 24 30 20-24 32 50Z', C.peacock).fill(circle(1236, 226, 11), C.vermilion);
});

// ---------------------------------------------------------------- the sheet

const L = (box: Box, f: (p: Pen) => unknown): Art => draw(box, (p) => void f(p));

export const ART: Record<string, Record<string, Art>> = {
  background: { still: background },
  rain: { on: L([1340, 190, 310, 300], window3Rain), off: blank([1340, 190, 310, 300]) },
  blind: {
    up: L([530, 186, 320, 60], (p) => p.shape(rect(540, 194, 298, 30, 6), C.brass, 5)),
    half: L([530, 186, 320, 230], (p) => p.shape(rect(540, 194, 298, 172, 4), C.brass, 5).line('M542 226h294M542 258h294M542 290h294M542 322h294', 8, C.maroon).line('M689 368v22', 4).fill(circle(689, 396, 8), C.ink)),
  },
  door: { shut: L([1700, 160, 220, 790], door(false)), open: L([1700, 160, 220, 790], door(true)) },
  picture: { hills: picture(false), ship: picture(true) },
  bell: { whole: L([1050, 80, 70, 256], bellCord(false)), cut: L([1050, 80, 70, 256], bellCord(true)) },
  clock: Object.fromEntries(Array.from({ length: 15 }, (_, i) => [String(i), clock(i)])),
  curtain: { tied: curtain(true), loose: curtain(false) },
  tag: { red: tag(C.vermilion), pale: tag(C.paper) },
  tassel: { long: tassel(true), short: tassel(false) },
  umbrella: { grey: umbrella(false), red: umbrella(true) },
  seats: { still: L([90, 530, 1600, 420], (p) => { for (const [x, w] of [[106, 270], [556, 270], [1082, 246], [1360, 236]]) seat(x, w)(p); }) },
  fernandes: { sits: L([90, 290, 300, 480], fernandes) },
  raghu: { stands: L([790, 210, 290, 750], raghu) },
  tray: {
    full: L([760, 470, 180, 130], (p) => p
      .shape('M812 556q-6-42 28-44q34 2 28 44Z', C.lamp, 5).line('M868 524q22 2 14 24', 6).shape('M812 530l-22-10 4 12 20 14Z', C.lamp, 4).fill(circle(840, 506, 6), C.ink)
      .shape('M884 534h34q0 20-10 24h-14q-10-4-10-24Z', C.paper, 4.5)
      .shape('M770 558h160l-12 18h-136Z', C.smoke, 5)),
    empty: L([760, 470, 180, 130], (p) => p.shape('M770 558h160l-12 18h-136Z', C.smoke, 5)),
  },
  mehra: { upright: L([520, 320, 340, 450], mehraUpright), slumped: L([520, 320, 340, 450], mehraSlumped) },
  sathe: { sits: L([1080, 300, 250, 470], sathe), gone: blank([1080, 300, 250, 470]) },
  kulkarni: { sits: L([1340, 310, 280, 460], kulkarni) },
  tables: { still: L([70, 700, 1640, 250], (p) => { for (const [x, w] of [[84, 508], [604, 290], [996, 336], [1378, 314]]) cloth(x, w)(p); }) },
  newspaper: { left: newspaper(true), right: newspaper(false) },
  ashtray: { empty: ashtray(false), full: ashtray(true) },
  violin: { shut: L([284, 570, 232, 162], violinCase('shut')), ajar: L([284, 570, 232, 162], violinCase('ajar')), glint: L([284, 570, 232, 162], violinCase('glint')) },
  menu: { open: menu(false), closed: menu(true) },
  mehraHand: { rests: L([630, 670, 180, 70], hand(748, 716, C.paper, C.skinA)) },
  ring: { on: L([758, 688, 40, 34], (p) => p.shape(circle(777, 704, 10, 9), C.emerald, 4).fill(circle(774, 701, 2.6), C.paper)), gone: blank([758, 688, 40, 34]) },
  mehraCup: { none: blank([780, 640, 110, 92]), red: L([780, 640, 110, 92], cup(838, 'red')), blue: L([780, 640, 110, 92], cup(838, 'blue')) },
  satheCup: { blue: L([1030, 640, 120, 92], cup(1092, 'blue')), red: L([1030, 640, 120, 92], cup(1092, 'red')) },
  hiddenVial: { none: blank([1002, 696, 66, 34]), shown: L([1002, 690, 66, 40], (p) => p.at('translate(1036 711) rotate(-90) scale(.66)', (v) => { vial(v); v.shape('M-15 -4h30v18h-30Z', C.vermilion, 3.5); })) },
  satheHand: {
    gloved: L([1130, 670, 180, 70], hand(1194, 716, C.smoke, C.ash, -1)),
    bare: L([1130, 670, 180, 70], hand(1194, 716, C.smoke, C.skinB, -1)),
    gone: blank([1130, 670, 180, 70]),
  },
  flowers: { three: flowers(3), two: flowers(2) },
  box: { shut: L([1548, 566, 148, 164], specimenBox('shut')), open: L([1548, 566, 148, 164], specimenBox('open')), emptied: L([1548, 566, 148, 164], specimenBox('emptied')) },
};
