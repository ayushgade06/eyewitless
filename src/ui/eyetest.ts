import { audit } from '../blink/audit.ts';
import { TUNING, type Tuning } from '../blink/tuning.ts';
import { CABINET, cabinetStart } from '../cases/cabinet.ts';
import { Compositor, Stage } from '../scene/compositor.ts';
import { INK } from '../scene/pen.ts';
import { OPEN_AFTER_BLINK_MS, registerPress, RESPONSE_MS, schedule, summarise, type EyeTestSummary, type TrialResult } from '../scene/eyetest.ts';
import { now } from '../signals/types.ts';
import type { SimulatedSource } from '../signals/simulated.ts';
import type { Session } from '../session.ts';
import { sourceLabel, type App, type Screen, type ScreenFn } from './app.ts';
import { consent, playWithoutCamera, trouble } from './consent.ts';
import { button, h } from './dom.ts';
import { drawLids } from './lids.ts';
import { seat } from './seat.ts';
import { statement } from './statement.ts';
import { Watcher } from './watcher.ts';

let cabinet: Promise<Compositor> | undefined;
export const loadCabinet = (): Promise<Compositor> =>
  (cabinet ??= Compositor.load(Object.keys(CABINET), CABINET, null).catch((e) => { cabinet = undefined; throw e; }));

/**
 * The test gets a session of its own, because a new camera session has a new clock and a new
 * calibration. The finished story is put back afterwards, with the result added.
 */
export async function startEyeTest(app: App): Promise<void> {
  const art = await loadCabinet();
  const story = app.session!;
  const back: ScreenFn = (a) => {
    story.eyeTest = (a.session !== story && a.session?.eyeTest) || story.eyeTest;
    a.session = story;
    a.after = null;
    return statement(a);
  };
  app.after = intro(eyeTest(art, back), back, story.sourceKind === 'live' ? story.mode : 'natural');
  // A recording holds somebody else's blinks, and the web demo has no camera, so both use the key.
  if (story.sourceKind === 'live' && app.live) app.go(app.consented ? seat : consent);
  else await playWithoutCamera(app);
}

const intro = (test: ScreenFn, back: ScreenFn, mode: Session['mode']): ScreenFn => (app) => {
  const simulated = app.source!.kind === 'simulated';
  if (!simulated) app.session!.mode = mode;
  const touch = matchMedia('(pointer: coarse)').matches;
  return {
    el: h('section', { class: 'desk' }, h('div', { class: 'note paper' },
      h('h1', {}, 'The Eye Test'),
      h('p', {}, 'Was the story just hard to follow? Here is a fair check. Twelve things in the steward’s cabinet will change, one at a time. Half change during a blink, and half while your eyes are open.'),
      simulated && h('p', {}, touch ? 'Tap the left half to blink every few seconds.' : ['Press ', h('kbd', {}, 'Space'), ' to blink every few seconds.']),
      !simulated && mode === 'shutter' && h('p', {}, 'Blink slowly every few seconds, as you did in the carriage.'),
      h('p', {}, touch ? 'Tap the right half when you see something change.' : ['Press ', h('kbd', {}, simulated ? 'Enter' : 'Space'), ' the moment you see something change.']),
      h('div', { class: 'row' }, button('Open the cabinet', () => app.go(test), 'primary', { 'data-focus': true }), button('Back', () => { void app.stopSource(); app.go(back); }, 'quiet')))),
  };
};

