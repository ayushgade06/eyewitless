import type { Box } from './case.ts';

/** The whole print run uses these inks. Emerald is kept for the ring alone. */
export const INK = {
  ink: '#1b1420', paper: '#f3e3bf', lamp: '#f2a71b', vermilion: '#c8321f', peacock: '#0f6b6b', emerald: '#1fa35b',
  // Overprints: the same inks laid over one another.
  deep: '#0a4649', night: '#123340', hill: '#0b222b', maroon: '#7c2116', brass: '#c9821a', smoke: '#8f8d82', ash: '#c9c3b0',
  skinA: '#a5653a', skinB: '#8a4f2e', skinC: '#bd8150', skinD: '#6f3d25',
} as const;

/** One drawn thing, in one state. */
export interface Art { box: Box; svg: string }

/** Colour is printed slightly out of register with the ink line, as on a cheap label. */
const SLIP = 'translate(4 3)';

export class Pen {
  private out = '';
  fill(d: string, colour: string, opacity = 1): this {
    this.out += `<path d="${d}" fill="${colour}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
    return this;
  }
  shape(d: string, colour: string, width = 6): this {
    this.out += `<path d="${d}" fill="${colour}" transform="${SLIP}"/><path d="${d}" fill="none" stroke="${INK.ink}" stroke-width="${width}"/>`;
    return this;
  }
  line(d: string, width = 5, colour: string = INK.ink): this {
    this.out += `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}"/>`;
    return this;
  }
  /** Halftone shade. */
  dots(d: string): this {
    this.out += `<path d="${d}" fill="url(#dots)"/>`;
    return this;
  }
  /** Draw inside a moved, turned or scaled frame. */
  at(transform: string, draw: (p: Pen) => void): this {
    const p = new Pen();
    draw(p);
    this.out += `<g transform="${transform}">${p.out}</g>`;
    return this;
  }
  art(box: Box): Art { return { box, svg: this.out }; }
}

export const circle = (x: number, y: number, r: number, ry = r) =>
  `M${x - r} ${y}a${r} ${ry} 0 1 0 ${r * 2} 0a${r} ${ry} 0 1 0 ${-r * 2} 0Z`;
export const rect = (x: number, y: number, w: number, h: number, r = 0) => r
  ? `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - 2 * r)}q${-r} 0 ${-r} ${-r}v${-(h - 2 * r)}q0 ${-r} ${r} ${-r}Z`
  : `M${x} ${y}h${w}v${h}h${-w}Z`;

export const draw = (box: Box, f: (p: Pen) => void): Art => { const p = new Pen(); f(p); return p.art(box); };

/** A complete SVG file for one piece of art, cropped to its box. */
export const toSvg = ({ box: [x, y, w, h], svg }: Art, scale = 1): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${Math.ceil(w * scale)}" height="${Math.ceil(h * scale)}" stroke-linejoin="round" stroke-linecap="round">` +
  `<defs><pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><circle cx="4.5" cy="4.5" r="2.1" fill="${INK.ink}" opacity=".34"/></pattern></defs>${svg}</svg>`;
