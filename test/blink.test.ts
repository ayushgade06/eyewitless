import test from 'node:test';
import assert from 'node:assert/strict';
import { audit, opennessAt, type RawSample } from '../src/blink/audit.ts';
import { calibrate } from '../src/blink/calibrate.ts';
import { BlinkEngine } from '../src/blink/engine.ts';
import { EYE_A, EYE_B, eyeAspectRatio, openness, sampleFromLandmarks } from '../src/blink/openness.ts';
import { judgeGate } from '../src/blink/gate.ts';
import { simSample, SIM_REFS } from '../src/signals/simulated.ts';
import { calibration, run, SLOW, trace } from './synth.ts';

const none = { cameraOffsetMs: 0, displayOffsetMs: 0, measured: false };
const raw = (s: { tMs: number; ear: number }[]): RawSample[] => s.map((x) => [x.tMs, x.ear]);

test('a natural blink commits once, at every camera phase', () => {
  for (let phase = 0; phase < 33; phase += 3) {
    const { blinks } = run(trace({ durMs: 4000, blinks: [2000], phase }));
    assert.equal(blinks.length, 1, `phase ${phase}`);
    assert.ok(blinks[0].outcome === 'committed' || blinks[0].abortReason, `phase ${phase} is logged`);
  }
});

test('with 45 ms delivery most natural blinks are covered by the lid', () => {
  let committed = 0, covered = 0;
  for (let phase = 0; phase < 33; phase++) {
    const tr = trace({ durMs: 4000, blinks: [2000], phase });
    const { draws } = run(tr);
    committed += draws.length;
    covered += draws.filter((d) => tr.truth(d + 10) <= 0.8).length;
  }
  assert.ok(committed >= 28, `${committed} of 33 committed`);
  assert.ok(covered / committed >= 0.9, `${covered} of ${committed} covered`);
});

test('double blink: at most one commit, and the minimum gap holds', () => {
  assert.equal(run(trace({ durMs: 5000, blinks: [2000, 2380] })).draws.length, 1);
  const { blinks, draws } = run(trace({ durMs: 6000, blinks: [2000, 3200, 4500] }));
  assert.equal(draws.length, 2);
  assert.equal(blinks[1].abortReason, 'too-soon');
});

test('eyes closed for five seconds: one commit, then it waits', () => {
  const { draws, engine } = run(trace({ durMs: 9000, blinks: [2000], shape: { closeMs: 80, shutMs: 5000, openMs: 200 } }));
  assert.equal(draws.length, 1);
  assert.equal(engine.state, 'armed');
});

test('looking down never commits', () => {
  const slowDown = (t: number) => (t < 2000 ? 1 : t < 2400 ? 1 - 0.55 * ((t - 2000) / 400) : 0.45);
  assert.equal(run(trace({ durMs: 8000, blinks: [], base: slowDown })).draws.length, 0);
});

test('half blink stays quiet or stays honest: no commit above the onset level', () => {
  const { draws } = run(trace({ durMs: 4000, blinks: [], base: (t) => (t > 2000 && t < 2150 ? 0.7 : 1) }));
  assert.equal(draws.length, 0);
});

test('late data aborts and the story does not advance', () => {
  const { draws, blinks } = run(trace({ durMs: 4000, blinks: [2000] }), 140);
  assert.equal(draws.length, 0);
  assert.equal(blinks[0].outcome, 'aborted');
  assert.equal(blinks[0].abortReason, 'late');
});

test('the camera offset is taken into account when judging age', () => {
  const tr = trace({ durMs: 4000, blinks: [2000] });
  assert.equal(run(tr, 60).draws.length, 1);
  assert.equal(run(tr, 60, { cameraOffsetMs: 60 }).draws.length, 0);
});

