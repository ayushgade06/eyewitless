import { random, shuffle } from './case.ts';
import type { AuditClass } from '../blink/audit.ts';

export type Condition = 'blink' | 'open';
export interface Trial { object: number; condition: Condition; delayMs: number }
export interface TrialResult extends Trial { shownMs: number; pressMs: number | null; audit: AuditClass | null }

export const RESPONSE_MS = 2000;
/** An open-eye change waits at least this long after a blink ends. */
export const OPEN_AFTER_BLINK_MS = 500;

/** Objects 0–5 and 6–11 are matched sets. Which set goes with which condition is decided at random. */
export function schedule(seed: number, perCondition = 6): Trial[] {
  const rnd = random(seed);
  const flip = rnd() < 0.5;
  const objects = [shuffle([0, 1, 2, 3, 4, 5], rnd), shuffle([6, 7, 8, 9, 10, 11], rnd)];
  const trials = objects.flatMap((set, i) => set.slice(0, perCondition).map((object): Trial => ({
    object,
    condition: (i === 0) === flip ? 'blink' : 'open',
    delayMs: Math.round(2600 + rnd() * 2400),
  })));
  return shuffle(trials, rnd);
}

export interface EyeTestSummary {
  blink: { seen: number; of: number };
  open: { seen: number; of: number };
  /** Blink trials whose change was not covered by the eyelid. Listed apart, never dropped. */
  uncovered: { exposed: number; unknown: number; seen: number };
  falseAlarms: number;
}

export const noticed = (t: TrialResult): boolean =>
  t.pressMs !== null && t.pressMs >= t.shownMs && t.pressMs - t.shownMs <= RESPONSE_MS;

export function summarise(trials: TrialResult[], falseAlarms: number): EyeTestSummary {
  const count = (list: TrialResult[]) => ({ seen: list.filter(noticed).length, of: list.length });
  const blink = trials.filter((t) => t.condition === 'blink');
  const covered = blink.filter((t) => t.audit === 'HIDDEN' || t.audit === 'EDGE');
  const uncovered = blink.filter((t) => !covered.includes(t));
  return {
    blink: count(covered),
    open: count(trials.filter((t) => t.condition === 'open')),
    uncovered: {
      exposed: uncovered.filter((t) => t.audit === 'EXPOSED').length,
      unknown: uncovered.filter((t) => t.audit !== 'EXPOSED').length,
      seen: uncovered.filter(noticed).length,
    },
    falseAlarms,
  };
}

/** Gives a key press to the change it answers. Returns false for a false alarm. */
export function registerPress(trials: TrialResult[], pressMs: number): boolean {
  const last = trials.at(-1);
  if (!last || pressMs - last.shownMs > RESPONSE_MS) return false;
  last.pressMs ??= pressMs; // a second press for the same change is ignored
  return true;
}
