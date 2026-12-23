import { EYE_A, EYE_B } from '../blink/openness.ts';
import { INK } from '../scene/pen.ts';
import { now, type SourceError } from '../signals/types.ts';
import type { App, Screen } from './app.ts';
import { calibration } from './calibrate.ts';
import { changeKey, trouble } from './consent.ts';
import { button, h } from './dom.ts';

const MIN_FPS = 25;
const GOOD_FPS = 27;
const SILENCE_MS = 12_000;

/** A mirror, one hint at a time, and a button that wakes up when the signal is good enough. */
export function seat(app: App): Screen {
  const source = app.live!.source();
  const video = h('video', { autoplay: true, muted: true, playsInline: true });
  const marks = h('canvas', { width: 640, height: 480, 'aria-hidden': true });
  const hint = h('p', { class: 'hint', role: 'status' }, 'Waking the camera. The first time can take a minute, while Presage fetches its face model.');
  const rate = h('p', { class: 'small' });
  const go = button('I am sitting comfortably', () => { keep = true; app.go(calibration); }, 'primary');
  go.disabled = true;
  const other = button('Change the key', changeKey(app));
  other.hidden = true;
  let keep = false;
  let gone = false;
  let advice: string | null = null;
  const arrivals: number[] = [];
  const g = marks.getContext('2d')!;

  source.onLandmarks = (p, frame) => {
    if (marks.width !== frame.w) { marks.width = frame.w; marks.height = frame.h; }
    g.clearRect(0, 0, marks.width, marks.height);
    const k = p[33] && Math.abs(p[33].x) <= 2 ? [frame.w, frame.h] : [1, 1];
    g.fillStyle = INK.lamp;
    for (const i of [...EYE_A, ...EYE_B]) if (p[i]) { g.beginPath(); g.arc(p[i].x * k[0], p[i].y * k[1], frame.w / 260, 0, 7); g.fill(); }
  };
  source.listen({
    samples: (b) => { const t = now(); for (const s of b) if (s.facePresent) arrivals.push(t); },
    quality: (q) => { advice = q.ok ? null : q.hint; },
    error: (e) => app.go(trouble(e, seat)),
  });
  const opened = now();
  const timer = setInterval(() => {
    const t = now();
    if (source.stream && video.srcObject !== source.stream) { video.srcObject = source.stream; void video.play().catch(() => {}); }
    if (arrivals.length === 0) {
      // SDK 3.5.0 reports a refused key only once frames are flowing, so silence needs an answer too.
      if (advice) hint.textContent = advice;
      else if (t - opened > SILENCE_MS) { hint.textContent = 'Presage has not answered yet. If this is your first game, give it a minute. Otherwise the key may be wrong, or this computer may be offline.'; other.hidden = false; }
      return;
    }
    other.hidden = true;
    while (arrivals.length && t - arrivals[0] > 2000) arrivals.shift();
    const fps = arrivals.length / 2;
    const slow = fps < MIN_FPS;
    go.disabled = slow;
    hint.textContent = advice ?? (slow
      ? 'The camera is too slow to catch a blink. Put a light in front of you and close other apps that use it.'
      : 'Good. The dots should sit on your eyes.');
    rate.textContent = `${fps.toFixed(0)} readings a second${!slow && fps < GOOD_FPS ? '. More light would help.' : '.'}`;
  }, 250);

  app.startSource(source).catch((e: SourceError) => { if (!gone) app.go(trouble(e, seat)); });

  return {
    el: h('section', { class: 'desk' },
      h('div', { class: 'seat' },
        h('div', { class: 'mirror' }, video, marks),
        h('div', { class: 'note paper' }, h('h1', {}, 'Find your seat'), hint, rate,
          h('p', { class: 'small' }, 'This mirror is live only. Nothing here is recorded.'),
          h('div', { class: 'row' }, go, other, button('Stop the camera', () => app.home(), 'quiet'))))),
    leave: () => { gone = true; clearInterval(timer); source.onLandmarks = null; source.listen({}); video.srcObject = null; if (!keep && app.source === source) void app.stopSource(); },
  };
}
