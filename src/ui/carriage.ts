import { KASE } from '../cases/ghats-mail/index.ts';
import { Story, type Planned, type Region } from '../scene/case.ts';
import { Stage } from '../scene/compositor.ts';
import { SimulatedSource } from '../signals/simulated.ts';
import { sourceLabel, type App, type Screen } from './app.ts';
import { trouble } from './consent.ts';
import { button, calm, h, wait } from './dom.ts';
import { lightsUp } from './interview.ts';
import { drawLids } from './lids.ts';
import { seat } from './seat.ts';
import { Watcher } from './watcher.ts';

const SMOKE_MS = 15_000;
const PROMPT_MS = 25_000;
const LIMIT_MS = 180_000;
const ENOUGH_BEATS = 10;

/** A mirrored webcam: when the iris moves towards the image's left, the player looks right. */
export const gazeRegion = (irisX: number | null): Region | null =>
  irisX === null ? null : irisX < 0.44 ? 'R' : irisX > 0.56 ? 'L' : 'C';

export function boarding(app: App): Screen {
  const { sourceKind, mode } = app.session!;
  const touch = matchMedia('(pointer: coarse)').matches;
  const how = sourceKind === 'simulated'
    ? [h('p', {}, touch ? 'Tap the screen to blink.' : ['Press ', h('kbd', {}, 'Space'), ' to blink. A drawn eyelid will close for a moment.']), h('p', {}, 'Things happen when you blink, and only then. Keep watching, and keep blinking.')]
    : sourceKind === 'recording'
      ? [h('p', {}, 'These blinks were recorded earlier. You will see the carriage as that witness did, with your own eyes open.')]
      : mode === 'shutter'
        ? [h('p', {}, 'You are a photographer. Shut your eyes slowly, count one, and open them. Each time, you take a picture, and each picture costs you a moment.')]
        : [h('p', {}, 'Just watch, and blink when you like. There is nothing to press.')];
  return {
    el: h('section', { class: 'desk' }, h('div', { class: 'note paper boarding' },
      h('h1', {}, 'The 9:40 Ghats Mail'),
      h('p', {}, 'The dining car, on the night climb from Mumbai to Pune. Monsoon, 1958. You are the only passenger who is not a suspect.'),
      ...how,
      h('p', { class: 'small' }, 'You will hear rails, rain and a clock. None of them is a clue.'),
      h('div', { class: 'row' }, button('Take your seat', () => app.go(carriage), 'primary', { 'data-focus': true }), button('Leave the train', () => app.home(), 'quiet')))),
  };
}