test('nothing prepared: the closure is logged as unarmed', () => {
  const { draws, blinks } = run(trace({ durMs: 4000, blinks: [2000] }), 45, {}, false);
  assert.equal(draws.length, 0);
  assert.equal(blinks[0].outcome, 'unarmed');
});

test('face lost during a closure pauses, and play resumes only after a second of good signal', () => {
  const engine = new BlinkEngine({ calibration });
  const feed = (t: number, o: number, face = true) => engine.push([{ ...simSample(t, o), facePresent: face }], t + 300, true);
  for (let t = 0; t <= 1100; t += 33) feed(t, 1);
  assert.equal(engine.state, 'armed');
  feed(1133, 0.4); // too stale to commit, so the closure stays pending
  assert.equal(engine.state, 'closing');
  feed(1166, 0.1, false);
  assert.equal(engine.state, 'paused');
  assert.equal(engine.blinks.at(-1)?.abortReason, 'signal-lost');
  feed(1200, 1); feed(1900, 1);
  assert.equal(engine.state, 'paused');
  feed(2210, 1);
  assert.equal(engine.state, 'armed');
});

test('samples that stop arriving pause the engine', () => {
  const engine = new BlinkEngine({ calibration });
  for (let t = 0; t <= 1100; t += 33) engine.push([simSample(t, 1)], t, true);
  engine.tick(1200); assert.equal(engine.state, 'armed');
  engine.tick(1500); assert.equal(engine.state, 'paused');
});

test('repeated samples are ignored; a batch is judged on its newest sample', () => {
  const engine = new BlinkEngine({ calibration });
  for (let t = 0; t <= 1100; t += 33) engine.push([simSample(t, 1)], t, true);
  const onset = [simSample(1133, 0.5), simSample(1166, 0.2), simSample(1200, 0.5), simSample(1233, 0.95)];
  assert.equal(engine.push(onset, 1240, true), false, 'the eye is already open again');
  assert.equal(engine.push(onset, 1241, true), false);
  assert.equal(engine.blinks.length, 1);
});

test('at 15 fps nothing breaks and never two commits per closure', () => {
  for (let phase = 0; phase < 66; phase += 6) {
    const { draws, blinks } = run(trace({ durMs: 12000, blinks: [2000, 5000, 9000], fps: 15, phase }));
    assert.ok(draws.length <= 3 && blinks.length <= 3);
  }
});

test('shutter mode waits until the eye has been shut a while, and ignores quick blinks', () => {
  assert.equal(run(trace({ durMs: 4000, blinks: [2000] }), 45, { mode: 'shutter' }).draws.length, 0);
  for (let phase = 0; phase < 33; phase += 4) {
    const tr = trace({ durMs: 5000, blinks: [2000], shape: SLOW, phase });
    const { draws } = run(tr, 45, { mode: 'shutter' });
    assert.equal(draws.length, 1);
    assert.ok(tr.truth(draws[0] + 10) < 0.05, 'fully shut');
  }
});

test('a menu opened while the eyes are shut stops the change', () => {
  const tr = trace({ durMs: 5000, blinks: [2000], shape: SLOW });
  const e = new BlinkEngine({ calibration, mode: 'shutter' });
  // Ready when the lids start to fall, and not once they are down.
  for (const s of tr.samples) assert.equal(e.push([s], s.tMs + 45, s.tMs < 2180), false);
  assert.equal(e.blinks[0].outcome, 'unarmed');
});

test('audit classes and offsets', () => {
  const tr = trace({ durMs: 4000, blinks: [2000], fps: 60 });
  const s = raw(tr.samples);
  assert.equal(audit(s, 2100, SIM_REFS, none), 'HIDDEN');
  assert.equal(audit(s, 1500, SIM_REFS, none), 'EXPOSED');
  assert.equal(audit(s, 2032, SIM_REFS, none), 'EDGE');
  assert.equal(audit(s, 99999, SIM_REFS, none), 'UNKNOWN');
  assert.equal(audit(s, 1980, SIM_REFS, { cameraOffsetMs: 80, displayOffsetMs: 20, measured: true }), 'HIDDEN');
  const holed = s.filter(([t]) => t < 2050 || t > 2160);
  assert.equal(audit(holed, 2101, SIM_REFS, none), 'UNKNOWN', 'no sample within 50 ms on both sides');
  assert.ok(Math.abs(opennessAt([[0, 0.1], [40, 0.3]], 20, SIM_REFS, none)! - 0.5) < 1e-9);
});

