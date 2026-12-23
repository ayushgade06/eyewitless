import { audit } from '../blink/audit.ts';
import { BlinkEngine, type BlinkRecord } from '../blink/engine.ts';
import type { Tuning } from '../blink/tuning.ts';
import { flagAgrees, type Session } from '../session.ts';
import { now, type EyeSample, type Quality, type SignalSource, type SourceError } from '../signals/types.ts';
import { SIM_TUNING } from '../signals/simulated.ts';

export interface Hooks {
  /** Is a changed picture prepared? */
  ready(): boolean;
  /** Draw it now. Returns when it was drawn. */
  commit(): number;
  /** Runs straight after a commit, once its record exists. */
  committed?(b: BlinkRecord): void;
  /** Play has frozen. Null means it is running again. */
  frozen?(hint: string | null): void;
  error?(e: SourceError): void;
  ended?(): void;
  openness?(o: number): void;
}

const AWAY = 'The witness has left the carriage. Lean back into view.';

/** Joins one source to one engine, and writes everything that happens into the session. */
export class Watcher {
  readonly engine: BlinkEngine;
  readonly source: SignalSource;
  readonly session: Session;
  /** What each committed blink changed. */
  readonly labels = new Map<BlinkRecord, { beat: number | null; quiet: string | null }>();
  readonly stats = { arrivals: [] as number[], ages: [] as number[], commitDelays: [] as number[] };
  gaze: number | null = null;

  private readonly hooks: Hooks;
  private timer: ReturnType<typeof setInterval> | undefined;
  private problem: Exclude<Quality, { ok: true }> | null = null;
  private wasArmed = false;
  private pausedSince = 0;
  private isFrozen = false;

  constructor(source: SignalSource, session: Session, hooks: Hooks, tuning: Partial<Tuning> = {}) {
    this.source = source;
    this.session = session;
    this.hooks = hooks;
    this.engine = new BlinkEngine({
      calibration: session.calibration,
      mode: session.mode,
      cameraOffsetMs: session.timing.cameraOffsetMs,
      tuning: { ...(source.kind === 'simulated' ? SIM_TUNING : {}), ...tuning },
    });
  }

  attach(): void {
    this.source.listen({
      samples: (b) => this.samples(b),
      blinkFlag: (t, d) => this.session.flags.push([t, d]),
      quality: (q) => {
        this.problem = !q.ok && q.blocking ? q : null;
        if (this.problem) this.engine.pause();
        this.watchFreeze();
      },
      error: (e) => this.hooks.error?.(e),
      ended: () => this.hooks.ended?.(),
    });
    this.timer = setInterval(() => { this.engine.tick(now()); this.watchFreeze(); }, 50);
  }

  /** Stops listening and fills in what could only be known afterwards. */
  detach(): void {
    clearInterval(this.timer);
    this.source.listen({});
    const { samples, calibration, timing, flags } = this.session;
    this.session.blinks.push(...this.engine.blinks.map((b) => ({
      ...b,
      beat: this.labels.get(b)?.beat ?? null,
      quiet: this.labels.get(b)?.quiet ?? null,
      audit: b.drawMs === null ? null : audit(samples, b.drawMs, calibration, timing),
      sdkFlagAgreed: flagAgrees(b, flags),
    })));
    this.engine.blinks.length = 0;
    const open = this.session.pauses.at(-1);
    if (open?.toMs === null) open.toMs = now();
  }

  private samples(batch: EyeSample[]): void {
    const at = now();
    let last = this.session.samples.at(-1)?.[0] ?? -Infinity;
    for (const s of batch) {
      if (!s.facePresent || s.tMs <= last) continue;
      last = s.tMs;
      this.session.samples.push([s.tMs, s.ear]);
      this.keep(this.stats.arrivals, at);
      this.keep(this.stats.ages, at - s.tMs + this.session.timing.cameraOffsetMs);
      if (s.irisX !== null) this.gaze = s.irisX;
    }
    if (this.problem) return;
    if (this.engine.push(batch, at, this.hooks.ready())) {
      const drawn = this.hooks.commit();
      const record = this.engine.drawn(drawn);
      this.keep(this.stats.commitDelays, drawn - at);
      if (record) this.hooks.committed?.(record);
    }
    this.hooks.openness?.(this.engine.o);
  }

  private keep(list: number[], v: number): void { list.push(v); if (list.length > 150) list.shift(); }

  /** A short dropout is not worth a freeze, and the first good second needs longer to arrive. */
  private watchFreeze(): void {
    const paused = this.engine.state === 'paused';
    if (!paused) { this.wasArmed = true; this.pausedSince = 0; } else this.pausedSince ||= now();
    const freeze = !!this.problem || (paused && now() - this.pausedSince > (this.wasArmed ? 300 : 3000));
    if (freeze === this.isFrozen) return;
    if (!freeze && paused) return;
    this.isFrozen = freeze;
    if (freeze) this.session.pauses.push({ fromMs: this.pausedSince || now(), toMs: null, reason: this.problem?.reason ?? 'no-signal' });
    else { const p = this.session.pauses.at(-1); if (p) p.toMs = now(); }
    this.hooks.frozen?.(freeze ? this.problem?.hint ?? AWAY : null);
  }
}
