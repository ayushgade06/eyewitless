import type { EyeSample } from '../signals/types.ts';
import type { Calibration } from './calibrate.ts';
import { openness } from './openness.ts';
import { TUNING, type Tuning } from './tuning.ts';

/**
 * Decides, from eye samples alone, the instant at which the scene may change.
 * Pure logic: time is always passed in, never read, so recordings replay exactly.
 */
export type EngineState = 'armed' | 'closing' | 'reopening' | 'paused';
export type AbortReason = 'late' | 'rising' | 'too-soon' | 'signal-lost';
export type Mode = 'natural' | 'shutter';

export interface BlinkRecord {
  onsetMs: number;
  /** When the new picture was drawn. Null unless committed. */
  drawMs: number | null;
  reopenMs: number | null;
  outcome: 'committed' | 'aborted' | 'unarmed';
  abortReason: AbortReason | null;
  /** Age of the data that triggered the change. */
  dataAgeMs: number | null;
}

export interface EngineOptions {
  calibration: Pick<Calibration, 'openRef' | 'closedRef' | 'onsetLevel'>;
  mode?: Mode;
  tuning?: Partial<Tuning>;
  /** How far the source's timestamps run ahead of true capture time. */
  cameraOffsetMs?: number;
}

const FLAT = 0.02;

export class BlinkEngine {
  readonly blinks: BlinkRecord[] = [];
  state: EngineState = 'paused';
  mode: Mode;
  /** Latest normalised openness, for display only. */
  o = 1;

  private readonly t: Tuning;
  private readonly opts: EngineOptions;
  private window: { tMs: number; o: number }[] = [];
  private lastSampleMs = -Infinity;
  private goodSinceMs: number | null = null;
  private openSinceMs: number | null = null;
  private shutSinceMs: number | null = null;
  private lastCommitMs = -Infinity;
  /** The closure in progress, once it has been logged. */
  private current: BlinkRecord | null = null;
  private onsetMs = 0;
  private sawStale = false;

  constructor(opts: EngineOptions) {
    this.opts = opts;
    this.mode = opts.mode ?? 'natural';
    this.t = { ...TUNING, onsetLevel: opts.calibration.onsetLevel, ...opts.tuning };
  }

  /**
   * Feed samples that arrived together, oldest first. Returns true when the caller must
   * draw the prepared change now and then call `drawn()`.
   * `ready` says whether a change is prepared.
   */
  push(batch: EyeSample[], nowMs: number, ready: boolean): boolean {
    let commit = false;
    batch.forEach((s, i) => {
      if (s.tMs <= this.lastSampleMs) return;
      // Only the newest sample describes the eye as it is now, so only it may commit.
      if (this.step(s, nowMs, ready, i === batch.length - 1)) commit = true;
    });
    return commit;
  }

  /** Call regularly: notices when samples stop arriving. */
  tick(nowMs: number): void {
    if (this.state !== 'paused' && nowMs - this.lastSampleMs > this.t.staleSampleMs) this.pause();
  }

  /** Report when the committed picture was actually drawn. */
  drawn(drawMs: number): BlinkRecord | null {
    if (this.current?.outcome === 'committed') this.current.drawMs = drawMs;
    return this.current;
  }

  pause(): void {
    if (this.state === 'closing') this.finish('aborted', 'signal-lost');
    this.state = 'paused';
    this.goodSinceMs = null;
    this.current = null;
    this.window = [];
  }

  private step(s: EyeSample, nowMs: number, ready: boolean, newest: boolean): boolean {
    this.lastSampleMs = s.tMs;
    if (!s.facePresent || !Number.isFinite(s.ear)) { this.pause(); return false; }

    const o = openness(s.ear, this.opts.calibration);
    const prev = this.window.at(-1);
    this.o = o;
    this.window = this.window.filter((w) => s.tMs - w.tMs <= this.t.onsetWindowMs);
    const peak = this.window.reduce((a, w) => (w.o >= a.o ? w : a), { tMs: s.tMs, o });
    this.window.push({ tMs: s.tMs, o });
    this.shutSinceMs = o < this.t.shutLevel ? (this.shutSinceMs ?? s.tMs) : null;

    if (this.state === 'paused') {
      this.goodSinceMs ??= s.tMs;
      if (s.tMs - this.goodSinceMs >= this.t.resumeAfterMs && o > this.t.reopenLevel) this.state = 'armed';
      return false;
    }

    if (this.state === 'reopening') {
      if (o > this.t.reopenLevel) {
        this.openSinceMs ??= s.tMs;
        if (this.current && this.current.reopenMs === null) this.current.reopenMs = s.tMs;
        if (s.tMs - this.openSinceMs >= this.t.rearmOpenMs) { this.state = 'armed'; this.current = null; }
      } else this.openSinceMs = null;
      return false;
    }

    if (this.state === 'armed') {
      if (!(o < this.t.onsetLevel && peak.o - o >= this.t.onsetDrop)) return false;
      this.state = 'closing';
      this.onsetMs = peak.tMs;
      this.sawStale = false;
      if (!ready) { this.finish('unarmed', null); return false; }
      if (nowMs - this.lastCommitMs < this.t.minCommitGapMs) { this.finish('aborted', 'too-soon'); return false; }
    }

    // Closing: commit while the eye is still on its way down or already shut.
    // The menu may have opened, or the night ended, since the lids began to move.
    if (!ready) { this.finish('unarmed', null); return false; }
    const falling = prev === undefined || o <= prev.o - FLAT;
    if (!falling && o >= this.t.shutLevel) {
      this.finish('aborted', this.sawStale ? 'late' : 'rising');
      return false;
    }
    if (!newest) return false;
    if (this.mode === 'shutter' && (this.shutSinceMs === null || s.tMs - this.shutSinceMs < this.t.shutterHoldMs)) return false;

    const age = nowMs - (s.tMs - (this.opts.cameraOffsetMs ?? 0));
    if (age > this.t.maxDataAgeMs) { this.sawStale = true; return false; }
    this.lastCommitMs = nowMs;
    this.finish('committed', null, age);
    return true;
  }

  private finish(outcome: BlinkRecord['outcome'], abortReason: AbortReason | null, dataAgeMs: number | null = null): void {
    this.current = { onsetMs: this.onsetMs, drawMs: null, reopenMs: null, outcome, abortReason, dataAgeMs };
    this.blinks.push(this.current);
    this.state = 'reopening';
    this.openSinceMs = null;
  }
}
