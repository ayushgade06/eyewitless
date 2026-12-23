/**
 * The only file that touches the SmartSpectra renderer SDK.
 * The web demo must never import it: build.mjs fails if it does.
 */
import renderer from '@smartspectra/node-sdk/renderer';
import messages from '@smartspectra/node-sdk/messages';
import { sampleFromLandmarks } from '../blink/openness.ts';
import { cameraProblem, hintFor, problemFor } from './hints.ts';
import type { EyeSample, SignalSource, SourceError, SourceEvents } from './types.ts';

// Both are CommonJS, which Node can only import whole.
const { MetricType, SmartSpectraSDK } = renderer;
const { decodeMetrics } = messages;

/** Chromium only, and not yet in TypeScript's DOM types. */
declare const MediaStreamTrackProcessor: new (o: { track: MediaStreamTrack }) => { readable: ReadableStream<VideoFrame> };

type Long = number | bigint | { toNumber(): number };
const toMs = (us: Long | null | undefined): number =>
  us == null ? NaN : (typeof us === 'object' ? us.toNumber() : Number(us)) / 1000;

export interface Decoded { samples: EyeSample[]; flags: { tMs: number; detected: boolean }[] }

/** The SDK may resend overlapping windows, so anything not newer than `after` is dropped. */
export function decodePacket(buf: Uint8Array, frame: { w: number; h: number }, after: { sample: number; flag: number }): Decoded {
  const face = decodeMetrics(buf).face;
  const out: Decoded = { samples: [], flags: [] };
  for (const l of face?.landmarks ?? []) {
    const tMs = toMs(l.timestamp as Long);
    if (!(tMs > after.sample)) continue;
    const s = sampleFromLandmarks((l.value ?? []).map((p) => ({ x: p.x ?? 0, y: p.y ?? 0 })), tMs, frame.w, frame.h);
    if (s) { out.samples.push(s); after.sample = tMs; }
  }
  for (const b of face?.blinking ?? []) {
    const tMs = toMs(b.timestamp as Long);
    if (tMs > after.flag) { out.flags.push({ tMs, detected: !!b.detected }); after.flag = tMs; }
  }
  return out;
}

/** The raw landmark points, for the bench overlay that checks MediaPipe order. */
export type LandmarkTap = (points: { x: number; y: number }[], frame: { w: number; h: number }) => void;

export class PresageSource implements SignalSource {
  readonly kind = 'live';
  static readonly sdkVersion: string = SmartSpectraSDK.version;
  /** For the mirror in the seat check. Never recorded, never sent by our code. */
  stream: MediaStream | null = null;
  onLandmarks: LandmarkTap | null = null;
  private sdk: InstanceType<typeof SmartSpectraSDK> | null = null;
  private events: Partial<SourceEvents> = {};
  /** Goes up on every stop, so a start that was overtaken knows to let go of the camera. */
  private run = 0;
  private readonly getKey: () => Promise<string>;

  constructor(getKey: () => Promise<string>) { this.getKey = getKey; }

  /** What stopped this session. A screen that starts listening afterwards is told too. */
  private failure: SourceError | null = null;

  listen(events: Partial<SourceEvents>): void {
    this.events = events;
    if (events.error && this.failure) queueMicrotask(() => { if (this.failure) this.events.error?.(this.failure); });
  }

  private fail(e: SourceError): void { this.failure = e; this.events.error?.(e); }

