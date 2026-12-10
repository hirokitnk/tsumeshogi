import { describe, expect, it } from 'vitest';
import { moveToUsi, usiToMove } from '@tsume/engine';
import { defenderReply, judge, movesFor, positionAfter, Problem } from './game';

const p: Problem = {
  id: '3-test',
  sfen: '8k/9/6N2/9/9/9/9/9/9 b RGr2b3g4s3n4l18p 1',
  moves: ['R*2a', '1a1b', 'G*2c'],
  kif: ['▲２一飛', '△１二玉', '▲２三金'],
};

describe('game flow', () => {
  it('accepts the right moves and plays the defence', () => {
    const a = judge(p, [], usiToMove('R*2a'));
    expect(a.kind).toBe('correct');
    if (a.kind !== 'correct') return;
    expect(a.solved).toBe(false);
    const afterReply = defenderReply(p, a.played);
    expect(afterReply.map(moveToUsi)).toEqual(['R*2a', '1a1b']);
    const b = judge(p, afterReply, usiToMove('G*2c'));
    expect(b.kind === 'correct' && b.solved).toBe(true);
  });

  it('rejects a wrong move with its Japanese name', () => {
    const v = judge(p, [], usiToMove('G*2b'));
    expect(v).toMatchObject({ kind: 'wrong', label: '▲２二金' });
  });

  it('lists destinations for a hand piece', () => {
    const pos = positionAfter(p, []);
    const rookDrops = movesFor(pos, { kind: 'hand', type: 6 });
    expect(rookDrops.size).toBe(81 - 2); // every empty square
  });
});
