/**
 * Milestone 1, the timing gate: can this computer change the picture while the eyes are shut?
 * Run with `npm run bench`. Needs a Presage key, a camera and about fifteen minutes.
 */
import { quantile } from '../blink/calibrate.ts';
import { GATE, judgeGate, type GateInput } from '../blink/gate.ts';
import { cabinetStart } from '../cases/cabinet.ts';
import { Stage } from '../scene/compositor.ts';
import type { LoggedBlink } from '../session.ts';
import { now } from '../signals/types.ts';
import type { App, LiveSource, Screen, ScreenFn, StoredTiming } from './app.ts';
import { boarding } from './carriage.ts';
import { button, download, h, wait } from './dom.ts';
import { eyeTest, loadCabinet } from './eyetest.ts';
import { timingPanel } from './panel.ts';
import { Watcher } from './watcher.ts';

interface Results {
  startedAt: string;
  light: string;
  loop: { loopMs: number; samples: number[]; biasMs: number; frameMs: number } | null;
  natural: LoggedBlink[];
  deliberate: LoggedBlink[];
  lookDown: LoggedBlink[];
  perception: GateInput['perception'];
  rates: { task: string; fps: number; medianAgeMs: number }[];
}
let r: Results | null = null;
const fresh = (): Results => ({
  startedAt: new Date().toISOString(), light: 'not stated', loop: null, natural: [], deliberate: [], lookDown: [],
  perception: { blinkSeen: 0, blinkOf: 0, openSeen: 0, openOf: 0 }, rates: [],
});

const FLASHES = 20;
/** Under one and a half changes a second: well inside the three-flash limit. */
const FLASH_MS = 700;

/** Flashes the screen, watches the face light up, and times the round trip on the SDK's clock. */
async function measureLoop(source: LiveSource, stage: Stage): Promise<Results['loop']> {
  const offsetUs = source.frameClockOffsetUs();
  const biasMs = await source.clockBiasMs();
  if (offsetUs === null || biasMs === null) return null;
  const small = new OffscreenCanvas(32, 24);
  const g = small.getContext('2d', { willReadFrequently: true })!;
  const frames: { t: number; light: number }[] = [];
  let stop = false;
  const watching = source.watchFrames(Infinity, (f, mediaUs) => {
    g.drawImage(f, 0, 0, 32, 24);
    const px = g.getImageData(0, 0, 32, 24).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += px[i] + px[i + 1] + px[i + 2];
    frames.push({ t: (mediaUs + offsetUs) / 1000, light: sum / (32 * 24 * 3) });
    return stop;
  });
  const c = stage.canvas.getContext('2d', { alpha: false })!;
  const draws: number[] = [];
  for (let i = 0; i <= FLASHES; i++) {
    c.fillStyle = i % 2 ? '#fff' : '#000';
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    if (i > 0) draws.push(now());
    await wait(FLASH_MS);
  }
  stop = true;
  await watching;
  const mean = (l: { light: number }[]) => l.reduce((a, f) => a + f.light, 0) / l.length;
  const gaps = frames.slice(1).map((f, i) => f.t - frames[i].t);
  const frameMs = gaps.length ? quantile(gaps, 0.5) : 33;
  const delays: number[] = [];
  for (const d of draws) {
    // The two levels, taken where neither can be in doubt.
    const pre = frames.filter((f) => f.t > d + biasMs - 250 && f.t <= d + biasMs);
    const post = frames.filter((f) => f.t > d + biasMs + 350 && f.t <= d + biasMs + FLASH_MS);
    if (pre.length < 3 || post.length < 3) continue;
    const [a, b] = [mean(pre), mean(post)];
    if (Math.abs(b - a) < 1.5) continue;
    const half = (a + b) / 2;
    const hit = frames.find((f) => f.t > d + biasMs && (b > a ? f.light >= half : f.light <= half));
    if (hit) delays.push(hit.t - d - frameMs / 2 - biasMs);
  }
  return delays.length >= FLASHES / 2 ? { loopMs: quantile(delays, 0.5), samples: delays, biasMs, frameMs } : null;
}

