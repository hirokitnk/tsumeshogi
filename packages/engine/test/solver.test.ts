import { describe, expect, it } from 'vitest';
import {
  BLACK,
  OU,
  Position,
  TsumeSolver,
  WHITE,
  fillDefenderHand,
  makePiece,
  moveToKanji,
  moveToUsi,
  moveTo,
  parseSfen,
  sq,
  validateTsume,
} from '../src';

function tsume(sfen: string): Position {
  const pos = parseSfen(sfen);
  fillDefenderHand(pos);
  expect(validateTsume(pos)).toBeNull();
  return pos;
}

function kif(root: Position, moves: number[]): string {
  const p = root.clone();
  let prev = -1;
  return moves
    .map((m) => {
      const s = moveToKanji(p, m, prev);
      prev = moveTo(m);
      p.doMove(m);
      return s;
    })
    .join(' ');
}

// Every position below was checked by hand.
describe('TsumeSolver on hand-checked problems', () => {
  it('頭金: 1 move, unique, nothing left over', () => {
    const pos = tsume('4k4/9/4P4/9/9/9/9/9/9 b G 1');
    const a = new TsumeSolver().analyze(pos, 7)!;
    expect(a.length).toBe(1);
    expect(kif(pos, a.mainLine)).toBe('▲５二金');
    expect(a.unique).toBe(true);
    expect(a.leftover).toBe(0);
  });

  it('rook drop from the side, covered by horse and knight', () => {
    const pos = tsume('1k7/9/9/1N1+B5/9/9/9/9/9 b R 1');
    const a = new TsumeSolver().analyze(pos, 7)!;
    expect(kif(pos, a.mainLine)).toBe('▲９一飛');
    expect(a.unique).toBe(true);
  });

  it('3 moves: rook drop, king runs, gold drop', () => {
    const pos = tsume('8k/9/6N2/9/9/9/9/9/9 b RG 1');
    const a = new TsumeSolver().analyze(pos, 7)!;
    expect(a.length).toBe(3);
    expect(kif(pos, a.mainLine)).toBe('▲２一飛 △１二玉 ▲２三金');
    expect(a.unique).toBe(true);
    expect(a.leftover).toBe(0);
  });

  it('does not count a mate by pawn drop (打ち歩詰め)', () => {
    const pos = tsume('7nk/7p1/7S1/9/9/9/9/9/9 b P 1');
    expect(new TsumeSolver().mateLength(pos, 1)).toBeNull();
  });

  it('reports an alternative mate and leftover pieces', () => {
    // ▲２二金 mates; the pawn in hand is never needed.
    const pos = tsume('8k/6G2/7S1/9/9/9/9/9/9 b P 1');
    const s = new TsumeSolver();
    const a = s.analyze(pos, 7)!;
    expect(a.length).toBe(1);
    expect(a.leftover).toBe(1);
    expect(s.matingMoves(pos, 1).map(moveToUsi)).toContain('3b2b');
  });
});

// Plain search without a transposition table, used as a reference.
function naiveOr(pos: Position, d: number): boolean {
  if (d < 1) return false;
  for (const m of pos.checkMoves()) {
    pos.doMove(m);
    const ok = naiveAnd(pos, d - 1);
    pos.undoMove();
    if (ok) return true;
  }
  return false;
}
function naiveAnd(pos: Position, d: number): boolean {
  const replies = pos.legalMoves();
  if (replies.length === 0) return true;
  if (d < 2) return false;
  for (const m of replies) {
    pos.doMove(m);
    const ok = naiveOr(pos, d - 1);
    pos.undoMove();
    if (!ok) return false;
  }
  return true;
}

describe('TsumeSolver agrees with a plain search', () => {
  it('on 300 random positions up to 3 plies', () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    const pieces = [1, 2, 3, 4, 5, 6, 7, 9, 13, 14];
    let mates = 0;
    let checked = 0;
    while (checked < 300) {
      const pos = new Position();
      const kx = Math.floor(rnd() * 9);
      const ky = Math.floor(rnd() * 3);
      pos.board[sq(kx, ky)] = makePiece(OU, WHITE);
      for (let i = 0; i < 4; i++) {
        const x = kx + Math.floor(rnd() * 5) - 2;
        const y = ky + Math.floor(rnd() * 5) - 1;
        if (x < 0 || x > 8 || y < 0 || y > 8 || pos.board[sq(x, y)]) continue;
        const color = rnd() < 0.6 ? BLACK : WHITE;
        pos.board[sq(x, y)] = makePiece(pieces[Math.floor(rnd() * pieces.length)], color);
      }
      for (let i = 0; i < 2; i++) pos.hand[BLACK * 8 + 1 + Math.floor(rnd() * 7)]++;
      pos.refresh();
      if (validateTsume(pos)) continue;
      fillDefenderHand(pos);
      checked++;
      const s = new TsumeSolver();
      const fast = s.mateLength(pos, 3);
      const slow = naiveOr(pos.clone(), 1) ? 1 : naiveOr(pos.clone(), 3) ? 3 : null;
      expect(fast).toBe(slow);
      if (fast) mates++;
    }
    expect(mates).toBeGreaterThan(10); // make sure the sample is meaningful
  }, 120_000);
});
