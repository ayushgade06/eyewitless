import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { hintFor, problemFor, redact, VALIDATION_CODES } from '../src/signals/hints.ts';
import { decodePacket, PresageSource } from '../src/signals/presage.ts';
import { RecordingSource } from '../src/signals/recording.ts';
import { SimulatedSource } from '../src/signals/simulated.ts';
import renderer from '@smartspectra/node-sdk/renderer';

const { Metrics } = createRequire(import.meta.url)('@smartspectra/node-sdk/messages');
const frame = { w: 640, h: 480 };
const face = (n = 478) => Array.from({ length: n }, (_, i) => ({ x: 0.3 + (i % 20) / 100, y: 0.4 + (i % 7) / 100 }));

test('decodes a packet built with the SDK\'s own message classes, and drops repeats', () => {
  const packet = (us: number[]) => Metrics.encode(Metrics.fromObject({
    face: {
      landmarks: us.map((timestamp) => ({ timestamp, stable: true, value: face() })),
      blinking: us.map((timestamp, i) => ({ timestamp, detected: i % 2 === 1, stable: true })),
    },
  })).finish();
  const after = { sample: -Infinity, flag: -Infinity };
  const t0 = 1_798_000_000_000_000;
  const a = decodePacket(packet([t0, t0 + 33_000]), frame, after);
  assert.equal(a.samples.length, 2);
  assert.equal(a.samples[0].tMs, t0 / 1000, 'microseconds become milliseconds');
  assert.deepEqual(a.flags.map((f) => f.detected), [false, true]);
  const b = decodePacket(packet([t0, t0 + 33_000, t0 + 66_000]), frame, after);
  assert.equal(b.samples.length, 1, 'overlapping window resent');
  assert.equal(b.flags.length, 1);
});

test('packets without a face, or with too few points, give no samples', () => {
  const after = { sample: -Infinity, flag: -Infinity };
  assert.deepEqual(decodePacket(Metrics.encode(Metrics.fromObject({})).finish(), frame, after), { samples: [], flags: [] });
  const small = Metrics.encode(Metrics.fromObject({ face: { landmarks: [{ timestamp: 5, value: face(10) }] } })).finish();
  assert.equal(decodePacket(small, frame, after).samples.length, 0);
});

test('every SDK validation code has a plain hint', () => {
  for (const [name, code] of Object.entries(renderer.ValidationCode)) assert.ok(VALIDATION_CODES.includes(code), `${name} (${code})`);
  const unknown = hintFor(999);
  assert.ok(!unknown.ok && unknown.hint.length > 10);
});

test('the key never survives into a message', () => {
  const key = 'sk-test-1234567890';
  assert.equal(redact(`bad key ${key} for ${key}`, key), 'bad key [key removed] for [key removed]');
  assert.ok(!problemFor(8, `failed with ${key}`, true, key).message.includes(key));
});

test('a recording plays back the same samples, with the same spacing', async () => {
  const raw: [number, number][] = Array.from({ length: 12 }, (_, i) => [5000 + i * 17, 0.2 + i / 100]);
  const src = new RecordingSource(raw);
  const got: [number, number][] = [];
  await new Promise<void>((done) => {
    src.listen({ samples: (b) => b.forEach((s) => got.push([s.tMs, s.ear])), ended: done });
    void src.start();
  });
  assert.deepEqual(got.map((g) => g[1]), raw.map((r) => r[1]));
  got.forEach((g, i) => assert.ok(Math.abs((g[0] - got[0][0]) - (raw[i][0] - raw[0][0])) < 0.01));
});

test('the simulated eyelid cannot be closed faster than the flash limit', () => {
  const s = new SimulatedSource();
  assert.equal(s.blink(), true);
  assert.equal(s.blink(), false);
});

test('a failure that nobody heard is told to the next listener, and forgotten after a stop', async () => {
  const source = new PresageSource(async () => '');
  const problem = problemFor(7, '', true);
  source.listen({});
  (source as unknown as { fail(e: unknown): void }).fail(problem);
  const heard: unknown[] = [];
  source.listen({ error: (e) => heard.push(e) });
  assert.equal(heard.length, 0, 'never during the call, which may be inside a screen change');
  await Promise.resolve();
  assert.deepEqual(heard, [problem]);
  await source.stop();
  source.listen({ error: (e) => heard.push(e) });
  await Promise.resolve();
  assert.equal(heard.length, 1);
});