  async start(): Promise<void> {
    await this.stop();
    const { run } = this;
    const key = await this.getKey().catch(() => { throw problemFor(2, 'no key', false, ''); });
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: 'user' },
      });
    } catch (e) {
      throw cameraProblem(e instanceof Error ? e.name : '');
    }
    if (run !== this.run) { stream.getTracks().forEach((t) => t.stop()); return; }
    this.stream = stream;
    // Fires when the camera is unplugged or taken away, and never because of our own stop().
    stream.getVideoTracks()[0].addEventListener('ended', () => { if (run === this.run) this.fail(cameraProblem('ended')); });
    const settings = stream.getVideoTracks()[0].getSettings();
    const frame = { w: settings.width ?? 640, h: settings.height ?? 480 };
    const after = { sample: -Infinity, flag: -Infinity };

    try {
      const sdk = this.sdk = new SmartSpectraSDK({
        apiKey: key,
        // Two face signals and nothing else: no pulse, no breathing, no expression.
        requestedMetrics: [MetricType.FACE_LANDMARKS, MetricType.BLINKING],
        enableTelemetry: false,
      });
      // `on()` keeps one listener per event, so each is registered here and nowhere else.
      sdk.on('metrics', (buf) => {
        const { samples, flags } = decodePacket(buf, frame, after);
        if (samples.length) this.events.samples?.(samples);
        for (const f of flags) this.events.blinkFlag?.(f.tMs, f.detected);
        if (this.onLandmarks) {
          const last = decodeMetrics(buf).face?.landmarks?.at(-1)?.value;
          if (last) this.onLandmarks(last.map((p) => ({ x: p.x ?? 0, y: p.y ?? 0 })), frame);
        }
      });
      sdk.on('validationStatus', (code) => this.events.quality?.(hintFor(code)));
      sdk.on('error', (code, message, retryable) => this.fail(problemFor(code, message, retryable, key)));
      sdk.useMediaStream(stream);
      await sdk.start();
    } catch (e) {
      if (run !== this.run) return;
      await this.stop();
      const err = e as { code?: unknown; message?: string; retryable?: boolean };
      throw problemFor(typeof err.code === 'number' ? err.code : 0, err.message ?? String(e), !!err.retryable, key);
    }
  }

  /** Order matters: stop the SDK, destroy it, then let go of the camera. */
  async stop(): Promise<void> {
    const { sdk, stream } = this;
    this.run++;
    this.failure = null;
    this.sdk = null;
    this.stream = null;
    if (sdk) {
      try { await sdk.stop(); } catch { /* already stopped or never started */ }
      sdk.destroy();
    }
    stream?.getTracks().forEach((t) => t.stop());
  }

  /**
   * SDK 3.5.0 stamps each frame with camera media time plus an offset it fixes when it reads its
   * first frame. If that frame was old, every timestamp in the session is late by the same unknown
   * amount. This reads the camera itself for a moment and works out how much.
   * The offset is a private field of the SDK, so this gives null if it ever moves.
   */
  async clockBiasMs(): Promise<number | null> {
    const offsetUs = this.frameClockOffsetUs();
    const frames = offsetUs === null ? [] : await this.watchFrames(45);
    if (offsetUs === null || frames.length < 20) return null;
    return offsetUs / 1000 - Math.min(...frames.map((f) => f.atMs - f.mediaUs / 1000));
  }

  frameClockOffsetUs(): number | null {
    const anchor = (this.sdk as unknown as { _frameTimestamps?: { _epochOffsetUs?: bigint | null } } | null)?._frameTimestamps;
    return typeof anchor?._epochOffsetUs === 'bigint' ? Number(anchor._epochOffsetUs) : null;
  }

  /** Reads raw camera frames alongside the SDK. `look` can inspect each one; nothing is kept. */
  async watchFrames(limit: number, look?: (f: VideoFrame, mediaUs: number) => boolean | void): Promise<{ mediaUs: number; atMs: number }[]> {
    const track = this.stream?.getVideoTracks()[0]?.clone();
    if (!track) return [];
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
    const seen: { mediaUs: number; atMs: number }[] = [];
    try {
      while (seen.length < limit) {
        const { value, done } = await reader.read();
        if (done || !value) break;
        seen.push({ mediaUs: value.timestamp, atMs: performance.timeOrigin + performance.now() });
        const stop = look?.(value, value.timestamp);
        value.close();
        if (stop) break;
      }
    } finally {
      await reader.cancel().catch(() => {});
      track.stop();
    }
    return seen;
  }
}
