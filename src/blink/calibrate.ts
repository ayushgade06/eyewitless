import { CALIBRATION, TUNING } from './tuning.ts';
import { openness } from './openness.ts';

export interface Calibration {
  openRef: number;
  closedRef: number;
  /** Openness (normalised) while looking down. */
  lookDown: number;
  onsetLevel: number;
}

export type CalibrationResult = { ok: true; value: Calibration } | { ok: false; reason: 'few-samples' | 'no-separation'; hint: string };

export function quantile(values: number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  return s[lo] + ((s[lo + 1] ?? s[lo]) - s[lo]) * (i - lo);
}

/** EAR readings gathered in each step of the calibration scene. */
export function calibrate(steps: { open: number[]; down: number[]; closed: number[] }): CalibrationResult {
  if (Object.values(steps).some((s) => s.length < CALIBRATION.minSamples)) {
    return { ok: false, reason: 'few-samples', hint: 'The camera lost you for part of that. Sit so your whole face is in view, then try again.' };
  }
  const openRef = quantile(steps.open, 0.5);
  const closedRef = quantile(steps.closed, 0.1);
  if (openRef - closedRef < CALIBRATION.minSeparation) {
    return { ok: false, reason: 'no-separation', hint: 'I could not tell your open eyes from your closed ones. Put a light in front of you, tilt glasses to lose the glare, and try again.' };
  }
  const lookDown = openness(quantile(steps.down, 0.25), { openRef, closedRef });
  // If looking down reads almost like a blink, demand a deeper closure.
  const onsetLevel = lookDown > TUNING.onsetLevel
    ? TUNING.onsetLevel
    : Math.max(CALIBRATION.minOnsetLevel, lookDown - CALIBRATION.lookDownMargin);
  return { ok: true, value: { openRef, closedRef, lookDown, onsetLevel } };
}
