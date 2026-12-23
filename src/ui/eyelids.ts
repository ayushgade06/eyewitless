import type { AuditClass } from '../blink/audit.ts';
import { openness } from '../blink/openness.ts';
import { AUDIT } from '../blink/tuning.ts';
import { KASE } from '../cases/ghats-mail/index.ts';
import type { Box } from '../scene/case.ts';
import { H, Stage, W } from '../scene/compositor.ts';
import { INK } from '../scene/pen.ts';
import { rebuild, type Moment } from '../scene/rebuild.ts';
import { sourceLabel, type App, type Screen } from './app.ts';
import { button, calm, h } from './dom.ts';
import { drawLids } from './lids.ts';
import { statement } from './statement.ts';

const SLOW = 6;
const CIRCLE_MS = 550;
const SAW_MS = 10_000;

export const STAMP: Record<AuditClass | 'BLACKOUT', { mark: string; say: string }> = {
  HIDDEN: { mark: 'Hidden', say: 'Your eyes were shut when the picture changed.' },
  EDGE: { mark: 'At the edge', say: 'Your eyelid was still moving when the picture changed.' },
  EXPOSED: { mark: 'Your eyes were open', say: 'We were late. You could have seen this one.' },
  UNKNOWN: { mark: 'Couldn’t tell', say: 'There were no readings close enough to the change to be sure.' },
  BLACKOUT: { mark: 'Lights out', say: 'You had not blinked for a while, so this happened when the lights went down. It does not count as a blink.' },
};
const SIM_SAY: Partial<Record<AuditClass, string>> = { HIDDEN: 'The drawn eyelid was shut when the picture changed.' };

/** A vermilion loop, drawn by an impatient hand. `k` is how much of it is there. */
function ring(g: CanvasRenderingContext2D, [x, y, w, hh]: Box, k: number, colour: string, width: number): void {
  const cx = x + w / 2, cy = y + hh / 2;
  const rx = Math.max(w / 2 + 26, 54), ry = Math.max(hh / 2 + 22, 48);
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  for (let a = 0; a <= k * 7.1; a += 0.08) {
    const r = 1 + 0.035 * Math.sin(a * 1.7) + a * 0.008;
    g.lineTo(cx + Math.cos(a - 2.2) * rx * r, cy + Math.sin(a - 2.2) * ry * r);
  }
  g.stroke();
}

