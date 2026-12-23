/**
 * Every threshold in the game.
 *
 * These are the plan's starting values. They have NOT yet been tuned against live
 * recordings from a real face: that is what the timing bench (`npm run bench`) is for.
 * When it has been run, change the numbers here and note the evidence in DECISIONS.md.
 */
export interface Tuning {
  /** Openness below this may be a closure. Calibration can lower it. */
  onsetLevel: number;
  /** A closure falls at least this much… */
  onsetDrop: number;
  /** …within this long. Separates blinks from looking down. */
  onsetWindowMs: number;
  /** Openness below this counts as shut, whatever direction it is moving. */
  shutLevel: number;
  /** Data older than this cannot trigger a change. */
  maxDataAgeMs: number;
  /** Openness above this means the closure is over. */
  reopenLevel: number;
  /** The eye must stay open this long before the next closure counts. */
  rearmOpenMs: number;
  /** Story pacing and flash safety. */
  minCommitGapMs: number;
  /** No sample for this long means the signal is gone. */
  staleSampleMs: number;
  /** Good signal needed before play resumes. */
  resumeAfterMs: number;
  /** Shutter mode: the eye must stay shut this long before the change, longer than any quick blink. */
  shutterHoldMs: number;
}

export const TUNING: Readonly<Tuning> = Object.freeze({
  onsetLevel: 0.6,
  onsetDrop: 0.25,
  onsetWindowMs: 100,
  shutLevel: 0.35,
  maxDataAgeMs: 90,
  reopenLevel: 0.7,
  rearmOpenMs: 300,
  minCommitGapMs: 2000,
  staleSampleMs: 250,
  resumeAfterMs: 1000,
  shutterHoldMs: 160,
});

export const AUDIT = Object.freeze({
  hiddenMax: 0.5,
  edgeMax: 0.8,
  /** A sample must exist this close on both sides of the change. */
  maxGapMs: 50,
});

export const CALIBRATION = Object.freeze({
  minSeparation: 0.08,
  lookDownMargin: 0.05,
  minOnsetLevel: 0.4,
  minSamples: 20,
});

/** Used until the bench measures this machine. `measured: false` is shown to the player. */
export const DEFAULT_TIMING = Object.freeze({ cameraOffsetMs: 0, displayOffsetMs: 0, measured: false });
