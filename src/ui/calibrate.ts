import { calibrate, quantile } from '../blink/calibrate.ts';
import { TUNING } from '../blink/tuning.ts';
import { INK } from '../scene/pen.ts';
import type { App, LiveSource, Screen, ScreenFn } from './app.ts';
import { boarding } from './carriage.ts';
import { trouble } from './consent.ts';
import { button, h, wait } from './dom.ts';
import { seat } from './seat.ts';
import { now } from '../signals/types.ts';

type Step = 'open' | 'down' | 'closed' | 'blink';
const STEPS: { id: Step; ms: number; settle: number; say: string }[] = [
  { id: 'open', ms: 6000, settle: 800, say: 'Look at the lamp.' },
  { id: 'down', ms: 6000, settle: 1500, say: 'Follow the light down to the teacup, and keep looking at it.' },
  { id: 'closed', ms: 3600, settle: 900, say: 'Close your eyes until you hear the bell.' },
  { id: 'blink', ms: 9000, settle: 500, say: 'Look at the lamp again and blink as you normally do. It follows your eyelids.' },
];

/** Learns one person's eyes in about 25 seconds. The lamp dims with their eyelids. */
export function calibration(app: App): Screen {
  const source = app.source as LiveSource;
  const got: Record<Step, number[]> = { open: [], down: [], closed: [], blink: [] };
  const canvas = h('canvas', { width: 1280, height: 720, 'aria-hidden': true });
  const g = canvas.getContext('2d')!;
  const say = h('h1', { class: 'say', 'aria-live': 'assertive' }, 'Sit still for 25 seconds.');
  const punches = h('ol', { class: 'punches', 'aria-hidden': true }, STEPS.map(() => h('li')));
  let step: Step | null = null;
  let gone = false;
  const ages: number[] = [];
  let hi = 0, lo = Infinity, light = 1, aim = 0;

  source.listen({
    samples: (b) => {
      ages.push(now() - b.at(-1)!.tMs);
      for (const s of b) {
        if (!s.facePresent) continue;
        if (step) got[step].push(s.ear);
        // A rough range, only so that the lamp can respond before the numbers are in.
        hi = Math.max(hi * 0.9995, s.ear); lo = Math.min(lo, s.ear);
        light = hi - lo > 0.05 ? Math.min(1, Math.max(0, (s.ear - lo) / ((hi - lo) * 0.85))) : 1;
      }
    },
    error: (e) => app.go(trouble(e, seat)),
  });

  let shown = 1, x = 0;
  const paint = () => {
    if (gone) return;
    requestAnimationFrame(paint);
    shown += (light - shown) * 0.45;
    x += (aim - x) * 0.05;
    g.fillStyle = INK.ink;
    g.fillRect(0, 0, 1280, 720);
    const y = 150;
    g.globalAlpha = 0.1 + shown * 0.75;
    g.fillStyle = INK.lamp;
    g.beginPath(); g.moveTo(600, y); g.lineTo(300 + x * 230, 640); g.lineTo(980 - x * 230, 640); g.lineTo(680, y); g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = INK.brass; g.lineWidth = 8;
    g.beginPath(); g.moveTo(640, 0); g.lineTo(640, 76); g.stroke();
    g.fillStyle = shown > 0.4 ? INK.lamp : INK.maroon;
    g.beginPath(); g.moveTo(560, y); g.bezierCurveTo(560, 50, 720, 50, 720, y); g.fill();
    g.strokeStyle = INK.paper; g.lineWidth = 6; g.stroke();
    g.fillStyle = INK.paper;
    g.beginPath(); g.moveTo(590, 540); g.lineTo(690, 540); g.quadraticCurveTo(688, 622, 662, 628); g.lineTo(618, 628); g.quadraticCurveTo(592, 622, 590, 540); g.fill();
    g.fillStyle = INK.vermilion; g.fillRect(590, 540, 100, 14);
    g.strokeStyle = INK.paper; g.lineWidth = 11; g.beginPath(); g.arc(694, 576, 22, -1.4, 1.5); g.stroke();
    g.fillStyle = INK.maroon; g.fillRect(250, 640, 780, 14);
  };
  paint();

  const run = async () => {
    await wait(1600);
    for (const [i, s] of STEPS.entries()) {
      if (gone) return;
      say.textContent = s.say;
      aim = s.id === 'down' ? 1 : 0;
      await wait(s.settle);
      step = s.id;
      await wait(s.ms - s.settle);
      step = null;
      if (gone) return;
      if (s.id === 'closed') { app.sound.bell(); say.textContent = 'Open your eyes.'; await wait(700); }
      punches.children[i].classList.add('done');
    }
    if (gone) return;
    const result = calibrate(got);
    if (!result.ok) { app.go(retry(result.hint)); return; }
    say.textContent = 'I know your eyes now.';
    const timing = await app.timing(source);
    if (gone) return;
    app.newSession('live', result.value, timing);
    kept = true;
    const next = app.after ?? boarding;
    // The engine refuses readings older than this, so say so now and not after minutes of nothing.
    const late = quantile(ages, 0.5) + timing.cameraOffsetMs;
    app.go(late > TUNING.maxDataAgeMs - 10 ? behind(late, next) : next);
  };
  let kept = false;
  void run();

  return {
    el: h('section', { class: 'calibrate' }, canvas, say, punches),
    leave: () => { gone = true; source.listen({}); if (!kept && app.source === source) void app.stopSource(); },
    restart: seat,
  };
}

const behind = (ms: number, next: ScreenFn) => (app: App): Screen => ({
  el: h('section', { class: 'desk' }, h('div', { class: 'note paper', role: 'alert' },
    h('h1', {}, 'Your camera is running late'),
    h('p', {}, `Each picture of your eyes takes about ${Math.round(ms)} thousandths of a second to arrive. By then a blink is almost over, so the story may hardly move.`),
    h('p', {}, 'Close other programs that use the camera, put a light in front of you, and try again.'),
    h('div', { class: 'row' }, button('Back to my seat', () => app.go(seat), 'primary'), button('Carry on anyway', () => app.go(next)), button('Leave the train', () => app.home(), 'quiet')))),
});

const retry = (hint: string) => (app: App): Screen => ({
  el: h('section', { class: 'desk' }, h('div', { class: 'note paper', role: 'alert' },
    h('h1', {}, 'Let us try that again'), h('p', {}, hint),
    h('div', { class: 'row' }, button('Back to my seat', () => app.go(seat), 'primary'), button('Leave the train', () => app.home(), 'quiet')))),
});
