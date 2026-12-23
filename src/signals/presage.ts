/**
 * The only file that touches the SmartSpectra renderer SDK.
 * The web demo must never import it: build.mjs fails if it does.
 */
import renderer from '@smartspectra/node-sdk/renderer';
import messages from '@smartspectra/node-sdk/messages';
import { sampleFromLandmarks } from '../blink/openness.ts';
import { cameraProblem, hintFor, problemFor } from './hints.ts';
import type { EyeSample, SignalSource, SourceEvents } from './types.ts';

// Both are CommonJS, which Node can only import whole.
const { MetricType, SmartSpectraSDK } = renderer;
const { decodeMetrics } = messages;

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
  private readonly getKey: () => Promise<string>;

  constructor(getKey: () => Promise<string>) { this.getKey = getKey; }

  listen(events: Partial<SourceEvents>): void { this.events = events; }

  async start(): Promise<void> {
    await this.stop();
    const key = await this.getKey();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: 'user' },
      });
    } catch (e) {
      throw cameraProblem(e instanceof Error ? e.name : '');
    }
    const settings = this.stream.getVideoTracks()[0].getSettings();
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
      sdk.on('error', (code, message, retryable) => this.events.error?.(problemFor(code, message, retryable, key)));
      sdk.useMediaStream(this.stream);
      await sdk.start();
    } catch (e) {
      await this.stop();
      const err = e as { code?: unknown; message?: string; retryable?: boolean };
      throw problemFor(typeof err.code === 'number' ? err.code : 0, err.message ?? String(e), !!err.retryable, key);
    }
  }

  /** Order matters: stop the SDK, destroy it, then let go of the camera. */
  async stop(): Promise<void> {
    const { sdk, stream } = this;
    this.sdk = null;
    this.stream = null;
    if (sdk) {
      try { await sdk.stop(); } catch { /* already stopped or never started */ }
      sdk.destroy();
    }
    stream?.getTracks().forEach((t) => t.stop());
  }

  /**
   * SDK 3.5.0 stamps frames as media time plus an offset fixed when it read the first frame, so
   * every session's timestamps are late by a constant nobody reports. The bench needs that offset
   * to place its own camera frames on the SDK's clock. It is a private field: null if it moves.
   */
  frameClockOffsetUs(): number | null {
    const anchor = (this.sdk as unknown as { _frameTimestamps?: { _epochOffsetUs?: bigint } } | null)?._frameTimestamps;
    return typeof anchor?._epochOffsetUs === 'bigint' ? Number(anchor._epochOffsetUs) : null;
  }
}
