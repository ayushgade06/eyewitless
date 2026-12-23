import type { AuditClass } from '../blink/audit.ts';
import { KASE } from '../cases/ghats-mail/index.ts';
import { INK } from '../scene/pen.ts';
import { rebuild } from '../scene/rebuild.ts';
import { scoreTestimony, VERDICTS, type Answer } from '../scene/interview.ts';
import { sourceLabel, type App, type Screen } from './app.ts';
import { button, count, download, h } from './dom.ts';
import { startEyeTest } from './eyetest.ts';
import { eyelids } from './eyelids.ts';

const SAID = { swear: 'Sworn', think: 'Believed', unseen: 'Not seen' } as const;

function tally(app: App): { covered: Record<AuditClass, number>; blackout: number; changes: number } {
  const s = app.session!;
  const covered: Record<AuditClass, number> = { HIDDEN: 0, EDGE: 0, EXPOSED: 0, UNKNOWN: 0 };
  for (const b of s.blinks) if (b.beat !== null && b.audit) covered[b.audit]++;
  return { covered, blackout: (s.blackout ?? []).length, changes: Object.values(covered).reduce((a, b) => a + b, 0) };
}

export function statement(app: App): Screen {
  const session = app.session!;
  const answers = session.answers ?? [];
  const score = scoreTestimony(answers);
  const v = VERDICTS[score.verdict];
  const t = tally(app);
  const simulated = session.sourceKind === 'simulated';
  const note = h('p', { class: 'small', role: 'status' });

  const row = (a: Answer) => {
    const q = KASE.questions.find((x) => x.id === a.id);
    if (!q) return null;
    const given = a.choice === null ? '' : q.options[a.choice] ?? '';
    return h('tr', { class: a.correct ? 'right' : a.confidence === 'unseen' ? 'blank' : 'wrong' },
      h('th', { scope: 'row' }, q.text),
      h('td', {}, h('b', {}, SAID[a.confidence]), given && ` ${given}`),
      h('td', {}, a.correct ? 'That is what happened' : q.options[q.answer]));
  };

  const save = button('Save my session', () => {
    download(`eyewitless-session-${session.sourceKind}.json`, new Blob([JSON.stringify(session)], { type: 'application/json' }));
    note.textContent = 'Saved to your downloads. It holds eyelid numbers and your answers. There are no pictures and no name in it.';
  });
  const wipe = button('Delete now', () => {
    app.session = null;
    for (const b of [save, wipe, picture, test, look]) b.disabled = true;
    note.textContent = 'Deleted from memory. Nothing was written to this computer.';
  });
  const picture = button('Save as a picture', async () => { download('eyewitless-statement.png', await card(app)); });
  const test = button('Try the Eye Test', () => startEyeTest(app), 'primary');
  const look = button('Look again', () => app.go(eyelids));

  return {
    el: h('section', { class: 'desk' },
      h('div', { class: 'verdict paper' },
        h('p', { class: 'form-head' }, h('span', {}, 'The inspector’s finding'), answers.length > 0 && h('span', {}, score.sworn ? `${score.right} of ${score.sworn} sworn answers were true` : 'You swore to nothing')),
        h('h1', {}, answers.length ? v.title : 'No statement given'),
        h('p', { class: 'caption' }, answers.length ? v.line : 'This session was opened from a file without answers.'),
        answers.length > 0 && h('div', { class: 'scroll', tabIndex: 0, role: 'region', 'aria-label': 'Your answers' }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'You were asked'), h('th', { scope: 'col' }, 'You said'), h('th', { scope: 'col' }, 'The truth'))),
          h('tbody', {}, answers.map(row)))),
        h('h2', {}, 'What really happened'),
        h('p', {}, KASE.solution.join(' ')),
        h('p', {}, simulated
          ? `${count(t.changes, 'change')} happened behind the drawn eyelid.`
          : `${count(t.changes, 'change')} came with your blinks: ${t.covered.HIDDEN} hidden, ${t.covered.EDGE} at the edge, ${t.covered.EXPOSED} while your eyes were open, and ${t.covered.UNKNOWN} we could not tell.`,
          t.blackout > 0 && ` ${t.blackout} more happened when the lights went down.`),
        h('p', { class: 'small' }, 'This is a score for a quiz about a drawing. It says nothing about your eyesight, your memory, your honesty, or how you would do as a real witness.'),
        h('div', { class: 'row' }, test, look, picture, save, wipe, button('Back to the title', () => app.home(), 'quiet')),
        note),
      session.sourceKind !== 'live' ? sourceLabel(session.sourceKind) : null),
  };
}

/** The shareable card. Drawn here, saved here, and it has no face in it. */
function card(app: App): Promise<Blob> {
  const session = app.session!;
  const score = scoreTestimony(session.answers);
  const t = tally(app);
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 675;
  const g = c.getContext('2d')!;
  const end = rebuild(KASE, session).at(-1);
  if (end) g.drawImage(app.art.compose(end.after), 0, 60, 1920, 860, 0, 0, 1200, 538);
  g.fillStyle = INK.vermilion; g.fillRect(0, 392, 1200, 283);
  g.fillStyle = INK.lamp;
  g.beginPath(); g.moveTo(0, 392);
  for (let x = 0; x < 1200; x += 40) { g.lineTo(x + 20, 372); g.lineTo(x + 40, 392); }
  g.fill();
  g.fillStyle = INK.paper; g.fillRect(28, 416, 1144, 232);
  g.strokeStyle = INK.ink; g.lineWidth = 5; g.strokeRect(24, 412, 1144, 232);
  g.fillStyle = INK.ink;
  g.font = '62px "Yatra One"'; g.fillText(VERDICTS[score.verdict].title, 58, 492, 1080);
  g.font = '28px Mukta';
  g.fillText(score.sworn ? `${score.right} of ${score.sworn} sworn answers were true.` : 'Swore to nothing at all.', 60, 542);
  g.fillText(session.sourceKind === 'simulated' ? `${count(t.changes, 'change')} behind a simulated eyelid.` : `${count(t.changes, 'change')} in ${count(t.changes, 'blink')}. ${t.covered.HIDDEN + t.covered.EDGE} covered by the eyelid.`, 60, 580);
  g.font = '34px "Yatra One"'; g.fillStyle = INK.vermilion; g.fillText('Eyewitless', 60, 628);
  g.font = '24px Mukta'; g.fillStyle = INK.ink; g.fillText('You were looking right at it.', 250, 626);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be made.'))), 'image/png'));
}
