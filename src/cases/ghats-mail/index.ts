import data from './case.json' with { type: 'json' };
import { validateCase, type Case } from '../../scene/case.ts';
import { INK } from '../../scene/pen.ts';
import { ART } from './art.ts';

export const KASE: Case = validateCase(data as unknown as Case, ART);
export { ART };

/** The name of the train, painted on the cornice. Needs the page's fonts, so it is not part of the SVG. */
export function paintSign(g: CanvasRenderingContext2D): void {
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 6;
  g.fillStyle = INK.paper;
  g.strokeStyle = INK.ink;
  g.beginPath();
  g.roundRect(700, 6, 520, 48, 8);
  g.fill();
  g.stroke();
  g.fillStyle = INK.ink;
  g.font = '34px "Yatra One"';
  g.fillText('घाट मेल', 830, 32);
  g.fillText('Ghats Mail', 1070, 32);
  g.fillStyle = INK.vermilion;
  g.beginPath();
  g.arc(925, 30, 7, 0, 7);
  g.fill();
  g.restore();
}
