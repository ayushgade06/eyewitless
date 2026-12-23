import type { AuditClass, RawSample, Timing } from './blink/audit.ts';
import type { BlinkRecord } from './blink/engine.ts';
import type { Calibration } from './blink/calibrate.ts';
import type { Answer } from './scene/interview.ts';
import type { EyeTestSummary, TrialResult } from './scene/eyetest.ts';
import type { SourceKind } from './signals/types.ts';

export interface LoggedBlink extends BlinkRecord {
  beat: number | null;
  quiet: string | null;
  audit: AuditClass | null;
  /** Whether SmartSpectra's own BLINKING flag fired near this closure. Null when there was no flag stream. */
  sdkFlagAgreed: boolean | null;
}

/** Everything the game remembers. Lives in memory; written only if the player chooses Save. */
export interface Session {
  schema: 1;
  appVersion: string;
  sdkVersion: string | null;
  sourceKind: SourceKind;
  caseId: string;
  seed: number;
  mode: 'natural' | 'shutter';
  calibration: Calibration;
  timing: Timing;
  samples: RawSample[];
  flags: [tMs: number, detected: boolean][];
  blinks: LoggedBlink[];
  /** Beats finished during a dip to black because the player hardly blinked. Not counted as blinks. */
  blackout: number[];
  pauses: { fromMs: number; toMs: number | null; reason: string }[];
  answers: Answer[];
  eyeTest: { trials: TrialResult[]; falseAlarms: number; summary: EyeTestSummary } | null;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numOrNull = (v: unknown) => v === null || isNum(v);

/** Checks a file someone picked before any of it is used. Text from it is never shown. */
export function parseSession(text: string): Session {
  const fail = (why: string): never => { throw new Error(`That file is not an Eyewitless session: ${why}.`); };
  if (text.length > 20_000_000) fail('it is too large');
  let s: Session;
  try { s = JSON.parse(text); } catch { return fail('it is not valid JSON'); }
  if (typeof s !== 'object' || s === null || s.schema !== 1) fail('the version is not recognised');
  if (!['live', 'recording', 'simulated'].includes(s.sourceKind)) fail('its source is missing');
  if (!isNum(s.seed)) fail('its seed is missing');
  const c = s.calibration;
  if (!c || ![c.openRef, c.closedRef, c.lookDown, c.onsetLevel].every(isNum) || c.openRef <= c.closedRef) fail('its calibration is damaged');
  const t = s.timing;
  if (!t || !isNum(t.cameraOffsetMs) || !isNum(t.displayOffsetMs) || typeof t.measured !== 'boolean') fail('its timing is damaged');
  if (!Array.isArray(s.samples) || s.samples.length < 2 || s.samples.length > 400_000) fail('it has no eye samples');
  let last = -Infinity;
  for (const row of s.samples) {
    if (!Array.isArray(row) || row.length !== 2 || !isNum(row[0]) || !isNum(row[1]) || row[0] <= last) fail('its eye samples are out of order');
    last = row[0];
  }
  if (!Array.isArray(s.blinks) || !s.blinks.every((b) => b && isNum(b.onsetMs) && [b.drawMs, b.reopenMs, b.beat, b.dataAgeMs].every(numOrNull)
    && ['committed', 'aborted', 'unarmed'].includes(b.outcome) && [null, 'HIDDEN', 'EDGE', 'EXPOSED', 'UNKNOWN'].includes(b.audit))) fail('its blinks are damaged');
  if (![s.blackout, s.answers, s.flags, s.pauses].every(Array.isArray) || !s.blackout.every(isNum) || !s.flags.every((f) => Array.isArray(f) && isNum(f[0]))
    || !s.answers.every((a) => a && typeof a.id === 'string' && numOrNull(a.choice) && ['swear', 'think', 'unseen'].includes(a.confidence) && typeof a.correct === 'boolean')) fail('its answers are damaged');
  s.eyeTest = null; // shown once, straight after the test, and never read back
  return s;
}

/** The SDK flag agrees when it fired between just before the lid moved and shortly after it reopened. */
export function flagAgrees(b: BlinkRecord, flags: Session['flags']): boolean | null {
  if (flags.length === 0) return null;
  const end = (b.reopenMs ?? b.onsetMs + 400) + 150;
  return flags.some(([t, detected]) => detected && t >= b.onsetMs - 50 && t <= end);
}
