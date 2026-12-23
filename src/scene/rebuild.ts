import type { LoggedBlink, Session } from '../session.ts';
import { applyChanges, startState, type Beat, type Case, type Quiet, type SceneState } from './case.ts';

export interface Moment {
  beat: Beat;
  quiet: Quiet | null;
  /** Null when the beat happened in the blackout, not during a blink. */
  blink: LoggedBlink | null;
  before: SceneState;
  after: SceneState;
}

/** Rebuilds the night from a session log and the case file. Nothing else is needed. */
export function rebuild(c: Case, s: Session): Moment[] {
  let state = startState(c);
  const out: Moment[] = [];
  for (const beat of c.beats) {
    const blink = s.blinks.find((b) => b.beat === beat.n && b.drawMs !== null) ?? null;
    if (!blink && !(s.blackout ?? []).includes(beat.n)) break;
    const quiet = c.quiet.find((q) => q.id === blink?.quiet) ?? null;
    const after = { ...applyChanges(state, [...beat.changes, ...(quiet?.changes ?? [])]), clock: String(beat.n) };
    out.push({ beat, quiet, blink, before: state, after });
    state = after;
  }
  return out;
}
