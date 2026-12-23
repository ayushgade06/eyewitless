import test from 'node:test';
import assert from 'node:assert/strict';
import { noticed, registerPress, schedule, summarise, type TrialResult } from '../src/scene/eyetest.ts';
import { chooseQuestions, scoreTestimony, type Answer } from '../src/scene/interview.ts';
import { flagAgrees, parseSession, type Session } from '../src/session.ts';
import type { Question } from '../src/scene/case.ts';

const a = (id: string, confidence: Answer['confidence'], correct: boolean): Answer => ({ id, choice: 0, confidence, correct });

test('scoring: every ending', () => {
  const table: [Answer[], string, number, number][] = [
    [[a('killer', 'think', false), a('ring', 'unseen', false)], 'prudent', 0, 0],
    [[a('killer', 'swear', true), a('ring', 'swear', true), a('x', 'swear', true), a('y', 'swear', true)], 'sharp', 4, 4],
    [[a('killer', 'swear', false), a('ring', 'swear', true)], 'wrong-side', 2, 1],
    [[a('ring', 'swear', false), a('x', 'swear', true)], 'mistaken', 2, 1],
    [[a('ring', 'swear', true)], 'prudent', 1, 1],
    [[], 'prudent', 0, 0],
  ];
  for (const [answers, verdict, sworn, right] of table) assert.deepEqual(scoreTestimony(answers), { sworn, right, verdict });
});

test('questions about beats that did not happen are replaced by spares', () => {
  const q = (id: string, needsBeat: number | null, spare = false): Question => ({ id, text: id, options: ['a', 'b', 'c'], answer: 0, needsBeat, spare });
  const all = [q('killer', 10), q('ring', 12), q('hat', null), q('bell', 9, true), q('door', 14, true)];
  assert.deepEqual(chooseQuestions(all, 14, 3).map((x) => x.id), ['killer', 'ring', 'hat']);
  assert.deepEqual(chooseQuestions(all, 10, 3).map((x) => x.id), ['killer', 'hat', 'bell']);
});

test('eye test schedule: balanced, no object twice, matched sets swap', () => {
  let flipped = 0;
  for (let seed = 0; seed < 1000; seed++) {
    const s = schedule(seed);
    assert.equal(s.filter((t) => t.condition === 'blink').length, 6);
    assert.equal(s.filter((t) => t.condition === 'open').length, 6);
    assert.equal(new Set(s.map((t) => t.object)).size, 12);
    if (s.find((t) => t.object === 0)!.condition === 'blink') flipped++;
  }
  assert.ok(flipped > 420 && flipped < 580, `${flipped} of 1000`);
  assert.deepEqual(schedule(7), schedule(7));
});

test('eye test scoring: window edges, repeats, false alarms, uncovered trials', () => {
  const trial = (condition: 'blink' | 'open', shownMs: number, audit: TrialResult['audit']): TrialResult => ({ object: 0, condition, delayMs: 0, shownMs, pressMs: null, audit });
  const list = [trial('open', 1000, null)];
  assert.equal(registerPress([], 10), false);
  assert.equal(registerPress(list, 3000), true, 'exactly 2 s counts');
  assert.equal(registerPress(list, 3001), false, 'just over does not');
  assert.equal(registerPress(list, 1500), true, 'repeat is ignored');
  assert.equal(list[0].pressMs, 3000);
  assert.ok(noticed(list[0]));
  const s = summarise([...list, trial('blink', 5000, 'HIDDEN'), trial('blink', 8000, 'EXPOSED'), trial('blink', 9000, 'UNKNOWN')], 2);
  assert.deepEqual(s, { blink: { seen: 0, of: 1 }, open: { seen: 1, of: 1 }, uncovered: { exposed: 1, unknown: 1, seen: 0 }, falseAlarms: 2 });
});

test('session files are checked before use', () => {
  const good = {
    schema: 1, appVersion: '1', sdkVersion: null, sourceKind: 'live', caseId: 'c', seed: 1, mode: 'natural',
    calibration: { openRef: 0.3, closedRef: 0.1, lookDown: 0.8, onsetLevel: 0.6 },
    timing: { cameraOffsetMs: 0, displayOffsetMs: 0, measured: false },
    samples: [[1, 0.3], [2, 0.3]], flags: [], blinks: [], blackout: [], pauses: [], answers: [], eyeTest: null,
  } satisfies Session;
  assert.equal(parseSession(JSON.stringify(good)).seed, 1);
  const broken: unknown[] = [
    'nonsense', null, 5, { ...good, schema: 2 }, { ...good, samples: [] }, { ...good, samples: [[2, 0.3], [1, 0.3]] },
    { ...good, samples: [[1, 'x'], [2, 0.3]] }, { ...good, calibration: { ...good.calibration, openRef: 0 } }, { ...good, blinks: [{ onsetMs: 'x' }] }, { ...good, timing: null },
    { ...good, flags: [null] }, { ...good, blinks: [{ onsetMs: 1, drawMs: 2, reopenMs: 3, beat: 1, dataAgeMs: 4, outcome: 'committed', audit: 'hidden' }] },
  ];
  for (const b of broken) assert.throws(() => parseSession(typeof b === 'string' ? b : JSON.stringify(b)), /not an Eyewitless session/);
});

test('SDK blink flag agreement', () => {
  const b = { onsetMs: 1000, drawMs: 1050, reopenMs: 1300, outcome: 'committed', abortReason: null, dataAgeMs: 40 } as const;
  assert.equal(flagAgrees(b, []), null);
  assert.equal(flagAgrees(b, [[1100, true]]), true);
  assert.equal(flagAgrees(b, [[1100, false], [3000, true]]), false);
});
