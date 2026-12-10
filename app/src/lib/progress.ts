// Progress records and the review schedule. Pure functions, no storage here.

export const DAY = 24 * 60 * 60 * 1000;
/** Days until the next review after 0, 1, 2 clean solves in review. */
export const REVIEW_INTERVALS = [1, 3, 7];

export interface ProblemRecord {
  /** Times the problem was finished (solved or answer shown). */
  attempts: number;
  /** The first attempt was solved without a wrong move or the answer. */
  firstClean: boolean;
  /** Time of the last clean solve in ms. */
  lastMs?: number;
  /** In the review list: index into REVIEW_INTERVALS and when it is due. */
  review?: { stage: number; due: number };
}

export type Progress = { [id: string]: ProblemRecord };

export interface Result {
  /** True if solved with no wrong move and without showing the answer. */
  clean: boolean;
  ms: number;
}

/** New progress after finishing problem `id`. */
export function recordResult(progress: Progress, id: string, result: Result, now: number): Progress {
  const prev = progress[id] ?? { attempts: 0, firstClean: false };
  const next: ProblemRecord = { ...prev, attempts: prev.attempts + 1 };
  if (prev.attempts === 0) next.firstClean = result.clean;
  if (result.clean) {
    next.lastMs = result.ms;
    if (prev.review) {
      const stage = prev.review.stage + 1;
      if (stage >= REVIEW_INTERVALS.length) delete next.review; // learned
      else next.review = { stage, due: now + REVIEW_INTERVALS[stage] * DAY };
    }
  } else {
    next.review = { stage: 0, due: now + REVIEW_INTERVALS[0] * DAY };
  }
  return { ...progress, [id]: next };
}

/** Has the problem been finished at least once? */
export const isDone = (progress: Progress, id: string): boolean => (progress[id]?.attempts ?? 0) > 0;

/** Index of the first problem not yet finished, starting after `after`. */
export function nextUnsolved<T extends { id: string }>(list: readonly T[], progress: Progress, after = -1): number {
  for (let k = 1; k <= list.length; k++) {
    const i = (after + k + list.length) % list.length;
    if (!isDone(progress, list[i].id)) return i;
  }
  return -1;
}

/** Ids due for review now, oldest due first. */
export function dueReviews(progress: Progress, now: number): string[] {
  return Object.entries(progress)
    .filter(([, r]) => r.review && r.review.due <= now)
    .sort((a, b) => a[1].review!.due - b[1].review!.due)
    .map(([id]) => id);
}

/** Summary for one mate length. */
export function summary(ids: readonly string[], progress: Progress): { done: number; clean: number; avgMs?: number } {
  let done = 0;
  let clean = 0;
  let total = 0;
  let timed = 0;
  for (const id of ids) {
    const r = progress[id];
    if (!r || r.attempts === 0) continue;
    done++;
    if (r.firstClean) clean++;
    if (r.lastMs !== undefined) {
      total += r.lastMs;
      timed++;
    }
  }
  return { done, clean, avgMs: timed ? total / timed : undefined };
}
