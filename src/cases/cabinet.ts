/** The steward's cabinet: twelve things on three shelves, for the Eye Test. */
import { circle, draw, INK as C, Pen, rect, type Art } from '../scene/pen.ts';

type Pair = [before: (p: Pen) => unknown, after: (p: Pen) => unknown];
const both = (f: (p: Pen, after: boolean) => unknown): Pair => [(p) => f(p, false), (p) => f(p, true)];

/** Drawn around 0,0 with the shelf at y = 80. Numbers 0–5 and 6–11 match: each pair changes in the same way. */
const THINGS: Pair[] = [
  // a thing changes colour
  both((p, b) => p.line('M-52 -34q52-70 104 0', 9).shape('M-62 80q-14-96 62-112q76 16 62 112Z', b ? C.peacock : C.lamp).shape('M58 20l40-34 6 14-36 50Z', b ? C.peacock : C.lamp).fill(circle(0, -40, 9), C.ink)),
  // a flame goes out
  both((p, b) => { p.shape('M-50 80h100l-10-20h-80Z', C.brass).shape(rect(-18, -20, 36, 80), C.paper).line('M0 -20v-14', 5); if (!b) p.shape('M0 -94q34 40 0 62q-34-22 0-62Z', C.lamp); }),
  // a creature turns round
  both((p, b) => p.shape('M-60 80h120l-12-18h-96Z', C.maroon).at(`scale(${b ? -1 : 1} 1)`, (f) => f.shape('M-72 10q60-66 118-6l34-28v72l-34-28q-58 60-118-10Z', C.vermilion).fill(circle(-38, 2, 7), C.ink).line('M-14 -22q14 28 0 58', 5))),
  // three become two
  both((p, b) => { if (!b) p.shape(circle(0, -8, 30, 38), C.paper); p.shape(circle(-34, 40, 32, 40), C.paper).shape(circle(34, 40, 32, 40), C.paper); }),
  // a thing opens
  both((p, b) => b ? p.shape('M0 80q-40-22-92-8v-70q52-14 92 8q40-22 92-8v70q-52-14-92 8Z', C.paper).line('M0 12v66M-72 26q32-6 54 4M-72 46q32-6 54 4M18 30q22-10 54-4M18 50q22-10 54-4', 4)
    : p.shape(rect(-42, -40, 84, 120, 6), C.peacock).line('M-24 -38v116', 5).shape(rect(-8, -14, 36, 22), C.lamp, 4)),
  // one thing becomes another
  both((p, b) => b ? p.shape('M-8 80v-90h16v90Z', C.ash).shape('M-26 -84h10v44h8v-44h16v44h8v-44h10v58q0 20-26 20t-26-20Z', C.ash)
    : p.shape('M-8 80v-90h16v90Z', C.ash).shape(circle(0, -46, 26, 42), C.ash)),
  both((p, b) => p.line('M46 -20q46 8 24 50t-30 24', 10).shape('M-44 -62h80l14 30q10 80-12 112h-78q-24-34-12-112Z', b ? C.lamp : C.vermilion).shape('M-44 -62l-24-8 14 34', b ? C.lamp : C.vermilion)),
  both((p, b) => { p.line('M-24 -72q24-40 48 0', 7).shape(rect(-34, -72, 68, 16), C.brass).shape(rect(-30, -56, 60, 112), b ? C.night : C.paper).shape('M-42 56h84v24h-84Z', C.brass); if (!b) p.shape('M0 -34q28 36 0 60q-28-24 0-60Z', C.lamp); else p.line('M0 24v-22', 5); }),
  both((p, b) => p.shape('M-58 80h116l-10-16h-96Z', C.maroon).at(`scale(${b ? -1 : 1} 1)`, (f) => f.line('M-6 44v20M12 44v20', 6).shape('M-74 -28l22-14q14-34 46-22q18 10 18 34l64-6q-10 80-72 82q-52-4-50-60Z', C.brass).fill(circle(-30, -40, 6), C.ink).line('M2 0q28 6 44-10', 5))),
  both((p, b) => { if (!b) p.shape(rect(-62, -10, 118, 26, 4), C.lamp); p.shape(rect(-70, 16, 140, 32, 4), C.peacock).shape(rect(-64, 48, 132, 32, 4), C.vermilion).line('M-46 18v28M-42 50v28', 5); }),
  both((p, b) => { if (b) p.shape('M-64 -4l-14-62h156l-14 62Z', C.brass).shape(rect(-64, -4, 128, 84, 5), C.maroon).fill(rect(-50, 6, 100, 14), C.ink); else p.shape(rect(-64, -14, 128, 94, 5), C.maroon).line('M-64 16h128', 5).shape(rect(-12, 6, 24, 24, 3), C.lamp, 4); }),
  both((p, b) => b ? p.shape('M-8 80l6-104h8l2 104Z', C.ash).shape('M-14 -24l14-62 18 62Z', C.ash).shape(rect(-22, -26, 46, 12), C.brass, 5)
    : p.shape(circle(0, -44, 32), C.lamp).fill(circle(0, -44, 13), C.maroon).shape('M-8 -14h16v94h-16Z', C.lamp).shape('M8 44h26v14h-26ZM8 64h20v14h-20Z', C.lamp, 5)),
];

const SHELF = [340, 640, 940];
const place = (i: number): [number, number] => [390 + (i % 4) * 380, SHELF[Math.floor(i / 4)] - 80];
/** Shelf positions are mixed, so matched things do not sit together. */
const SPOT = [0, 5, 10, 3, 8, 6, 7, 2, 1, 4, 11, 9];

const cupboard = draw([0, 0, 1920, 1080], (p) => {
  p.fill(rect(0, 0, 1920, 1080), C.deep);
  p.shape(rect(150, 40, 1620, 1010, 20), C.brass, 8).shape(rect(200, 90, 1520, 910, 8), C.peacock, 6);
  for (const y of SHELF) p.shape(rect(200, y, 1520, 26), C.maroon).dots(rect(204, y - 14, 1512, 12));
  for (let x = 186; x < 1760; x += 86) p.fill(circle(x, 65, 7), C.maroon);
});

export const CABINET: Record<string, Record<string, Art>> = {
  cupboard: { still: cupboard },
  ...Object.fromEntries(THINGS.map(([before, after], i) => {
    const [x, y] = place(SPOT[i]);
    const art = (f: (p: Pen) => unknown) => draw([x - 120, y - 130, 240, 224], (p) => p.at(`translate(${x} ${y})`, (q) => void f(q)));
    return [`thing${i}`, { before: art(before), after: art(after) }];
  })),
};
export const cabinetStart = (): Record<string, string> =>
  ({ cupboard: 'still', ...Object.fromEntries(THINGS.map((_, i) => [`thing${i}`, 'before'])) });
