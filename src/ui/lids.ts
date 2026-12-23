import { INK } from '../scene/pen.ts';
import { calm } from './dom.ts';

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Draws the inside of a pair of eyelids over the picture. `o` is openness: 1 clear, 0 shut. */
export function drawLids(g: CanvasRenderingContext2D, w: number, h: number, o: number, alpha = 1): void {
  if (o >= 0.995) return;
  if (calm()) {
    // No sweeping movement: the picture simply darkens and returns.
    g.save();
    g.globalAlpha = (1 - Math.max(0, o)) * alpha;
    g.fillStyle = INK.ink;
    g.fillRect(0, 0, w, h);
    g.restore();
    return;
  }
  const k = Math.max(0, o);
  const y = h * 0.54;
  const upper = mix(y + h * 0.24, y - h * 2.7, k);
  const lower = mix(y + h * 0.24, y + h * 2.4, k);
  const x0 = -0.15 * w, x1 = 1.15 * w, xm = w / 2;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = INK.ink;
  g.beginPath();
  g.moveTo(x0, -10); g.lineTo(x0, y); g.quadraticCurveTo(xm, upper, x1, y); g.lineTo(x1, -10); g.closePath();
  g.moveTo(x0, h + 10); g.lineTo(x0, y); g.quadraticCurveTo(xm, lower, x1, y); g.lineTo(x1, h + 10); g.closePath();
  g.fill();
  g.globalAlpha = 1;
  // Lashes follow the upper lid.
  g.strokeStyle = INK.ink;
  g.lineCap = 'round';
  g.lineWidth = h * 0.009;
  g.beginPath();
  for (let i = 1; i < 22; i++) {
    const t = 0.1 + (i / 22) * 0.8;
    const u = 1 - t;
    const px = u * u * x0 + 2 * u * t * xm + t * t * x1;
    const py = u * u * y + 2 * u * t * upper + t * t * y;
    const lean = (t - 0.5) * w * 0.05;
    g.moveTo(px, py - 2);
    g.quadraticCurveTo(px + lean * 0.3, py + h * 0.045, px + lean, py + h * 0.06);
  }
  g.stroke();
  g.strokeStyle = INK.brass;
  g.lineWidth = h * 0.005;
  g.beginPath();
  g.moveTo(x0, y);
  g.quadraticCurveTo(xm, upper, x1, y);
  g.stroke();
  g.restore();
}
