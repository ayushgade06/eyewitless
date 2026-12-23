/**
 * TEST ONLY. Runs the live screens with a made-up eye instead of a camera and SDK, so that the
 * live path is exercised without a key. build.mjs never bundles this file.
 */
import { lidCurve, simSample } from '../../src/signals/simulated.ts';
import { now, type EyeSample, type SourceEvents } from '../../src/signals/types.ts';
import { NATURAL, SLOW } from '../synth.ts';
import { App, type LiveSource } from '../../src/ui/app.ts';
import { bench } from '../../src/ui/bench.ts';
import { consent } from '../../src/ui/consent.ts';
import { title } from '../../src/ui/title.ts';

const eye = {
  gaze: 1, face: true, auto: 0, blinkAt: -Infinity, shape: NATURAL, running: 0, drain: 0,
  blink(slow = false) { eye.shape = slow ? SLOW : NATURAL; eye.blinkAt = now(); },
  fail: null as null | (() => void),
};
Object.assign(window, { eye });

class StandIn implements LiveSource {
  readonly kind = 'live';
  stream: MediaStream | null = null;
  onLandmarks = null;
  private events: Partial<SourceEvents> = {};
  private timer: ReturnType<typeof setInterval> | undefined;
  listen(e: Partial<SourceEvents>): void { this.events = e; }
  async start(): Promise<void> {
    eye.running++;
    this.stream = document.createElement('canvas').captureStream(1);
    eye.fail = () => this.events.error?.({ code: 7, title: 'The camera stopped', message: 'It was unplugged.', retryable: true });
    let next = now();
    const queue: EyeSample[] = [];
    this.timer = setInterval(() => {
      const t = now();
      if (eye.auto && t - eye.blinkAt > eye.auto) eye.blink();
      for (; next < t; next += 1000 / 30) queue.push({ ...simSample(next, eye.gaze * lidCurve(next - eye.blinkAt, eye.shape)), facePresent: eye.face, irisX: 0.5 });
      // Samples arrive 45 ms after they were taken, as from a real camera.
      const ready = queue.filter((s) => s.tMs <= t - 45);
      queue.splice(0, ready.length);
      if (ready.length) this.events.samples?.(ready);
    }, 5);
  }
  async stop(): Promise<void> {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = undefined;
    await new Promise((r) => setTimeout(r, eye.drain)); // the real SDK can take seconds to finish
    eye.running--;
  }
  async clockBiasMs() { return null; }
  frameClockOffsetUs() { return null; }
  async watchFrames() { return []; }
}

let key = '';
const app = new App(document.getElementById('app')!, {
  sdkVersion: 'stand-in',
  bridge: {
    keyStatus: async () => ({ present: !!key, persisted: false }),
    keySave: async (k) => { key = k; return { ok: true, persisted: false }; },
    keyUse: async () => key, keyClear: async () => { key = ''; return { ok: true }; },
    onClosing: () => {}, closed: async () => {},
  },
  source: () => new StandIn(),
});
Object.assign(window, { app });
const testing = location.hash === '#bench';
if (testing) { app.bench = true; app.after = bench; }
void app.boot(title, testing ? consent : title);
