import { AUDIT } from './tuning.ts';
import { openness, type Refs } from './openness.ts';

export type AuditClass = 'HIDDEN' | 'EDGE' | 'EXPOSED' | 'UNKNOWN';
export interface Timing { cameraOffsetMs: number; displayOffsetMs: number; measured: boolean }
export type RawSample = readonly [tMs: number, ear: number];

/** Eye openness at the moment the new picture reached the screen, or null if nobody can say. */
export function opennessAt(samples: readonly RawSample[], drawMs: number, refs: Refs, timing: Timing): number | null {
  // Photons leave the screen displayOffset after the draw. A sample stamped t was captured
  // at t - cameraOffset, so in the samples' own clock the change happened here:
  const t = drawMs + timing.displayOffsetMs + timing.cameraOffsetMs;
  let lo = 0;
  let hi = samples.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (samples[m][0] < t) lo = m + 1; else hi = m; }
  const after = samples[lo];
  if (after?.[0] === t) return openness(after[1], refs);
  const before = samples[lo - 1];
  if (!before || !after || t - before[0] > AUDIT.maxGapMs || after[0] - t > AUDIT.maxGapMs) return null;
  const k = (t - before[0]) / (after[0] - before[0]);
  return openness(before[1] + (after[1] - before[1]) * k, refs);
}

/** Checks afterwards whether the eyes really were shut. The verdict is shown to the player as it is. */
export function audit(samples: readonly RawSample[], drawMs: number, refs: Refs, timing: Timing): AuditClass {
  const o = opennessAt(samples, drawMs, refs, timing);
  if (o === null) return 'UNKNOWN';
  if (o <= AUDIT.hiddenMax) return 'HIDDEN';
  return o <= AUDIT.edgeMax ? 'EDGE' : 'EXPOSED';
}