test('calibration: success, poor separation, missing data, low gaze', () => {
  const n = (v: number, c = 40) => Array.from({ length: c }, (_, i) => v + (i % 3) * 0.002);
  const good = calibrate({ open: n(0.3), down: n(0.25), closed: n(0.1) });
  assert.ok(good.ok && good.value.onsetLevel === 0.6);
  const bad = calibrate({ open: n(0.2), down: n(0.18), closed: n(0.15) });
  assert.ok(!bad.ok && bad.reason === 'no-separation');
  const few = calibrate({ open: n(0.3, 5), down: n(0.25), closed: n(0.1) });
  assert.ok(!few.ok && few.reason === 'few-samples');
  const droopy = calibrate({ open: n(0.3), down: n(0.2), closed: n(0.1) });
  assert.ok(droopy.ok && droopy.value.onsetLevel < 0.47 && droopy.value.onsetLevel >= 0.4);
});

test('eye aspect ratio ignores frame shape and scale', () => {
  const px = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  const eye = (idx: readonly number[], cx: number) => {
    const pts = [[-20, 0], [-8, -6], [8, -6], [20, 0], [8, 6], [-8, 6]];
    idx.forEach((i, k) => { px[i] = { x: cx + pts[k][0], y: 200 + pts[k][1] }; });
  };
  eye(EYE_A, 200); eye(EYE_B, 300);
  px[468] = { x: 200, y: 200 }; px[473] = { x: 300, y: 200 };
  assert.ok(Math.abs(eyeAspectRatio(px, EYE_A) - 0.3) < 1e-9);
  const a = sampleFromLandmarks(px, 5, 640, 480)!;
  const b = sampleFromLandmarks(px.map((p) => ({ x: p.x / 640, y: p.y / 480 })), 5, 640, 480)!;
  assert.ok(Math.abs(a.ear - 0.3) < 1e-9 && Math.abs(b.ear - 0.3) < 1e-9);
  assert.equal(a.irisX, 0.5);
  assert.equal(sampleFromLandmarks(px.slice(0, 100), 5, 640, 480), null);
  assert.equal(openness(9, SIM_REFS), 1.2);
  assert.equal(openness(0, SIM_REFS), 0);
});

test('gate verdicts', () => {
  const many = (n: number, outcome: string, audit: 'HIDDEN' | 'EXPOSED') => Array.from({ length: n }, () => ({ outcome, audit }));
  const seen = { blinkSeen: 1, blinkOf: 6, openSeen: 5, openOf: 6 };
  const base = { natural: many(40, 'committed', 'HIDDEN'), deliberate: many(30, 'committed', 'HIDDEN'), lookDownCommits: 0, perception: seen };
  assert.equal(judgeGate(base).verdict, 'PASS');
  assert.equal(judgeGate({ ...base, natural: many(40, 'committed', 'EXPOSED') }).verdict, 'SHUTTER');
  assert.equal(judgeGate({ ...base, natural: many(40, 'aborted', 'EXPOSED'), deliberate: many(30, 'aborted', 'HIDDEN') }).verdict, 'FAIL');
  assert.equal(judgeGate({ ...base, natural: many(5, 'committed', 'HIDDEN') }).verdict, 'INCOMPLETE');
  assert.equal(judgeGate({ ...base, perception: { ...seen, blinkSeen: 5 } }).verdict, 'SHUTTER', 'noticing gap too small');
});