export function carriage(app: App): Screen {
  const session = app.session!;
  const source = app.source!;
  session.samples.length = session.blinks.length = session.flags.length = session.blackout.length = session.pauses.length = 0;
  const story = new Story(KASE, session.seed);
  const stage = new Stage(app.art, 'The dining car of the Ghats Mail. A violinist, a jeweller, a steward, a physician and a botanist.');
  stage.show(story.state);

  const lids = h('canvas', { width: 1280, height: 720, class: 'overlay', 'aria-hidden': true });
  const hint = h('p', { class: 'blind-hint paper' });
  const blind = h('div', { class: 'blind', role: 'status' }, hint);
  const smoke = h('div', { class: 'smoke', 'aria-hidden': true }, h('i'), h('i'), h('i'));
  const whisper = h('p', { class: 'whisper', role: 'status' });
  const dark = h('div', { class: 'dark', 'aria-hidden': true });
  const frame = h('div', { class: 'frame' }, stage.canvas, smoke, lids, blind, whisper, dark);

  let planned: Planned | null = null;
  let over = false;
  let held = false;
  let frozen = false;
  let idle = 0;
  let played = 0;
  let offered = false;

  const arm = () => {
    planned = over ? null : story.plan(gazeRegion(watcher.gaze));
    if (planned) stage.prepare(story.preview(planned));
  };

  const watcher = app.watcher = new Watcher(source, session, {
    ready: () => stage.armed && !held && !frozen && !over,
    commit: () => stage.commit(),
    committed: (b) => {
      const p = planned!;
      watcher.labels.set(b, { beat: p.beat.n, quiet: p.quiet?.id ?? null });
      story.commit(p);
      idle = 0;
      smoke.classList.remove('on');
      whisper.textContent = '';
      // Compose the next picture once this one is on the screen.
      if (story.finished) void finish(1500); else setTimeout(arm, 40);
    },
    frozen: (message) => {
      frozen = message !== null;
      hint.textContent = source.kind === 'live' ? message ?? '' : 'Paused while you were away.';
      blind.classList.toggle('down', frozen);
    },
    error: (e) => { over = true; app.go(trouble(e, seat)); },
    ended: () => { if (!over) void finish(1200); },
  });

  /** Ends the night. Whatever has not happened yet happens in the dark, and is logged as such. */
  const finish = async (delay: number) => {
    if (over) return;
    over = true;
    await wait(delay);
    if (left) return;
    dark.classList.add('on');
    await wait(calm() ? 50 : 700);
    if (left) return;
    for (let p = story.plan(); p; p = story.plan()) { session.blackout.push(p.beat.n); story.commit({ ...p, quiet: null }); }
    app.go(lightsUp);
  };

  const offer = () => {
    offered = held = true;
    const shut = (): void => dialog.close();
    const dialog: HTMLDialogElement = h('dialog', { class: 'menu paper' },
      h('h2', {}, 'You hardly blink'),
      h('p', {}, 'That makes you a good witness and a slow story. You can blink on purpose instead: shut your eyes slowly, count one, and open them.'),
      button('Use slow blinks', () => { session.mode = watcher.engine.mode = 'shutter'; shut(); }, 'primary'),
      button('Carry on as before', shut));
    dialog.addEventListener('close', () => { dialog.remove(); held = false; idle = 0; });
    document.body.append(dialog);
    dialog.showModal();
  };

  let before = performance.now();
  const clock = setInterval(() => {
    const t = performance.now();
    const dt = t - before;
    before = t;
    if (held || frozen || over || watcher.engine.state === 'paused') return;
    idle += dt;
    played += dt;
    smoke.classList.toggle('on', idle > SMOKE_MS);
    if (idle > PROMPT_MS && source.kind !== 'recording') whisper.textContent = source.kind === 'simulated' ? 'Press Space, or tap, to blink.' : 'Blink whenever you like.';
    if (played > LIMIT_MS && source.kind === 'live') {
      // If nothing gets through at all, the night still has to end.
      if (story.done >= ENOUGH_BEATS || played > 2 * LIMIT_MS) void finish(0);
      else if (!offered) offer();
    }
  }, 200);

  const g = lids.getContext('2d')!;
  let raf = 0;
  const paint = () => {
    raf = requestAnimationFrame(paint);
    g.clearRect(0, 0, 1280, 720);
    drawLids(g, 1280, 720, (source as SimulatedSource).opennessAt(performance.timeOrigin + performance.now()));
  };
  const blink = () => { if (!held && !over) (source as SimulatedSource).blink(); };
  const onKey = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat && !document.querySelector('dialog[open]')) { e.preventDefault(); blink(); } };
  if (source.kind === 'simulated') {
    paint();
    addEventListener('keydown', onKey);
    frame.addEventListener('pointerdown', blink);
  }

  let left = false;
  watcher.attach();
  arm();
  app.sound.startNight();
  if (source.kind === 'recording') void source.start();

  return {
    el: h('section', { class: 'theatre' }, frame, h('p', { class: 'turn' }, 'Turn your phone sideways for a bigger picture.'), sourceLabel(source.kind)),
    hold: (v) => { held = v; },
    restart: source.kind === 'live' ? seat : source.kind === 'simulated' ? boarding : undefined,
    leave: () => {
      left = over = true;
      clearInterval(clock);
      cancelAnimationFrame(raf);
      removeEventListener('keydown', onKey);
      watcher.detach();
      app.watcher = null;
      app.sound.stopNight();
      // The story is over, so the camera goes off at once.
      if (source.kind !== 'simulated') void app.stopSource();
    },
  };
}
