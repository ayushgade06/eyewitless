import { KASE } from '../cases/ghats-mail/index.ts';
import { applyChanges, shuffle, startState } from '../scene/case.ts';
import { Stage } from '../scene/compositor.ts';
import { INK } from '../scene/pen.ts';
import { parseSession } from '../session.ts';
import { RecordingSource } from '../signals/recording.ts';
import { lidCurve } from '../signals/simulated.ts';
import { quantile } from '../blink/calibrate.ts';
import { REPO, type App, type Screen } from './app.ts';
import { button, calm, count, h } from './dom.ts';
import { drawLids } from './lids.ts';
import { consent, playWithoutCamera } from './consent.ts';
import { boarding } from './carriage.ts';
import { eyelids } from './eyelids.ts';

export function title(app: App): Screen {
  const stage = new Stage(app.art, 'The dining car of a night train. Five people sit and stand very still.');
  let state = startState(KASE);
  stage.show(state);
  const lids = h('canvas', { width: 960, height: 540, class: 'overlay', 'aria-hidden': true });
  const g = lids.getContext('2d')!;
  const dark = () => {
    g.clearRect(0, 0, 960, 540);
    g.fillStyle = INK.ink;
    g.globalAlpha = 0.66;
    g.beginPath();
    g.rect(0, 0, 960, 540);
    g.moveTo(276, 88); g.lineTo(96, 540); g.lineTo(478, 540); g.lineTo(290, 88);
    g.moveTo(678, 88); g.lineTo(490, 540); g.lineTo(872, 540); g.lineTo(692, 88);
    g.fill('evenodd');
    g.globalAlpha = 1;
  };
  dark();

  // The title does to the visitor what the game does: something changes behind each blink.
  const told = h('p', { class: 'told', role: 'status' });
  const queue = shuffle(KASE.quiet, Math.random);
  let frame = 0;
  let changed = 0;
  let from = performance.now() + 2600;
  let swapped = false;
  const tick = (t: number) => {
    frame = requestAnimationFrame(tick);
    const since = t - from;
    if (since < 0) return;
    const o = lidCurve(since);
    if (o === 0 && !swapped) {
      swapped = true;
      const q = queue.pop();
      if (q) { state = applyChanges(state, q.changes); stage.show(state); changed++; }
    }
    dark();
    drawLids(g, 960, 540, o);
    if (since > 420) {
      if (changed >= 2) told.textContent = `${count(changed, 'thing')} in this carriage changed while you were reading.`;
      if (queue.length === 0) cancelAnimationFrame(frame);
      from = t + 5200; swapped = false;
    }
  };
  if (!calm()) frame = requestAnimationFrame(tick);

  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, 'aria-label': 'Saved session file' });
  const problem = h('p', { class: 'problem', role: 'alert' });
  file.addEventListener('change', async () => {
    problem.textContent = '';
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    try { openSaved(app, await f.text()); } catch (e) { problem.textContent = e instanceof Error ? e.message : 'That file could not be read.'; }
  });

  const actions = app.live
    ? [button('Board the train', () => app.go(consent), 'primary', { 'data-focus': true }), button('Play without a camera', () => playWithoutCamera(app))]
    : [button('Board the train', () => playWithoutCamera(app), 'primary', { 'data-focus': true })];

  return {
    noMenu: true,
    el: h('section', { class: 'title' },
      h('div', { class: 'title-scene' }, stage.canvas, lids),
      h('div', { class: 'title-foot' },
        h('div', { class: 'title-words' },
          h('h1', {}, 'Eyewitless'),
          h('p', { class: 'hook' }, 'Someone in this carriage is about to be murdered. You’ll miss it, because it only happens when you blink.'),
          told),
        h('div', { class: 'title-actions' }, ...actions,
          button('Open a saved session', () => file.click(), 'quiet'), file, problem,
          !app.live && h('p', { class: 'small' }, 'Here you close a drawn eyelid with a key or a tap. The desktop game watches your real ones through a webcam.',
            REPO && h('a', { href: REPO, target: '_blank', rel: 'noopener' }, ' Get the desktop game'))))),
    leave: () => cancelAnimationFrame(frame),
  };
}

/** A saved session can be replayed, or used as a stand-in witness. */
function openSaved(app: App, text: string): void {
  const saved = parseSession(text);
  if (saved.caseId !== KASE.id) throw new Error('That session belongs to a different case.');
  const watch = () => {
    const s = app.newSession('recording', saved.calibration, saved.timing, saved.seed);
    s.mode = saved.mode === 'shutter' ? 'shutter' : 'natural';
    // Negative when the SDK's clock ran ahead of the computer's.
    const ages = saved.blinks.flatMap((b) => (b.dataAgeMs === null ? [] : [b.dataAgeMs]));
    dialog.close();
    void app.stopSource();
    app.source = new RecordingSource(saved.samples, ages.length ? Math.min(200, Math.max(-1000, quantile(ages, 0.5) - saved.timing.cameraOffsetMs)) : 0);
    app.go(boarding);
  };
  const simulated = saved.sourceKind === 'simulated';
  const played = saved.blinks.some((b) => b.beat !== null) || saved.blackout.length > 0;
  const dialog: HTMLDialogElement = h('dialog', { class: 'menu paper' },
    h('h2', {}, 'Testimony on file'),
    h('p', {}, `${count(saved.blinks.length, 'closure')} from ${simulated ? 'a simulated eyelid' : 'a real witness'}.`),
    played && button('See behind these eyelids', () => { dialog.close(); app.session = saved; app.go(eyelids); }, 'primary'),
    // A drawn eyelid is nobody's testimony, so only real blinks can stand in for a witness.
    !simulated && button('Watch the carriage with these blinks', watch, played ? 'plain' : 'primary'),
    button('Close', () => dialog.close(), 'quiet'));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
