import test from 'node:test';
import assert from 'node:assert/strict';
import { ART } from '../src/cases/ghats-mail/art.ts';
import data from '../src/cases/ghats-mail/case.json' with { type: 'json' };
import { startState, Story, validateCase, type Case } from '../src/scene/case.ts';
import { chooseQuestions } from '../src/scene/interview.ts';

const kase = data as unknown as Case;
const copy = () => structuredClone(kase);

test('the shipped case is valid', () => { validateCase(kase, ART); });

test('the validator names what is wrong', () => {
  const broken: [(c: Case) => void, RegExp][] = [
    [(c) => c.beats.splice(3, 1), /numbered 1 to 14/],
    [(c) => { c.beats[0].changes[0].layer = 'ghost'; }, /unknown layer "ghost"/],
    [(c) => { c.beats[0].changes[0].set = 'upside-down'; }, /has no art/],
    [(c) => { c.beats[1].changes[0].set = 'up'; }, /already is/],
    [(c) => { c.beats[2].focus = [1500, 900, 100, 170]; }, /bottom 12%/],
    [(c) => { c.quiet[0].changes[0] = { layer: 'door', set: 'open' }; }, /reuses story layer|already is/],
    [(c) => { c.questions[0].answer = 9; }, /no valid answer/],
    [(c) => { c.layers.push(c.layers[0]); }, /unique/],
  ];
  for (const [spoil, message] of broken) { const c = copy(); spoil(c); assert.throws(() => validateCase(c, ART), message); }
});

test('the same seed tells the same story, and quiet changes keep their distance', () => {
  for (let seed = 0; seed < 200; seed++) {
    const tell = () => {
      const s = new Story(kase, seed);
      const used: string[] = [];
      for (let p = s.plan(); p; p = s.plan()) {
        if (p.quiet) { assert.notEqual(p.quiet.region, p.beat.region); used.push(p.quiet.id); }
        s.commit(p);
      }
      return { used, state: s.state };
    };
    const a = tell();
    assert.deepEqual(a, tell());
    assert.equal(new Set(a.used).size, a.used.length);
    assert.equal(a.state.door, 'open');
    assert.equal(a.state.clock, '14');
  }
});

test('a known gaze pushes the quiet change to the other side', () => {
  const s = new Story(kase, 3);
  assert.notEqual(s.plan('L')!.quiet!.region, 'L');
  assert.notEqual(s.plan('R')!.quiet!.region, 'R');
});

test('state after N beats follows from the case file alone', () => {
  const s = new Story(kase, 1);
  for (let i = 0; i < 8; i++) s.commit(s.plan()!);
  assert.equal(s.state.mehraCup, 'blue');
  assert.equal(s.state.mehra, 'upright');
  assert.equal(startState(kase).mehraCup, 'none');
});

test('there are always eight questions, and three concern things that never changed', () => {
  const full = chooseQuestions(kase.questions, 14);
  assert.equal(full.length, 8);
  assert.equal(full.filter((q) => q.needsBeat === null).length, 3);
  for (const n of [10, 11, 12, 13]) assert.equal(chooseQuestions(kase.questions, n).length, 8);
});
