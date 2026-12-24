import type { Calibration } from '../blink/calibrate.ts';
import type { Timing } from '../blink/audit.ts';
import { DEFAULT_TIMING } from '../blink/tuning.ts';
import type { Point } from '../blink/openness.ts';
import { ART, KASE, paintSign } from '../cases/ghats-mail/index.ts';
import type { DesktopBridge } from '../main/preload.ts';
import { Compositor } from '../scene/compositor.ts';
import type { Session } from '../session.ts';
import type { SignalSource, SourceKind } from '../signals/types.ts';
import { button, calm, h } from './dom.ts';
import { Sound } from './sound.ts';
import type { Watcher } from './watcher.ts';
import { timingPanel } from './panel.ts';

declare const __VERSION__: string;
declare const __REPO__: string;
export const VERSION = __VERSION__;
export const REPO = __REPO__;

export interface LiveSource extends SignalSource {
  stream: MediaStream | null;
  onLandmarks: ((points: Point[], frame: { w: number; h: number }) => void) | null;
  clockBiasMs(): Promise<number | null>;
  frameClockOffsetUs(): number | null;
  watchFrames(limit: number, look?: (f: VideoFrame, mediaUs: number) => boolean | void): Promise<{ mediaUs: number; atMs: number }[]>;
}
/** What the desktop app has and the web demo does not. */
export interface LiveKit { sdkVersion: string; bridge: DesktopBridge; source(): LiveSource }

export interface Screen {
  el: HTMLElement;
  leave?(): void;
  /** Called when the pause menu opens and closes. */
  hold?(held: boolean): void;
  /** Offered in the pause menu. */
  restart?: ScreenFn;
  /** The title has no pause menu. */
  noMenu?: boolean;
}
export type ScreenFn = (app: App) => Screen;

/** Rough time from draw to light leaving the panel. The audit uses only its sum with the camera offset. The engine uses the camera offset alone, so a slower panel makes it a little too careful. */
const DISPLAY_MS = 8;
export interface StoredTiming { loopMs: number; at: string }

export class App {
  readonly root: HTMLElement;
  readonly live: LiveKit | null;
  readonly sound = new Sound();
  art!: Compositor;
  source: SignalSource | null = null;
  session: Session | null = null;
  watcher: Watcher | null = null;
  bench = false;
  /** Set by the consent screen, and forgotten on the way back to the title. */
  consented = false;
  /** Where the camera flow leads: the story, the bench, or the Eye Test. */
  after: ScreenFn | null = null;
  title!: ScreenFn;
  private screen: Screen | null = null;
  private stopping: Promise<void> = Promise.resolve();
  /** Goes up whenever the source is dropped, so a start that was overtaken never turns the camera on. */
  private turn = 0;
  private menu: HTMLDialogElement | null = null;

  constructor(root: HTMLElement, live: LiveKit | null) { this.root = root; this.live = live; }

