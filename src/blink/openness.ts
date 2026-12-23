import type { EyeSample } from '../signals/types.ts';

export interface Point { x: number; y: number }

/** MediaPipe face-mesh order: outer corner, two upper lid, inner corner, two lower lid. */
export const EYE_A = [33, 160, 158, 133, 153, 144] as const;
export const EYE_B = [362, 385, 387, 263, 373, 380] as const;
const IRIS_A = 468;
const IRIS_B = 473;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function eyeAspectRatio(p: Point[], idx: readonly number[]): number {
  const [p1, p2, p3, p4, p5, p6] = idx.map((i) => p[i]);
  const width = dist(p1, p4);
  return width > 0 ? (dist(p2, p6) + dist(p3, p5)) / (2 * width) : NaN;
}

/** Turns one landmark set into a sample, or null when the set is unusable. */
export function sampleFromLandmarks(raw: Point[], tMs: number, frameW: number, frameH: number): EyeSample | null {
  if (raw.length < 468 || !Number.isFinite(tMs)) return null;
  // Normalised coordinates would squash a 4:3 frame and make EAR depend on head tilt.
  const normalised = [...EYE_A, ...EYE_B].every((i) => Math.abs(raw[i].x) <= 2 && Math.abs(raw[i].y) <= 2);
  const p = normalised ? raw.map((q) => ({ x: q.x * frameW, y: q.y * frameH })) : raw;
  const earLeft = eyeAspectRatio(p, EYE_A);
  const earRight = eyeAspectRatio(p, EYE_B);
  if (!Number.isFinite(earLeft) || !Number.isFinite(earRight)) return null;

  let irisX: number | null = null;
  if (p.length > IRIS_B) {
    const along = (iris: Point, from: Point, to: Point) => (iris.x - from.x) / (to.x - from.x);
    const v = (along(p[IRIS_A], p[33], p[133]) + along(p[IRIS_B], p[362], p[263])) / 2;
    if (Number.isFinite(v)) irisX = Math.min(1, Math.max(0, v));
  }
  return { tMs, ear: (earLeft + earRight) / 2, earLeft, earRight, irisX, facePresent: true };
}

export interface Refs { openRef: number; closedRef: number }

/** 0 is this person's closed eye, 1 is their open eye. */
export function openness(ear: number, { openRef, closedRef }: Refs): number {
  return Math.min(1.2, Math.max(0, (ear - closedRef) / (openRef - closedRef)));
}