export const bench: ScreenFn = (app: App): Screen => {
  staying = false;
  const res = (r ??= fresh());
  const source = app.source as LiveSource;
  const slot = h('div', { class: 'frame' });
  const say = h('p', { class: 'hint', role: 'status' }, 'Work down the list. Each step says what to do.');
  const table = h('dl', { class: 'figures' });
  let stage: Stage | null = null;
  let watcher: Watcher | null = null;
  void loadCabinet().then((art) => { stage = new Stage(art, 'Test picture'); stage.show(cabinetStart()); slot.append(stage.canvas); });

  const pc = (n: number) => `${Math.round(n * 100)}%`;
  const show = () => {
    const v = judgeGate({ natural: res.natural, deliberate: res.deliberate, lookDownCommits: commits(res.lookDown), perception: res.perception });
    const p = res.perception;
    const rows: [string, string][] = [
      ['Verdict', v.verdict === 'INCOMPLETE' ? `Not yet. Still needed: ${v.missing.join(', ')}` : v.verdict],
      ['Screen-to-camera delay', res.loop ? `${res.loop.loopMs.toFixed(0)} ms, from ${res.loop.samples.length} flashes` : 'not measured'],
      ['Natural blinks that changed the picture', `${pc(v.naturalCommitRate)} of ${res.natural.length} (needs 60%)`],
      ['Of those, covered by the lid', `${pc(v.naturalCovered)} (needs 70%)`],
      ['Of those, eyes open', `${pc(v.naturalExposed)} (at most 15%)`],
      ['Slow blinks changed while hidden', `${pc(v.deliberateHidden)} of ${res.deliberate.length} (needs 85%)`],
      ['Changes while looking down', res.lookDown.length || res.rates.some((x) => x.task === 'down') ? String(commits(res.lookDown)) : 'not tested'],
      ['Noticed', p.openOf ? `${p.blinkSeen} of ${p.blinkOf} in blinks, ${p.openSeen} of ${p.openOf} with eyes open` : 'not tested'],
      ...res.rates.map((x): [string, string] => [`Readings, ${x.task}`, `${x.fps.toFixed(1)} a second, ${x.medianAgeMs.toFixed(0)} ms old`]),
    ];
    table.replaceChildren(...rows.flatMap(([k, d]) => [h('dt', {}, k), h('dd', {}, d)]));
  };
  const commits = (l: LoggedBlink[]) => l.filter((b) => b.outcome === 'committed').length;

  /** Runs one watching task until `done` says so, changing one thing in the cabinet per blink. */
  const task = async (name: string, mode: 'natural' | 'shutter', done: (n: number, ms: number) => boolean, line: (n: number, ms: number) => string): Promise<LoggedBlink[]> => {
    if (!stage || watcher) return [];
    const s = app.session!;
    s.mode = mode;
    s.blinks = []; s.samples = []; s.flags = [];
    let state = cabinetStart();
    let k = 0;
    const next = () => { const id = `thing${(k * 5) % 12}`; state = { ...state, [id]: state[id] === 'before' ? 'after' : 'before' }; k++; stage!.prepare(state); };
    let failed = '';
    watcher = app.watcher = new Watcher(source, s, {
      ready: () => stage!.armed, commit: () => stage!.commit(), committed: () => setTimeout(next, 30),
      error: (e) => { failed = `${e.title}. ${e.message}`; },
    }, { minCommitGapMs: 400 });
    watcher.attach();
    next();
    const from = now();
    const rates: number[] = [], ages: number[] = [];
    while (!failed && !gone && !done(watcher.engine.blinks.length, now() - from)) {
      say.textContent = line(watcher.engine.blinks.length, now() - from);
      const a = watcher.stats.arrivals;
      if (a.length > 60) { rates.push(((a.length - 1) * 1000) / (a.at(-1)! - a[0])); ages.push(quantile(watcher.stats.ages, 0.5)); }
      await wait(200);
    }
    await wait(700); // let the last blink reopen before it is judged
    watcher.detach();
    watcher = app.watcher = null;
    stage.show(cabinetStart());
    if (rates.length) { res.rates = res.rates.filter((x) => x.task !== name); res.rates.push({ task: name, fps: quantile(rates, 0.5), medianAgeMs: quantile(ages, 0.5) }); }
    say.textContent = failed || 'Done. Go on to the next step.';
    return s.blinks;
  };
  let gone = false;

  const light = h('select', { id: 'light', onchange: () => { res.light = light.value; } },
    ['not stated', 'daylight', 'lamp light', 'dim'].map((o) => h('option', { value: o, selected: o === res.light }, o)));
  const step = (label: string, f: () => Promise<unknown>) => button(label, async () => {
    if (watcher) return;
    try { await f(); } catch (e) { say.textContent = `That step failed: ${e instanceof Error ? e.message : String(e)}`; }
    if (!gone) show();
  });

  show();
  return {
    el: h('section', { class: 'bench' }, slot, h('div', { class: 'note paper' },
      h('h1', {}, 'Timing gate'), say,
      h('label', { for: 'light' }, 'Light in the room '), light,
      h('ol', { class: 'steps' },
        h('li', {}, step('Time the screen and camera', async () => {
          say.textContent = 'The picture will switch between black and white for 14 seconds. Look away if flashing light troubles you.';
          await wait(3000);
          if (!stage || gone) return;
          res.loop = await measureLoop(source, stage);
          stage.show(cabinetStart());
          if (!res.loop) { say.textContent = 'The camera could not see the screen light up. Dim the room, sit closer, and try again.'; return; }
          localStorage.setItem('timing', JSON.stringify({ loopMs: res.loop.loopMs, at: new Date().toISOString() } satisfies StoredTiming));
          app.session!.timing = await app.timing(source);
          say.textContent = 'Saved for this computer.';
        })),
        h('li', {}, step(`Blink normally, ${GATE.natural} times`, async () => { res.natural = await task('natural', 'natural', (n) => n >= GATE.natural, (n) => `Look around the cabinet and blink as you normally do. ${n} of ${GATE.natural}.`); })),
        h('li', {}, step(`Blink slowly, ${GATE.deliberate} times`, async () => { res.deliberate = await task('slow', 'shutter', (n) => n >= GATE.deliberate, (n) => `Shut your eyes, count one, open them. ${n} of ${GATE.deliberate}.`); })),
        h('li', {}, step('Look down for 30 seconds', async () => { res.lookDown = await task('down', 'natural', (_n, ms) => ms > 30_000, (_n, ms) => `Look at the keyboard, then read something on the desk. Try not to blink. ${Math.max(0, 30 - Math.floor(ms / 1000))} seconds left.`); })),
        h('li', {}, step('Check what you notice', async () => {
          app.session!.mode = 'natural';
          staying = true;
          const art = await loadCabinet();
          app.go(eyeTest(art, (a) => {
            const e = a.session!.eyeTest!.summary;
            const p = res.perception;
            p.blinkSeen += e.blink.seen; p.blinkOf += e.blink.of; p.openSeen += e.open.seen; p.openOf += e.open.of;
            return bench(a);
          }));
        }))),
      table,
      h('div', { class: 'row' },
        button('Save the results', () => download(`eyewitless-bench-${Date.now()}.json`, new Blob([JSON.stringify({ ...res, calibration: app.session!.calibration, sdk: app.live!.sdkVersion, screenHz: null }, null, 1)], { type: 'application/json' })), 'primary'),
        // Straight into the story, with this calibration and the delay just measured.
        button('Play the story', () => {
          if (watcher) return;
          const { calibration, timing } = app.session!;
          app.newSession('live', calibration, timing);
          staying = true; app.bench = false; app.after = null;
          app.go(boarding);
        }),
        button('Timing panel', () => timingPanel(app)),
        button('Start over', () => { r = null; staying = true; app.go(bench); }),
        button('Leave', () => app.home(), 'quiet')))),
    leave: () => { gone = true; if (!staying) void app.stopSource(); },
    noMenu: true,
  };
};
let staying = false;