export const eyeTest = (art: Compositor, back: ScreenFn, tuning?: Partial<Tuning>): ScreenFn => (app): Screen => {
  const session = app.session!;
  const source = app.source!;
  const simulated = source.kind === 'simulated';
  const trials = schedule(Math.floor(Math.random() * 1e9));
  const results: TrialResult[] = [];
  let falseAlarms = 0;
  let state = cabinetStart();
  const stage = new Stage(art, 'A cabinet with twelve things on three shelves.');
  stage.show(state);
  const lids = h('canvas', { width: 1280, height: 720, class: 'overlay', 'aria-hidden': true });
  const whisper = h('p', { class: 'whisper', role: 'status' });
  const hint = h('p', { class: 'blind-hint paper' });
  const blind = h('div', { class: 'blind', role: 'status' }, hint);
  const seen = h('div', { class: 'seen', 'aria-hidden': true }, 'Noted');
  const frame = h('div', { class: 'frame' }, stage.canvas, lids, whisper, blind, seen);

  let held = false, frozen = false, over = false;
  let lastShown = now();
  let lastNotOpen = now();
  const samplesFrom = session.samples.length;

  const change = () => ({ ...state, [`thing${trials[results.length].object}`]: 'after' });
  const record = (shownMs: number) => {
    state = change();
    results.push({ ...trials[results.length], shownMs, pressMs: null, audit: null });
    lastShown = shownMs;
    whisper.textContent = '';
  };

  const watcher = app.watcher = new Watcher(source, session, {
    ready: () => stage.armed && !held && !frozen && !over,
    commit: () => stage.commit(),
    committed: (b) => record(b.drawMs!),
    frozen: (m) => { frozen = m !== null; hint.textContent = source.kind === 'live' ? m ?? '' : 'Paused while you were away.'; blind.classList.toggle('down', frozen); },
    openness: (o) => { if (o < TUNING.reopenLevel) lastNotOpen = now(); },
    error: (e) => app.go(trouble(e, seat)),
  }, tuning);

  const timer = setInterval(() => {
    const t = now();
    if (held || frozen || over || watcher.engine.state === 'paused') return;
    const next = trials[results.length];
    if (!next) {
      if (t - lastShown > RESPONSE_MS + 300) finish();
      return;
    }
    const waited = t - lastShown - next.delayMs;
    if (waited < 0) return;
    if (next.condition === 'blink') {
      if (!stage.armed) stage.prepare(change());
      if (waited > 7000) whisper.textContent = simulated ? 'Press Space, or tap the left side, to blink.' : 'Blink whenever you like.';
    } else if (watcher.engine.state === 'armed' && t - lastNotOpen >= OPEN_AFTER_BLINK_MS) {
      stage.prepare(change());
      record(stage.commit());
    }
  }, 40);

  const finish = () => {
    over = true;
    watcher.detach();
    for (const r of results) if (r.condition === 'blink') r.audit = audit(session.samples.slice(samplesFrom), r.shownMs, session.calibration, session.timing);
    session.eyeTest = { trials: results, falseAlarms, summary: summarise(results, falseAlarms) };
    app.go(outcome(session.eyeTest.summary, simulated, back));
  };
  const press = () => {
    if (over || held || frozen) return;
    if (!registerPress(results, now())) falseAlarms++;
    seen.classList.remove('on'); void seen.offsetWidth; seen.classList.add('on');
  };

  const g = lids.getContext('2d')!;
  let raf = 0;
  const paint = () => { raf = requestAnimationFrame(paint); g.clearRect(0, 0, 1280, 720); drawLids(g, 1280, 720, (source as SimulatedSource).opennessAt(now())); };
  if (simulated) paint();
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || document.querySelector('dialog[open]')) return;
    if (e.code === 'Space') { e.preventDefault(); if (simulated) (source as SimulatedSource).blink(); else press(); }
    if (e.code === 'Enter') { e.preventDefault(); press(); }
  };
  addEventListener('keydown', onKey);
  frame.addEventListener('pointerdown', (e) => {
    const r = frame.getBoundingClientRect();
    if (simulated && e.clientX < r.left + r.width / 2) (source as SimulatedSource).blink(); else press();
  });

  watcher.attach();
  return {
    el: h('section', { class: 'theatre' }, frame, sourceLabel(source.kind)),
    hold: (v) => { held = v; },
    restart: source.kind === 'live' ? undefined : eyeTest(art, back, tuning),
    leave: () => {
      if (!over) { over = true; watcher.detach(); }
      clearInterval(timer);
      cancelAnimationFrame(raf);
      removeEventListener('keydown', onKey);
      app.watcher = null;
      if (source.kind === 'live' && !app.bench) void app.stopSource();
    },
  };
};

/** Six matches. One is lit for every change that was noticed. */
function matches(seen: number, of: number): SVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 276 130');
  svg.setAttribute('class', 'matches');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${seen} of ${of} noticed`);
  const add = (d: string, fill: string) => {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d); p.setAttribute('fill', fill); p.setAttribute('stroke', INK.ink); p.setAttribute('stroke-width', '4'); p.setAttribute('stroke-linejoin', 'round');
    svg.append(p);
  };
  for (let i = 0; i < of; i++) {
    const x = 23 + i * 46;
    add(`M${x - 5} 58h10v66h-10Z`, INK.lamp);
    if (i < seen) add(`M${x} 6q26 32 0 58q-26-26 0-58Z`, INK.vermilion);
    add(`M${x - 8} 56a8 11 0 1 0 16 0a8 11 0 1 0 -16 0Z`, i < seen ? INK.ink : INK.maroon);
  }
  return svg;
}

const outcome = (s: EyeTestSummary, simulated: boolean, back: ScreenFn): ScreenFn => (app) => {
  const side = (title: string, c: { seen: number; of: number }) => h('div', {}, h('h2', {}, title), matches(c.seen, c.of), h('p', {}, `You noticed ${c.seen} of ${c.of}.`));
  const { exposed, unknown, seen } = s.uncovered;
  return {
    el: h('section', { class: 'desk' }, h('div', { class: 'note paper wide' },
      h('h1', {}, 'What you noticed'),
      h('div', { class: 'compare' }, side('Changed while you blinked', s.blink), side('Changed in front of your open eyes', s.open)),
      exposed + unknown > 0 && h('p', {}, `Left out of the first group: ${exposed} that came while your eyes were open and ${unknown} we could not place. You noticed ${seen} of those.`),
      h('p', {}, s.falseAlarms ? `You also reported ${s.falseAlarms === 1 ? 'one change' : `${s.falseAlarms} changes`} that never happened.` : 'You reported nothing that did not happen.'),
      h('p', { class: 'small' }, simulated ? 'These were simulated blinks, so this result says nothing about real ones. One short game is not a study.' : 'One person and twelve changes is a demonstration, not a study.'),
      h('div', { class: 'row' }, button('Done', () => app.go(back), 'primary', { 'data-focus': true })))),
  };
};
