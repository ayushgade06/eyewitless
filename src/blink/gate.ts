/** Milestone 1: can this laptop change the picture while the eyes are shut? */
import type { AuditClass } from './audit.ts';

export interface GateInput {
  natural: { outcome: string; audit: AuditClass | null }[];
  deliberate: { outcome: string; audit: AuditClass | null }[];
  /** Commits made while the person was looking down with their eyes open. */
  lookDownCommits: number;
  perception: { blinkSeen: number; blinkOf: number; openSeen: number; openOf: number };
}
export interface GateResult {
  verdict: 'PASS' | 'SHUTTER' | 'FAIL' | 'INCOMPLETE';
  naturalCommitRate: number;
  naturalCovered: number;
  naturalExposed: number;
  deliberateHidden: number;
  noticedGap: number;
  missing: string[];
}
export const GATE = { natural: 40, deliberate: 30, perceptionEach: 6 } as const;

const share = <T>(list: T[], f: (x: T) => boolean) => (list.length ? list.filter(f).length / list.length : 0);

export function judgeGate(g: GateInput): GateResult {
  const commits = g.natural.filter((b) => b.outcome === 'committed');
  const p = g.perception;
  const r: GateResult = {
    verdict: 'INCOMPLETE',
    naturalCommitRate: share(g.natural, (b) => b.outcome === 'committed'),
    naturalCovered: share(commits, (b) => b.audit === 'HIDDEN' || b.audit === 'EDGE'),
    naturalExposed: share(commits, (b) => b.audit === 'EXPOSED'),
    deliberateHidden: share(g.deliberate, (b) => b.outcome === 'committed' && b.audit === 'HIDDEN'),
    noticedGap: p.openOf && p.blinkOf ? p.openSeen / p.openOf - p.blinkSeen / p.blinkOf : 0,
    missing: [],
  };
  if (g.natural.length < GATE.natural) r.missing.push(`natural blinks (${g.natural.length} of ${GATE.natural})`);
  if (g.deliberate.length < GATE.deliberate) r.missing.push(`slow blinks (${g.deliberate.length} of ${GATE.deliberate})`);
  if (p.blinkOf < GATE.perceptionEach || p.openOf < GATE.perceptionEach) r.missing.push('the noticing check');
  if (r.missing.length) return r;
  const natural = r.naturalCommitRate >= 0.6 && r.naturalCovered >= 0.7 && r.naturalExposed <= 0.15 && r.noticedGap >= 0.4;
  r.verdict = natural ? 'PASS' : r.deliberateHidden >= 0.85 ? 'SHUTTER' : 'FAIL';
  return r;
}
