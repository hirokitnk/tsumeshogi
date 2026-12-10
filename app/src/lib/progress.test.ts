import { describe, expect, it } from 'vitest';
import { DAY, dueReviews, nextUnsolved, recordResult, summary } from './progress';

const T0 = 1_000_000_000_000;

describe('review schedule', () => {
  it('puts a missed problem in review for tomorrow', () => {
    const p = recordResult({}, 'a', { clean: false, ms: 5000 }, T0);
    expect(p.a.review).toEqual({ stage: 0, due: T0 + DAY });
    expect(dueReviews(p, T0)).toEqual([]);
    expect(dueReviews(p, T0 + DAY)).toEqual(['a']);
  });

  it('spaces reviews 1, 3, 7 days and then drops the problem', () => {
    let p = recordResult({}, 'a', { clean: false, ms: 0 }, T0);
    p = recordResult(p, 'a', { clean: true, ms: 1000 }, T0 + DAY);
    expect(p.a.review).toEqual({ stage: 1, due: T0 + 4 * DAY });
    p = recordResult(p, 'a', { clean: true, ms: 1000 }, T0 + 4 * DAY);
    expect(p.a.review).toEqual({ stage: 2, due: T0 + 11 * DAY });
    p = recordResult(p, 'a', { clean: true, ms: 1000 }, T0 + 11 * DAY);
    expect(p.a.review).toBeUndefined();
  });

  it('starts over after another miss', () => {
    let p = recordResult({}, 'a', { clean: false, ms: 0 }, T0);
    p = recordResult(p, 'a', { clean: true, ms: 0 }, T0 + DAY);
    p = recordResult(p, 'a', { clean: false, ms: 0 }, T0 + 4 * DAY);
    expect(p.a.review).toEqual({ stage: 0, due: T0 + 5 * DAY });
  });

  it('does not put a clean first solve in review', () => {
    const p = recordResult({}, 'a', { clean: true, ms: 0 }, T0);
    expect(p.a.review).toBeUndefined();
  });
});

describe('order and summary', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('finds the next unfinished problem, wrapping around', () => {
    const p = recordResult({}, 'a', { clean: true, ms: 0 }, T0);
    expect(nextUnsolved(list, p)).toBe(1);
    expect(nextUnsolved(list, p, 1)).toBe(2);
    expect(nextUnsolved(list, p, 2)).toBe(1);
    const all = ['a', 'b', 'c'].reduce((acc, id) => recordResult(acc, id, { clean: true, ms: 0 }, T0), {});
    expect(nextUnsolved(list, all)).toBe(-1);
  });

  it('counts only the first attempt as a clean solve', () => {
    let p = recordResult({}, 'a', { clean: false, ms: 0 }, T0);
    p = recordResult(p, 'a', { clean: true, ms: 0 }, T0 + DAY);
    expect(summary(['a'], p).clean).toBe(0);
  });

  it('summarises finished, clean and average time', () => {
    let p = recordResult({}, 'a', { clean: true, ms: 2000 }, T0);
    p = recordResult(p, 'b', { clean: false, ms: 9000 }, T0);
    expect(summary(['a', 'b', 'c'], p)).toEqual({ done: 2, clean: 1, avgMs: 2000 });
  });
});
