/** The case file: what is in the picture, what changes, and what the witness is asked. */
export type Region = 'L' | 'C' | 'R';
/** x, y, width, height on the 1920 × 1080 picture. */
export type Box = [number, number, number, number];

export interface Change { layer: string; set: string }
export interface Step { caption: string; region: Region; focus: Box; changes: Change[] }
export interface Beat extends Step { n: number }
export interface Quiet extends Step { id: string }
export interface Question {
  id: string;
  text: string;
  options: string[];
  /** Index into `options`. */
  answer: number;
  /** The question makes sense only if this beat happened. Null: about something that never changed. */
  needsBeat: number | null;
  /** Used only when another question had to be dropped. */
  spare?: boolean;
}
export interface Case {
  id: string;
  title: string;
  version: number;
  canvas: [number, number];
  /** Drawing order, back to front, with the state each layer starts in. */
  layers: { id: string; start: string }[];
  beats: Beat[];
  quiet: Quiet[];
  questions: Question[];
  solution: string[];
}

export type SceneState = Record<string, string>;

const BEATS = 14;
const QUIET = 10;

/** Throws one readable message listing everything wrong with the file. */
export function validateCase(c: Case, art: Record<string, Record<string, unknown>>): Case {
  const bad: string[] = [];
  const check = (ok: boolean, message: string) => { if (!ok) bad.push(message); };
  const [W, H] = c.canvas;
  check(W === 1920 && H === 1080, 'canvas must be 1920 × 1080');

  const ids = c.layers.map((l) => l.id);
  check(new Set(ids).size === ids.length, 'layer ids must be unique');
  for (const l of c.layers) check(!!art[l.id] && l.start in art[l.id], `layer "${l.id}" has no art for its starting state "${l.start}"`);

  check(c.beats.length === BEATS && c.beats.every((b, i) => b.n === i + 1), `beats must be numbered 1 to ${BEATS} without gaps`);
  check(c.quiet.length === QUIET, `there must be ${QUIET} quiet changes`);

  const state: SceneState = startState(c);
  const steps: [string, Step][] = [...c.beats.map((b): [string, Step] => [`beat ${b.n}`, b]), ...c.quiet.map((q): [string, Step] => [`quiet "${q.id}"`, q])];
  for (const [name, s] of steps) {
    check(s.changes.length > 0, `${name} changes nothing`);
    const [x, y, w, h] = s.focus;
    check(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= W && y + h <= H, `${name} points outside the picture`);
    check(y + h <= H * 0.88, `${name} sits in the bottom 12% of the picture, where looking down can hide it`);
    for (const ch of s.changes) {
      check(ids.includes(ch.layer), `${name} changes unknown layer "${ch.layer}"`);
      check(!!art[ch.layer]?.[ch.set] || ch.set in (art[ch.layer] ?? {}), `${name} sets "${ch.layer}" to "${ch.set}", which has no art`);
      check(state[ch.layer] !== ch.set, `${name} sets "${ch.layer}" to "${ch.set}", which it already is`);
      state[ch.layer] = ch.set;
    }
  }
  const beatLayers = new Set(c.beats.flatMap((b) => b.changes.map((ch) => ch.layer)));
  for (const q of c.quiet) for (const ch of q.changes) check(!beatLayers.has(ch.layer), `quiet "${q.id}" reuses story layer "${ch.layer}"`);

  for (const q of c.questions) {
    check(q.options.length >= 3 && q.options.length <= 4, `question "${q.id}" needs 3 or 4 options`);
    check(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, `question "${q.id}" has no valid answer`);
    check(q.needsBeat === null || (q.needsBeat >= 1 && q.needsBeat <= BEATS), `question "${q.id}" needs a beat that does not exist`);
  }
  if (bad.length) throw new Error(`Case "${c.id}" is not valid:\n- ${bad.join('\n- ')}`);
  return c;
}

export const startState = (c: Case): SceneState => Object.fromEntries(c.layers.map((l) => [l.id, l.start]));
export const applyChanges = (s: SceneState, changes: Change[]): SceneState =>
  ({ ...s, ...Object.fromEntries(changes.map((ch) => [ch.layer, ch.set])) });

/** Small seeded generator (mulberry32), so a session can be rebuilt from its seed. */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(items: readonly T[], rnd: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export interface Planned { beat: Beat; quiet: Quiet | null }

/** Walks through the story, one beat per blink, adding a quiet change on the far side of the picture. */
export class Story {
  state: SceneState;
  done = 0;
  readonly case: Case;
  private pool: Quiet[];

  constructor(c: Case, seed: number) {
    this.case = c;
    this.state = startState(c);
    this.pool = shuffle(c.quiet, random(seed));
  }

  get finished(): boolean { return this.done >= this.case.beats.length; }

  /** `gaze` is the third of the screen the player is looking at, when known. */
  plan(gaze: Region | null = null): Planned | null {
    if (this.finished) return null;
    const beat = this.case.beats[this.done];
    const free = this.pool.filter((q) => q.region !== beat.region);
    return { beat, quiet: free.find((q) => q.region !== gaze) ?? free[0] ?? null };
  }

  /** The picture as it will be after `p`: story change, quiet change, and one minute on the clock. */
  preview(p: Planned): SceneState {
    return { ...applyChanges(this.state, [...p.beat.changes, ...(p.quiet?.changes ?? [])]), clock: String(p.beat.n) };
  }

  commit(p: Planned): void {
    this.state = this.preview(p);
    this.pool = this.pool.filter((q) => q !== p.quiet);
    this.done = p.beat.n;
  }
}
