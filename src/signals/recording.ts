import { now, type EyeSample, type SignalSource, type SourceEvents } from './types.ts';
import type { RawSample } from '../blink/audit.ts';

export const toSample = ([tMs, ear]: RawSample): EyeSample =>
  ({ tMs, ear, earLeft: ear, earRight: ear, irisX: null, facePresent: true });

/** Plays someone's saved eye-closure numbers through the same engine, at their original speed. */
export class RecordingSource implements SignalSource {
  readonly kind = 'recording';
  private events: Partial<SourceEvents> = {};
  private timer: ReturnType<typeof setInterval> | undefined;
  private readonly samples: readonly RawSample[];
  private readonly latencyMs: number;

  /** `latencyMs` is how long the samples originally took to arrive, so decisions replay as they were made. */
  constructor(samples: readonly RawSample[], latencyMs = 0) {
    this.samples = samples;
    this.latencyMs = latencyMs;
  }

  listen(events: Partial<SourceEvents>): void { this.events = events; }

  async start(): Promise<void> {
    await this.stop();
    if (this.samples.length === 0) throw new Error('This recording has no eye samples in it.');
    this.events.quality?.({ ok: true });
    const shift = now() - this.samples[0][0];
    let i = 0;
    this.timer = setInterval(() => {
      const t = now() - this.latencyMs;
      const batch: EyeSample[] = [];
      while (i < this.samples.length && this.samples[i][0] + shift <= t) {
        batch.push(toSample([this.samples[i][0] + shift, this.samples[i][1]]));
        i++;
      }
      if (batch.length) this.events.samples?.(batch);
      if (i >= this.samples.length) { void this.stop(); this.events.ended?.(); }
    }, 4);
  }

  async stop(): Promise<void> { clearInterval(this.timer); this.timer = undefined; }
}
