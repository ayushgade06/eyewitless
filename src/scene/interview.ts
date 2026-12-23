import type { Question } from './case.ts';

export type Confidence = 'swear' | 'think' | 'unseen';
export interface Answer { id: string; choice: number | null; confidence: Confidence; correct: boolean }
export type Verdict = 'prudent' | 'sharp' | 'mistaken' | 'wrong-side';

export interface Score { sworn: number; right: number; verdict: Verdict }

/** Only asks about things that happened. Dropped questions are replaced by spares. */
export function chooseQuestions(all: Question[], beatsDone: number, count = 8): Question[] {
  const ok = (q: Question) => q.needsBeat === null || q.needsBeat <= beatsDone;
  const main = all.filter((q) => !q.spare && ok(q));
  const spares = all.filter((q) => q.spare && ok(q));
  const picked = new Set([...main, ...spares].slice(0, count));
  return all.filter((q) => picked.has(q)).sort((a, b) => Number(!!a.spare) - Number(!!b.spare));
}

/** Scores quiz answers about a drawing. Never uses anything read from the player's face. */
export function scoreTestimony(answers: Answer[]): Score {
  const sworn = answers.filter((a) => a.confidence === 'swear');
  const right = sworn.filter((a) => a.correct).length;
  const accused = answers.find((a) => a.id === 'killer');
  const verdict: Verdict =
    sworn.length === 0 ? 'prudent'
      : accused?.confidence === 'swear' && !accused.correct ? 'wrong-side'
        : right / sworn.length < 0.75 ? 'mistaken'
          : sworn.length >= 4 ? 'sharp' : 'prudent';
  return { sworn: sworn.length, right, verdict };
}

export const VERDICTS: Record<Verdict, { title: string; line: string }> = {
  prudent: { title: 'Prudent witness', line: 'You swore to little, and what you left out you left out honestly. Courts could use more of you.' },
  sharp: { title: 'Sharp-eyed witness', line: 'You swore to a good deal and most of it was true. The inspector would like you on every train.' },
  mistaken: { title: 'Sincere but mistaken', line: 'You believed every word. The carriage disagrees with you.' },
  'wrong-side': { title: 'Star witness for the wrong side', line: 'You looked at the wrong person and swore to it. The murderer sends their thanks.' },
};