export function eyelids(app: App): Screen {
  const session = app.session!;
  const simulated = session.sourceKind === 'simulated';
  const moments = rebuild(KASE, session);
  const { samples, calibration, timing } = session;
  const still = calm();
  const stage = new Stage(app.art, 'The carriage, replayed.');
  const before = document.createElement('canvas');
  const after = document.createElement('canvas');
  const over = h('canvas', { width: W, height: H, class: 'overlay', 'aria-hidden': true });
  const tape = h('canvas', { width: 1200, height: 190, class: 'tape', role: 'img' });
  const heading = h('h1', {});
  const caption = h('p', { class: 'caption' });
  const also = h('p', { class: 'also' });
  const mark = h('p', { class: 'mark on' });
  const say = h('p', { class: 'small' });
  const scrub = h('input', { type: 'range', min: '0', max: '1000', value: '0', 'aria-label': 'Position in this blink' });
  const g = over.getContext('2d')!;
  const main = stage.canvas.getContext('2d', { alpha: false })!;

  let i = 0;
  let raf = 0;
  /** Replay position in slowed milliseconds. */
  let pos = 0;
  let playing = !still;
  let last = 0;
  let showBefore = false;
  /** Plays one blink after another, with time to read each caption. */
  let all = false;
  let restUntil = 0;
  let span = { from: 0, to: 1, change: 0 };
  let pts: { t: number; o: number }[] = [];

  const oAt = (t: number): number => {
    const n = pts.findIndex((p) => p.t >= t);
    if (n < 0) return pts.at(-1)?.o ?? 1;
    if (n === 0) return pts[0].o;
    const a = pts[n - 1], b = pts[n];
    return a.o + ((b.o - a.o) * (t - a.t)) / (b.t - a.t);
  };
  const lidMs = () => (span.to - span.from) * SLOW;
  const total = () => lidMs() + CIRCLE_MS;

  const drawTape = (t: number) => {
    const c = tape.getContext('2d')!;
    const x = (v: number) => 90 + ((v - span.from) / (span.to - span.from)) * 1080;
    const y = (o: number) => 150 - Math.min(1.1, o) * 112;
    c.fillStyle = INK.paper;
    c.fillRect(0, 0, 1200, 190);
    c.fillStyle = INK.ink;
    for (let k = 14; k < 1200; k += 28) { c.beginPath(); c.arc(k, 181, 4, 0, 7); c.fill(); }
    c.font = '600 21px Mukta';
    c.fillText('Open', 16, y(1) + 7);
    c.fillText('Shut', 16, y(0) + 7);
    if (!moments[i].blink) { c.font = '26px Mukta'; c.fillText('No blink here. The lights went down.', 330, 100); return; }
    c.fillStyle = INK.ash;
    c.fillRect(90, y(AUDIT.hiddenMax), 1080, y(0) - y(AUDIT.hiddenMax));
    c.save();
    c.beginPath(); c.rect(90, 0, 1080, 190); c.clip();
    c.strokeStyle = INK.ink;
    c.lineWidth = 5;
    c.lineJoin = 'round';
    c.beginPath();
    for (const p of pts) c.lineTo(x(p.t), y(p.o));
    c.stroke();
    // One dot for each reading that was really taken.
    if (pts.length < 60) for (const p of pts) { c.fillStyle = INK.ink; c.beginPath(); c.arc(x(p.t), y(p.o), 7, 0, 7); c.fill(); }
    c.restore();
    c.fillStyle = INK.vermilion;
    c.fillRect(x(span.change) - 3, 12, 6, 146);
    c.beginPath(); c.moveTo(x(span.change) - 13, 6); c.lineTo(x(span.change) + 13, 6); c.lineTo(x(span.change), 26); c.fill();
    c.fillStyle = INK.peacock;
    if (t <= span.to) c.fillRect(x(t) - 2, 30, 4, 128);
  };

  const paint = () => {
    const m = moments[i];
    const t = span.from + pos / SLOW;
    const o = m.blink ? oAt(t) : t < span.change ? 1 - Math.min(1, (t - span.from) / 60) : Math.min(1, (t - span.change - 60) / 60);
    const changed = t >= span.change;
    g.clearRect(0, 0, W, H);
    if (still) {
      // Nothing moves. A button switches between before and after.
      main.drawImage(showBefore ? before : after, 0, 0);
      if (m.quiet) ring(g, m.quiet.focus, 1, INK.lamp, 9);
      ring(g, m.beat.focus, 1, INK.vermilion, 13);
      drawTape(Infinity);
      return;
    }
    main.drawImage(changed ? after : before, 0, 0);
    drawLids(g, W, H, Math.max(0, o), m.blink ? 0.72 : 0.96);
    const k = Math.min(1, Math.max(0, (pos - lidMs()) / CIRCLE_MS));
    if (k > 0) {
      if (m.quiet) ring(g, m.quiet.focus, k, INK.lamp, 9);
      ring(g, m.beat.focus, k, INK.vermilion, 13);
    }
    mark.classList.toggle('on', changed);
    drawTape(t);
    scrub.value = String(Math.round((pos / total()) * 1000));
  };

  const loop = (t: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(50, t - last);
    last = t;
    if (!playing) {
      if (all && restUntil && t > restUntil) { restUntil = 0; if (i + 1 < moments.length) load(i + 1); else app.go(everyoneSaw); }
      return;
    }
    pos = Math.min(total(), pos + dt);
    if (pos >= total()) { playing = false; restUntil = t + 1400; play.firstElementChild!.textContent = 'Play again'; }
    paint();
  };

  const load = (n: number) => {
    i = n;
    const m = moments[i];
    app.art.compose(m.before, before);
    app.art.compose(m.after, after);
    if (m.blink) {
      const change = m.blink.drawMs! + timing.displayOffsetMs + timing.cameraOffsetMs;
      const end = Math.max(m.blink.reopenMs ?? 0, change + 200);
      span = { from: m.blink.onsetMs - 110, to: Math.min(end, m.blink.onsetMs + 1500) + 140, change };
      pts = samples.filter(([t]) => t >= span.from - 60 && t <= span.to + 60).map(([t, ear]) => ({ t, o: openness(ear, calibration) }));
    } else { span = { from: 0, to: 240, change: 110 }; pts = []; }
    const cls = m.blink ? m.blink.audit ?? 'UNKNOWN' : 'BLACKOUT';
    heading.textContent = `9:${40 + m.beat.n}`;
    caption.textContent = m.beat.caption;
    also.textContent = m.quiet ? `Also: ${m.quiet.caption}` : '';
    mark.textContent = STAMP[cls].mark;
    mark.className = `mark ${still ? 'on' : ''} ${cls.toLowerCase()}`;
    say.textContent = (simulated && cls !== 'BLACKOUT' && SIM_SAY[cls]) || STAMP[cls].say;
    tape.setAttribute('aria-label', m.blink ? `Eyelid position over time. ${STAMP[cls].say}` : STAMP.BLACKOUT.say);
    back.disabled = i === 0;
    next.firstElementChild!.textContent = i + 1 < moments.length ? 'Next blink' : 'See what everyone else saw';
    where.textContent = `${i + 1} of ${moments.length}`;
    replay();
  };
  const replay = () => { pos = 0; showBefore = false; compare.firstElementChild!.textContent = 'Show before'; playing = !still; last = performance.now(); play.firstElementChild!.textContent = 'Pause'; paint(); };

  const playAll = button('Play them all', () => { setAll(!all); if (all && !playing) restUntil = 1; });
  const setAll = (on: boolean) => { all = on; playAll.firstElementChild!.textContent = on ? 'Stop playing them all' : 'Play them all'; };
  const play = button('Pause', () => {
    setAll(false);
    if (pos >= total()) return replay();
    playing = !playing;
    play.firstElementChild!.textContent = playing ? 'Pause' : 'Play';
  });
  const compare = button('Show before', () => {
    showBefore = !showBefore;
    compare.firstElementChild!.textContent = showBefore ? 'Show after' : 'Show before';
    paint();
  });
  const back = button('Back', () => load(i - 1));
  const where = h('span', { class: 'where' });
  const next = button('Next blink', () => { if (i + 1 < moments.length) load(i + 1); else app.go(everyoneSaw); }, 'primary');
  scrub.addEventListener('input', () => { setAll(false); playing = false; play.firstElementChild!.textContent = 'Play'; pos = (Number(scrub.value) / 1000) * total(); paint(); });

  const onKey = (e: KeyboardEvent) => {
    if (document.querySelector('dialog[open]') || e.target === scrub) return;
    if (e.key === 'ArrowRight') next.click();
    if (e.key === 'ArrowLeft' && !back.disabled) back.click();
  };

  if (moments.length === 0) {
    return { el: h('section', { class: 'desk' }, h('div', { class: 'note paper' }, h('h1', {}, 'Nothing happened'),
      h('p', {}, 'No blink in this session changed the picture, so there is nothing to replay.'),
      h('div', { class: 'row' }, button('Back to the title', () => app.home(), 'primary')))) };
  }
  addEventListener('keydown', onKey);
  load(0);
  if (!still) raf = requestAnimationFrame(loop);
  const drawnNote = simulated ? 'This line is the drawn eyelid. Nobody measured it.'
    : timing.measured ? 'Each dot is one reading of your eyes, corrected for this computer’s camera and screen delay.'
      : 'Each dot is one reading of your eyes. This computer’s camera delay has not been measured, so the red line may sit early.';

  return {
    el: h('section', { class: 'replay' },
      h('div', { class: 'replay-scene' }, h('div', { class: 'frame' }, stage.canvas, over)),
      h('div', { class: 'replay-side paper' },
        h('p', { class: 'form-head' }, h('span', {}, 'Behind your eyelids'), where),
        heading, caption, also,
        h('div', { class: 'verdict-line' }, mark, say),
        h('div', { class: 'row' }, next, still ? compare : play, back),
        !still && playAll,
        button('Skip to the statement', () => app.go(statement), 'quiet')),
      h('div', { class: 'replay-tape' }, tape, !still && scrub, h('p', { class: 'small' }, drawnNote)),
      sourceLabelIfNotLive(app)),
    leave: () => { cancelAnimationFrame(raf); removeEventListener('keydown', onKey); },
    hold: (v) => { if (v) { setAll(false); playing = false; play.firstElementChild!.textContent = 'Play'; } },
    restart: eyelids,
  };
}

