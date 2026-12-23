/** Synthetic eye traces from published blink timings. These are test inputs, not recordings of anyone. */
import { lidCurve, simSample, SIM_REFS, type LidShape } from '../src/signals/simulated.ts';
import type { EyeSample } from '../src/signals/types.ts';
import { BlinkEngine, type EngineOptions } from '../src/blink/engine.ts';

export const NATURAL: LidShape = { closeMs: 76, shutMs: 58, openMs: 200 };
export const SLOW: LidShape = { closeMs: 120, shutMs: 450, openMs: 250 };
export const calibration = SIM_REFS;

export interface Trace { samples: EyeSample[]; truth: (t: number) => number }

export function trace(o: { durMs: number; blinks: number[]; shape?: LidShape; fps?: number; phase?: number; base?: (t: number) => number; gone?: [number, number] }): Trace {
  const truth = (t: number) => (o.base?.(t) ?? 1) * Math.min(1, ...o.blinks.map((b) => lidCurve(t - b, o.shape ?? NATURAL)));
  const step = 1000 / (o.fps ?? 30);
  const samples: EyeSample[] = [];
  for (let t = o.phase ?? 0; t < o.durMs; t += step) {
    const s = simSample(t, truth(t));
    if (o.gone && t >= o.gone[0] && t < o.gone[1]) s.facePresent = false;
    samples.push(s);
  }
  return { samples, truth };
}

/** Runs a trace through the engine as if each sample arrived `latency` ms after capture. */
export function run(tr: Trace, latency = 45, opts: Partial<EngineOptions> = {}, ready = true) {
  const engine = new BlinkEngine({ calibration, ...opts });
  const draws: number[] = [];
  for (const s of tr.samples) {
    const at = s.tMs + latency;
    engine.tick(at);
    if (engine.push([s], at, ready)) { draws.push(at + 2); engine.drawn(at + 2); }
  }
  return { engine, draws, blinks: engine.blinks };
}
