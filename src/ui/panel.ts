import { quantile } from '../blink/calibrate.ts';
import { openness } from '../blink/openness.ts';
import { TUNING } from '../blink/tuning.ts';
import { INK } from '../scene/pen.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';

const ms = (list: number[], q: number) => (list.length ? `${quantile(list, q).toFixed(1)} ms` : 'none yet');

/** Ctrl+Shift+T: what the engine sees, as it happens. */
export function timingPanel(app: App): void {
  const old = document.querySelector('.panel');
  if (old) { old.remove(); return; }
  const canvas = h('canvas', { width: 360, height: 110 });
  const rows = h('dl');
  const el = h('aside', { class: 'panel paper', 'aria-label': 'Timing panel' }, canvas, rows);
  document.body.append(el);
  const draw = () => {
    if (!el.isConnected) return;
    requestAnimationFrame(draw);
    const w = app.watcher;
    const g = canvas.getContext('2d')!;
    g.clearRect(0, 0, 360, 110);
    if (!w) { rows.replaceChildren(h('dt', {}, 'Signal'), h('dd', {}, 'not running')); return; }
    const { samples, calibration } = w.session;
    const end = samples.at(-1)?.[0] ?? 0;
    const y = (o: number) => 102 - o * 80;
    g.fillStyle = INK.lamp;
    g.fillRect(0, y(calibration.onsetLevel), 360, 1.5);
    g.strokeStyle = INK.ink;
    g.lineWidth = 2.5;
    g.beginPath();
    for (let i = samples.length - 1; i >= 0 && end - samples[i][0] < 3000; i--) g.lineTo(360 - (end - samples[i][0]) * 0.12, y(openness(samples[i][1], calibration)));
    g.stroke();
    g.fillStyle = INK.vermilion;
    for (const b of w.engine.blinks.slice(-6)) if (b.drawMs) g.fillRect(360 - (end - b.drawMs) * 0.12, 6, 3, 100);
    const a = w.stats.arrivals;
    const rate = a.length > 10 ? ((a.length - 1) * 1000) / (a.at(-1)! - a[0]) : 0;
    const last = w.engine.blinks.at(-1);
    const row = (k: string, v: string) => [h('dt', {}, k), h('dd', {}, v)];
    rows.replaceChildren(...[
      row('Samples', `${rate.toFixed(1)} a second`),
      row('Data age', `${ms(w.stats.ages, 0.5)} median, limit ${TUNING.maxDataAgeMs}`),
      row('Commit delay', `${ms(w.stats.commitDelays, 0.5)} median, ${ms(w.stats.commitDelays, 0.95)} p95`),
      row('Engine', w.engine.state),
      row('Last closure', last ? `${last.outcome}${last.abortReason ? ` (${last.abortReason})` : ''}` : 'none yet'),
      row('Offsets', w.session.timing.measured ? 'measured on this computer' : 'not measured'),
    ].flat());
  };
  draw();
}
