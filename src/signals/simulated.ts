import { now, type EyeSample, type SignalSource, type SourceEvents } from './types.ts';

/** Blink kinematics from Kwon et al. (2013): a fast close, a short hold, a slower reopening. */
export interface LidShape { closeMs: number; shutMs: number; openMs: number }
export const SIM_BLINK: LidShape = { closeMs: 76, shutMs: 104, openMs: 220 };

export const SIM_REFS = Object.freeze({ openRef: 0.3, closedRef: 0.1, lookDown: 0.8, onsetLevel: 0.6 });

/** A drawn lid has no delay to beat, so the change waits until the drawing is fully shut. */
export const SIM_TUNING = Object.freeze({ onsetLevel: 0.05, minCommitGapMs: 690 });

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Openness `ms` after the lid starts to move. */
export function lidCurve(ms: number, s: LidShape = SIM_BLINK): number {
  if (ms <= 0) return 1;
  if (ms < s.closeMs) return 1 - smooth(ms / s.closeMs);
  if (ms < s.closeMs + s.shutMs) return 0;
  const k = (ms - s.closeMs - s.shutMs) / s.openMs;
  return k >= 1 ? 1 : smooth(k);
}

export const simSample = (tMs: number, o: number): EyeSample => {
  const ear = SIM_REFS.closedRef + o * (SIM_REFS.openRef - SIM_REFS.closedRef);
  return { tMs, ear, earLeft: ear, earRight: ear, irisX: null, facePresent: true };
};

/** A drawn eyelid closed by a key press. No camera, no Presage signal, and always labelled so. */
export class SimulatedSource implements SignalSource {
  readonly kind = 'simulated';
  /** At most one closure in this time, so the screen can never flash quickly. */
  static readonly minGapMs = 700;
  private events: Partial<SourceEvents> = {};
  private timer: ReturnType<typeof setInterval> | undefined;
  private blinkAt = -Infinity;

  listen(events: Partial<SourceEvents>): void { this.events = events; }

  async start(): Promise<void> {
    await this.stop();
    this.events.quality?.({ ok: true });
    let last = now();
    this.timer = setInterval(() => {
      const t = now();
      const batch: EyeSample[] = [];
      // The curve is exact, so a late timer leaves no hole in the record.
      for (let x = Math.max(last + 8, t - 250); x < t - 4; x += 8) batch.push(simSample(x, this.opennessAt(x)));
      batch.push(simSample(t, this.opennessAt(t)));
      last = t;
      this.events.samples?.(batch);
    }, 8);
  }

  async stop(): Promise<void> { clearInterval(this.timer); this.timer = undefined; }

  /** Returns false when the last closure was too recent. */
  blink(): boolean {
    const t = now();
    if (t - this.blinkAt < SimulatedSource.minGapMs) return false;
    this.blinkAt = t;
    return true;
  }

  opennessAt(t: number): number { return lidCurve(t - this.blinkAt); }
}
