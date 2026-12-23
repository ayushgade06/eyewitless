import type { SourceError } from '../signals/types.ts';
import type { App, Screen } from './app.ts';
import { button, h } from './dom.ts';
import { seat } from './seat.ts';
import { boarding } from './carriage.ts';
import { SimulatedSource, SIM_REFS } from '../signals/simulated.ts';

export async function playWithoutCamera(app: App): Promise<void> {
  const next = app.bench ? boarding : app.after ?? boarding;
  app.newSession('simulated', { ...SIM_REFS });
  if (await app.startSource(new SimulatedSource())) app.go(next);
}

export function consent(app: App): Screen {
  const { bridge } = app.live!;
  const adult = h('input', { type: 'checkbox', id: 'adult' });
  const agree = h('input', { type: 'checkbox', id: 'agree' });
  const key = h('input', { type: 'password', id: 'key', autocomplete: 'off', spellcheck: false, 'aria-describedby': 'key-note' });
  const remember = h('input', { type: 'checkbox', id: 'remember' });
  const problem = h('p', { class: 'problem', role: 'alert' });
  const keyBox = h('div', { class: 'key' }, h('p', {}, 'Looking for your key…'));
  let hasKey = false;

  const showKey = async () => {
    const s = await bridge.keyStatus();
    hasKey = s.present;
    keyBox.replaceChildren(...(s.present
      ? [h('p', {}, s.persisted ? 'Your Presage key is saved on this computer, encrypted by Windows.' : 'Your Presage key is loaded until you close the game.'),
        button('Forget key', async () => { await bridge.keyClear(); await showKey(); refresh(); }, 'quiet')]
      : [h('label', { for: 'key' }, 'Your Presage key'), key,
        h('p', { id: 'key-note', class: 'small' }, 'The eye tracking runs on your own account. ', h('a', { href: 'https://physiology.presagetech.com/', target: '_blank' }, 'Get a key'), '. A game uses about 10 credits.'),
        h('label', { class: 'tick' }, remember, 'Remember it on this computer')]));
  };
  const refresh = () => { go.disabled = !(adult.checked && agree.checked && (hasKey || key.value.trim())); };

  const go = button('Turn on the camera', async () => {
    problem.textContent = '';
    if (!hasKey) {
      const r = await bridge.keySave(key.value, remember.checked);
      if (!r.ok) { problem.textContent = 'That does not look like a key. Copy it again from your Presage account.'; return; }
      key.value = '';
      hasKey = true;
    }
    app.consented = true;
    app.go(seat);
  }, 'primary');
  go.disabled = true;
  for (const el of [adult, agree, key]) el.addEventListener('input', refresh);
  void showKey().then(refresh);

  return {
    el: h('section', { class: 'desk' },
      h('form', { class: 'pass paper', onsubmit: (e: Event) => { e.preventDefault(); if (!go.disabled) go.click(); } },
        h('h1', {}, 'Before you board'),
        h('div', { class: 'pass-cols' },
          h('div', {}, h('h2', {}, 'What we read'),
            h('ul', {},
              h('li', {}, 'Where your eyelids are, about 30 times a second, and roughly which side of the screen you look at.'),
              h('li', {}, 'Presage’s software works this out from your camera, on this computer.'),
              h('li', {}, 'We keep the numbers in memory while you play, and delete them when you leave.'))),
          h('div', {}, h('h2', {}, 'What Presage receives'),
            h('ul', {},
              h('li', {}, 'Not your video, and not the positions of your face.'),
              h('li', {}, 'Your key, internet address, and details of this computer and your usage.'),
              h('li', {}, 'Any body measurements its software makes, which its AI provider, Anthropic, also processes. Presage does not let us switch that off, so we ask it only for your eyelids.'))),
          h('div', {}, h('h2', {}, 'What we never do'),
            h('ul', {},
              h('li', {}, 'Save or send a picture of you.'),
              h('li', {}, 'Send anything to ourselves. We have no server.'),
              h('li', {}, 'Ask for your pulse, breathing or mood, or judge your health or honesty.')))),
        keyBox,
        h('label', { class: 'tick' }, adult, 'I am 18 or over.'),
        h('label', { class: 'tick' }, agree, h('span', {}, 'I agree to this use of my camera, and to what Presage receives. I can stop at any time with Escape. ',
          h('a', { href: 'https://presagetech.com/legal/terms-of-service', target: '_blank' }, 'Presage’s terms'), ' also apply.')),
        problem,
        h('div', { class: 'row' }, go, button('Play without a camera', () => playWithoutCamera(app)), button('Back', () => app.home(), 'quiet')))),
  };
}

export const changeKey = (app: App) => async (): Promise<void> => { await app.live!.bridge.keyClear(); app.go(consent); };

/** Says what went wrong and what can be done about it. */
export const trouble = (e: SourceError, retry: (app: App) => Screen) => (app: App): Screen => {
  void app.stopSource();
  return {
    el: h('section', { class: 'desk' },
      h('div', { class: 'note paper', role: 'alert' },
        h('h1', {}, e.title),
        h('p', {}, e.message),
        h('div', { class: 'row' },
          // The same key would only be refused again.
          e.code === 2 ? button('Change the key', changeKey(app), 'primary') : button('Try again', () => app.go(retry), 'primary'),
          e.code === 8 && button('Change the key', changeKey(app)),
          button('Play without a camera', () => playWithoutCamera(app)),
          button('Back to the title', () => app.home(), 'quiet')))),
  };
};