const sourceLabelIfNotLive = (app: App) => (app.session!.sourceKind === 'live' ? null : sourceLabel(app.session!.sourceKind));

/** The whole night in ten seconds, with no eyelids in the way. */
export function everyoneSaw(app: App): Screen {
  const moments = rebuild(KASE, app.session!);
  const stage = new Stage(app.art, 'The whole night, without blinking.');
  stage.show(moments[0].before);
  const caption = h('p', { class: 'caption', role: 'status' });
  const on = button('Read your statement', () => app.go(statement), 'primary');
  const again = button('Watch again', () => run());
  let i = -1;
  let timer: ReturnType<typeof setInterval> | undefined;
  const step = () => {
    i++;
    if (i >= moments.length) { clearInterval(timer); caption.textContent = KASE.solution.join(' '); return; }
    stage.show(moments[i].after);
    caption.textContent = moments[i].beat.caption;
  };
  const run = () => { clearInterval(timer); i = -1; stage.show(moments[0].before); caption.textContent = ''; timer = setInterval(step, SAW_MS / KASE.beats.length); };
  run();
  return {
    el: h('section', { class: 'theatre saw' },
      h('div', { class: 'frame' }, stage.canvas),
      h('div', { class: 'saw-foot paper' }, h('h1', {}, 'What everyone else saw'), caption, h('div', { class: 'row' }, on, again))),
    leave: () => clearInterval(timer),
    restart: everyoneSaw,
  };
}
