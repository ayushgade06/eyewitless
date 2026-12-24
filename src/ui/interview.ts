import { KASE } from '../cases/ghats-mail/index.ts';
import { chooseQuestions, type Confidence } from '../scene/interview.ts';
import type { App, Screen } from './app.ts';
import { button, calm, h, wait } from './dom.ts';
import { eyelids } from './eyelids.ts';

export function lightsUp(app: App): Screen {
  const live = app.session!.sourceKind === 'live';
  return {
    el: h('section', { class: 'desk' }, h('div', { class: 'note paper' },
      h('h1', {}, 'Nobody leave the carriage'),
      h('p', {}, 'Mr. Mehra the jeweller is dead, and his ring is gone. You sat across from all of it.'),
      h('p', {}, 'The inspector has eight questions. For each one, say how sure you are.'),
      live && h('p', { class: 'small' }, 'Your camera is off now.'),
      // Focus stays on the heading: a player still pressing Space to blink must not press this.
      h('div', { class: 'row' }, button('Give your statement', () => app.go(interview), 'primary')))),
  };
}

const STAMPS: { id: Confidence; label: string; mark: string }[] = [
  { id: 'swear', label: 'I’d swear to it', mark: 'Sworn' },
  { id: 'think', label: 'I think so', mark: 'Believed' },
  { id: 'unseen', label: 'I didn’t see', mark: 'Not seen' },
];

export function interview(app: App): Screen {
  const session = app.session!;
  const done = Math.max(0, ...session.blackout, ...session.blinks.map((b) => b.beat ?? 0));
  const questions = chooseQuestions(KASE.questions, done);
  session.answers = [];
  const form = h('form', { class: 'statement paper', onsubmit: (e: Event) => e.preventDefault() });
  let locked = false;

  const ask = (i: number) => {
    const q = questions[i];
    locked = false;
    const legend = h('legend', { tabIndex: -1 }, h('h1', {}, q.text));
    const inputs = q.options.map((_, n) => h('input', { type: 'radio', name: 'answer', value: String(n), id: `o${n}` }));
    const mark = h('p', { class: 'mark', 'aria-hidden': true });
    const stamps = STAMPS.map((s) => button(s.label, () => answer(s.id), s.id === 'swear' ? 'primary' : 'plain', { disabled: s.id !== 'unseen' }));
    const answer = async (confidence: Confidence) => {
      const choice = inputs.findIndex((r) => r.checked);
      if (locked || (confidence !== 'unseen' && choice < 0)) return;
      locked = true;
      session.answers.push({ id: q.id, choice: confidence === 'unseen' ? null : choice, confidence, correct: confidence !== 'unseen' && choice === q.answer });
      mark.textContent = STAMPS.find((s) => s.id === confidence)!.mark;
      mark.classList.add('on', confidence);
      app.sound.stamp();
      await wait(calm() ? 300 : 620);
      if (i + 1 < questions.length) ask(i + 1); else app.go(eyelids);
    };
    for (const r of inputs) r.addEventListener('change', () => stamps.forEach((s) => { s.disabled = false; }));
    form.replaceChildren(
      h('p', { class: 'form-head' }, h('span', {}, 'Statement of the witness'), h('span', {}, `Question ${i + 1} of ${questions.length}`)),
      h('fieldset', {}, legend, h('div', { class: 'options' }, inputs.map((r, n) => h('label', { for: r.id }, r, h('span', {}, q.options[n]))))),
      h('div', { class: 'row stamps', role: 'group', 'aria-label': 'How sure are you?' }, stamps),
      mark);
    legend.focus({ preventScroll: true });
  };
  ask(0);

  const onKey = (e: KeyboardEvent) => {
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey) return;
    const r = form.querySelector<HTMLInputElement>(`#o${Number(e.key) - 1}`);
    if (r) { r.checked = true; r.dispatchEvent(new Event('change')); r.focus(); }
  };
  addEventListener('keydown', onKey);
  return { el: h('section', { class: 'desk' }, form), leave: () => removeEventListener('keydown', onKey), restart: interview };
}
