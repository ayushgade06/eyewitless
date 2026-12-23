import type { Quality, SourceError } from './types.ts';

const say = (reason: string, hint: string, blocking = false): Quality => ({ ok: false, blocking, reason, hint });

/** One plain sentence for every SmartSpectra validation code. */
const HINTS: Record<number, Quality> = {
  0: { ok: true },
  1: say('no-face', 'The witness has left the carriage. Lean back into view.', true),
  2: say('two-faces', 'There are two witnesses. Only one of you can testify at a time.', true),
  3: say('off-centre', 'Move until your face is in the middle of the picture.'),
  4: say('face-size', 'Move a little closer to the camera, or a little further away.'),
  5: say('too-dark', 'The lamp is too low. Turn on a light in front of you.', true),
  6: say('too-bright', 'There is too much light on your face. Turn away from the window or lamp.'),
  // Presage wants the chest for breathing. We only read eyes, so this is no reason to stop.
  7: { ok: true },
  10: say('tuning', 'The camera is adjusting. Hold still for a moment.'),
  11: say('slow-camera', 'The camera is running slowly. Add more light and close other apps that use it.'),
  12: say('motion', 'The carriage is shaking. Hold still for a moment.', true),
  13: say('too-close', 'Sit back a little.'),
  14: say('too-far', 'Come a little closer.'),
  15: say('too-high', 'Sit a little lower, or tilt the screen up.'),
  16: say('too-low', 'Sit a little higher, or tilt the screen down.'),
  17: say('turned-away', 'Turn to face the screen.'),
};
export const VALIDATION_CODES = Object.keys(HINTS).map(Number);

export const hintFor = (code: number): Quality =>
  HINTS[code] ?? say('unknown', 'The camera cannot read your eyes clearly. Face the screen in good light.');

const PROBLEMS: Record<number, [title: string, message: string]> = {
  2: ['Presage did not accept that key', 'Check that you copied all of it, then enter it again. You can find it at physiology.presagetech.com.'],
  4: ['Your Presage account is out of credits', 'Add credits at physiology.presagetech.com, or play without a camera.'],
  5: ['No connection to Presage', 'The eye tracking needs the internet to check your key. Reconnect and try again, or play without a camera.'],
  6: ['Presage is not responding', 'The fault is on their side. Wait a minute and try again, or play without a camera.'],
  7: ['The camera is not available', 'Close any other app that is using it, then try again.'],
  13: ['Your Presage plan does not include face tracking', 'The game needs face landmarks. Check your plan at physiology.presagetech.com, or play without a camera.'],
  14: ['The camera is running too slowly', 'Put more light on your face and close other apps that use the camera, then start again.'],
};

/** Removes the key from anything that might be shown or logged. */
export const redact = (text: string, key: string): string =>
  key.length >= 4 ? text.replaceAll(key, '[key removed]') : text;

export function problemFor(code: number, detail: string, retryable: boolean, key = ''): SourceError {
  const [title, message] = PROBLEMS[code] ??
    ['The eye tracking stopped', 'Start it again. If it keeps happening, play without a camera.'];
  const extra = PROBLEMS[code] ? '' : ` (${redact(detail, key).slice(0, 200)})`;
  return { code, title, message: message + extra, retryable };
}

/** getUserMedia failures, by DOMException name. */
export function cameraProblem(name: string): SourceError {
  const [title, message] = name === 'NotAllowedError'
    ? ['The camera is blocked', 'In Windows, open Settings, then Privacy & security, then Camera, and allow desktop apps to use it.']
    : name === 'NotFoundError' || name === 'OverconstrainedError'
      ? ['No camera found', 'Plug one in and try again, or play without a camera.']
      : name === 'ended'
        ? ['The camera stopped', 'It was unplugged, or Windows took it away. Check it and start again.']
        : ['The camera is busy', 'Close any other app that is using it, then try again.'];
  return { code: 7, title, message, retryable: true };
}