  async boot(title: ScreenFn, first: ScreenFn = title): Promise<void> {
    this.title = title;
    const bar = h('progress', { max: 1, value: 0, 'aria-label': 'Loading the carriage' });
    this.root.replaceChildren(h('div', { class: 'waiting' }, h('p', {}, 'The train is being made ready'), bar));
    try {
      await Promise.all(['34px "Yatra One"', '16px Mukta', '600 16px Mukta'].map((f) => document.fonts.load(f, 'Aघ')));
      this.art = await Compositor.load(KASE.layers.map((l) => l.id), ART, paintSign, (k) => { bar.value = k; });
    } catch (e) {
      console.error(e);
      this.root.replaceChildren(h('div', { class: 'waiting', role: 'alert' }, h('p', {}, 'The carriage could not be drawn. Reload to try again.'), button('Reload', () => location.reload(), 'primary')));
      return;
    }
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.menu && !this.screen?.noMenu && !document.querySelector('dialog[open]')) { e.preventDefault(); this.openMenu(); }
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyT') { e.preventDefault(); timingPanel(this); }
    });
    this.live?.bridge.onClosing(() => void this.close());
    this.go(first);
  }

  go(next: ScreenFn): void {
    const swap = () => {
      this.screen?.leave?.();
      this.screen = next(this);
      this.root.replaceChildren(this.screen.el);
      const { el } = this.screen;
      const heading = el.querySelector<HTMLElement>('[data-focus]') ?? el.querySelector<HTMLElement>('h1, h2');
      if (heading) { if (!heading.matches('button,input,a')) heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    };
    // Focus and state must be right even where the fade is not supported or not wanted.
    if (!this.screen || calm() || !document.startViewTransition) swap();
    // A quick player overtakes the fade. The browser then calls it off, which is not an error.
    else document.startViewTransition(swap).ready.catch(() => {});
  }

  newSession(kind: SourceKind, calibration: Calibration, timing: Timing = { ...DEFAULT_TIMING }, seed = Math.floor(Math.random() * 1e9)): Session {
    return this.session = {
      schema: 1, appVersion: VERSION, sdkVersion: kind === 'live' ? this.live?.sdkVersion ?? null : null, sourceKind: kind,
      caseId: KASE.id, seed, mode: 'natural', calibration, timing,
      samples: [], flags: [], blinks: [], blackout: [], pauses: [], answers: [], eyeTest: null,
    };
  }

  /** Uses this computer's bench measurement, corrected for the clock error of the current SDK session. */
  async timing(source: LiveSource): Promise<Timing> {
    let stored: StoredTiming | null = null;
    try { stored = JSON.parse(localStorage.getItem('timing') ?? 'null'); } catch { /* ignore a damaged entry */ }
    if (!stored || !Number.isFinite(stored.loopMs)) return { ...DEFAULT_TIMING };
    const bias = await source.clockBiasMs();
    if (bias === null) return { ...DEFAULT_TIMING };
    return { displayOffsetMs: DISPLAY_MS, cameraOffsetMs: stored.loopMs + bias - DISPLAY_MS, measured: true };
  }

  /** Lets go of the camera. Safe to call at any time; the next start waits for it. */
  stopSource(): Promise<void> {
    const s = this.source;
    this.turn++;
    this.source = null;
    if (s) this.stopping = this.stopping.then(() => s.stop()).catch((e) => console.error(e));
    return this.stopping;
  }

  /** False if the player left, or something else started, before this could. */
  async startSource(s: SignalSource): Promise<boolean> {
    const stopped = this.stopSource();
    const { turn } = this;
    if (s.kind === 'live') await stopped; // the last camera session has to let go first
    if (turn !== this.turn) return false;
    this.source = s;
    await s.start();
    return turn === this.turn;
  }

  home(): void {
    void this.stopSource();
    this.sound.stopNight();
    this.session = null;
    this.after = null;
    this.bench = this.consented = false;
    this.go(this.title);
  }

  private async close(): Promise<void> {
    this.root.replaceChildren(h('div', { class: 'waiting' }, h('p', { role: 'status' }, 'Closing the shutters…')));
    this.screen?.leave?.();
    await this.stopSource();
    await this.live?.bridge.closed();
  }

  private openMenu(): void {
    const { screen } = this;
    screen?.hold?.(true);
    const shut = () => { dialog.close(); };
    const cameraOn = this.source?.kind === 'live';
    const sound = button(this.sound.muted ? 'Turn sound on' : 'Turn sound off', () => {
      this.sound.setMuted(!this.sound.muted);
      sound.firstElementChild!.textContent = this.sound.muted ? 'Turn sound on' : 'Turn sound off';
    });
    let resume = true;
    const leaveTo = (f: () => void) => () => { resume = false; shut(); f(); };
    const dialog = this.menu = h('dialog', { class: 'menu paper', 'aria-labelledby': 'menu-title' },
      h('h2', { id: 'menu-title' }, 'The train has stopped'),
      button('Carry on', shut, 'primary'),
      screen?.restart && button('Start this part again', leaveTo(() => this.go(screen.restart!))),
      sound,
      button(cameraOn ? 'Turn off the camera and leave' : 'Leave the train', leaveTo(() => this.home())));
    dialog.addEventListener('close', () => { dialog.remove(); this.menu = null; if (resume) screen?.hold?.(false); });
    document.body.append(dialog);
    dialog.showModal();
  }
}

/** The label that says where the blinks come from. Always on screen while they matter. */
export function sourceLabel(kind: SourceKind): HTMLElement {
  if (kind === 'live') return h('p', { class: 'ticket live' }, h('i', { class: 'lamp-on', 'aria-hidden': true }), 'Camera on');
  return h('p', { class: 'ticket' }, kind === 'simulated' ? 'Simulated eyelid. No camera, no Presage signal.' : 'Recorded witness. Not a live camera.');
}
