import type { SceneState } from './case.ts';
import { toSvg, type Art } from './pen.ts';
import { now } from '../signals/types.ts';

export const W = 1920;
export const H = 1080;

type Sheet = Record<string, Record<string, Art>>;
type Bitmaps = Record<string, Record<string, { x: number; y: number; img: ImageBitmap }>>;

async function rasterise(art: Art): Promise<ImageBitmap> {
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(toSvg(art))}`;
  await img.decode();
  return createImageBitmap(img);
}

/** A tile of faint specks, so flat colour looks printed. Fixed, so it can never give a change away. */
function grainTile(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const px = g.createImageData(256, 256);
  let a = 7;
  for (let i = 0; i < px.data.length; i += 4) {
    a = (Math.imul(a, 1103515245) + 12345) >>> 0;
    const v = (a >>> 16) & 255;
    px.data.set(v > 128 ? [243, 227, 191, (v - 128) / 9] : [27, 20, 32, (128 - v) / 7], i);
  }
  g.putImageData(px, 0, 0);
  return c;
}

/** Draws scene states. Everything is turned into bitmaps up front, so a change is a single draw. */
export class Compositor {
  private readonly bitmaps: Bitmaps;
  private readonly order: string[];
  private readonly grain: HTMLCanvasElement;
  private readonly sign: ((g: CanvasRenderingContext2D) => void) | null;

  private constructor(order: string[], bitmaps: Bitmaps, sign: Compositor['sign']) {
    this.order = order;
    this.bitmaps = bitmaps;
    this.sign = sign;
    this.grain = grainTile();
  }

  static async load(order: string[], sheet: Sheet, sign: Compositor['sign'], progress: (k: number) => void = () => {}): Promise<Compositor> {
    const jobs = order.flatMap((id) => Object.entries(sheet[id]).map(([state, art]) => ({ id, state, art })));
    const out: Bitmaps = Object.fromEntries(order.map((id) => [id, {}]));
    let done = 0;
    await Promise.all(jobs.map(async ({ id, state, art }) => {
      if (art.svg) out[id][state] = { x: art.box[0], y: art.box[1], img: await rasterise(art) };
      progress(++done / jobs.length);
    }));
    return new Compositor(order, out, sign);
  }

  /** Composes a whole picture off screen. */
  compose(state: SceneState, into: HTMLCanvasElement = document.createElement('canvas')): HTMLCanvasElement {
    into.width = W;
    into.height = H;
    const g = into.getContext('2d', { alpha: false })!;
    this.order.forEach((id, i) => {
      const b = this.bitmaps[id][state[id]];
      if (b) g.drawImage(b.img, b.x, b.y);
      if (i === 0) this.sign?.(g);
    });
    g.fillStyle = g.createPattern(this.grain, 'repeat')!;
    g.fillRect(0, 0, W, H);
    return into;
  }
}

/** The visible picture and the next one, waiting. */
export class Stage {
  readonly canvas = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  private readonly art: Compositor;
  private next = document.createElement('canvas');
  private ready = false;

  constructor(art: Compositor, label: string) {
    this.art = art;
    this.canvas.width = W;
    this.canvas.height = H;
    this.canvas.className = 'stage';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', label);
    this.g = this.canvas.getContext('2d', { alpha: false })!;
  }

  get armed(): boolean { return this.ready; }
  prepare(state: SceneState): void { this.art.compose(state, this.next); this.ready = true; }
  disarm(): void { this.ready = false; }

  /** Shows the prepared picture: one draw. Returns the time it was done. */
  commit(): number {
    this.g.drawImage(this.next, 0, 0);
    this.ready = false;
    return now();
  }

  show(state: SceneState): void { this.prepare(state); this.commit(); }
}
