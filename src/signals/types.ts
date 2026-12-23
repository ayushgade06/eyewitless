/** One landmark reading. `tMs` is capture time in epoch milliseconds, as reported by the source. */
export interface EyeSample {
  tMs: number;
  ear: number;
  earLeft: number;
  earRight: number;
  /** 0–1 across the eye in the raw (unmirrored) camera image, or null when unknown. */
  irisX: number | null;
  facePresent: boolean;
}

export type SourceKind = 'live' | 'recording' | 'simulated';

/** `blocking` problems freeze play. The rest are advice for the seat check. */
export type Quality = { ok: true } | { ok: false; blocking: boolean; reason: string; hint: string };

export interface SourceError {
  code: number;
  title: string;
  message: string;
  retryable: boolean;
}

export interface SourceEvents {
  /** Samples that arrived together, oldest first. */
  samples(batch: EyeSample[]): void;
  blinkFlag(tMs: number, detected: boolean): void;
  quality(q: Quality): void;
  error(e: SourceError): void;
  ended(): void;
}

export interface SignalSource {
  readonly kind: SourceKind;
  /** Replaces the listeners, so a screen can never hear another screen's events. */
  listen(events: Partial<SourceEvents>): void;
  start(): Promise<void>;
  stop(): Promise<void>;
}

/** Epoch milliseconds with sub-millisecond resolution. Every time in the app uses this base. */
export const now = (): number => performance.timeOrigin + performance.now();
