import { describe, expect, it } from 'vitest';
import {
  INITIAL_SFEN,
  Position,
  moveToKanji,
  moveToUsi,
  parseSfen,
  toSfen,
  usiToMove,
} from '../src';

function perft(pos: Position, depth: number): number {
  if (depth === 0) return 1;
  let n = 0;
  for (const m of pos.legalMoves()) {
    if (depth === 1) {
      n++;
      continue;
    }
    pos.doMove(m);
    n += perft(pos, depth - 1);
    pos.undoMove();
  }
  return n;
}

const usis = (pos: Position) => pos.legalMoves().map(moveToUsi);

describe('move generation', () => {
  it('matches known perft counts from the initial position', () => {
    const pos = parseSfen(INITIAL_SFEN);
    expect(perft(pos, 1)).toBe(30);
    expect(perft(pos, 2)).toBe(900);
    expect(perft(pos, 3)).toBe(25470);
  });

  it('restores the position and hash after do/undo', () => {
    const pos = parseSfen(INITIAL_SFEN);
    const before = toSfen(pos);
    const key = pos.key();
    for (const u of ['7g7f', '3c3d', '8h2b+', '3a2b', 'B*4e']) pos.doMove(usiToMove(u));
    for (let i = 0; i < 5; i++) pos.undoMove();
    expect(toSfen(pos)).toBe(before);
    expect(pos.key()).toBe(key);
  });

  it('keeps the incremental hash equal to a fresh one', () => {
    const pos = parseSfen(INITIAL_SFEN);
    for (const u of ['7g7f', '3c3d', '8h2b+', '3a2b', 'B*4e']) pos.doMove(usiToMove(u));
    expect(pos.key()).toBe(parseSfen(toSfen(pos)).key());
  });
});

describe('special rules', () => {
  it('forbids 二歩', () => {
    const pos = parseSfen('4k4/9/9/9/9/9/4P4/9/4K4 b P 1');
    const moves = usis(pos);
    expect(moves.some((m) => m.startsWith('P*5'))).toBe(false);
    expect(moves).toContain('P*4e');
  });

  it('forbids drops and moves that leave a piece with no future move', () => {
    const pos = parseSfen('4k4/9/9/9/9/9/9/9/4K4 b NLP 1');
    const moves = usis(pos);
    expect(moves.some((m) => /^N\*\d[ab]$/.test(m))).toBe(false);
    expect(moves.some((m) => /^[LP]\*\da$/.test(m))).toBe(false);
    expect(moves).toContain('N*5c');

    const knight = parseSfen('4k4/9/9/2N6/9/9/9/9/4K4 b - 1');
    const km = usis(knight);
    expect(km).toContain('7d8b+');
    expect(km).not.toContain('7d8b'); // would be stuck on rank b
    const pawn = parseSfen('4k4/P8/9/9/9/9/9/9/4K4 b - 1');
    expect(usis(pawn)).toContain('9b9a+');
    expect(usis(pawn)).not.toContain('9b9a');
  });

  it('offers both promotion and non-promotion when optional', () => {
    const pos = parseSfen('4k4/9/9/9/9/9/9/1B7/4K4 b - 1');
    const moves = usis(pos);
    expect(moves).toContain('8h3c+');
    expect(moves).toContain('8h3c');
  });

  it('forbids 打ち歩詰め but allows a pawn drop check that is not mate', () => {
    // 1一玉, own pieces on 2一 and 2二 block the escape, 2三銀 guards 1二.
    const mate = parseSfen('7nk/7p1/7S1/9/9/9/9/9/9 b P 1');
    expect(usis(mate)).not.toContain('P*1b');
    // Without the silver the king can take the pawn, so the drop is legal.
    const notMate = parseSfen('7nk/7p1/9/9/9/9/9/9/9 b P 1');
    expect(usis(notMate)).toContain('P*1b');
  });

  it('does not let a pinned piece move off the line', () => {
    // 5九玉, 5八金, 5一飛(white): the gold may only move along the file.
    const pos = parseSfen('4r4/9/9/9/9/9/9/4G4/4K4 b - 1');
    const goldMoves = usis(pos).filter((m) => m.startsWith('5h'));
    expect(goldMoves.sort()).toEqual(['5h5g']);
  });
});

describe('notation', () => {
  it('round-trips SFEN', () => {
    const s = 'ln1g3nl/1r3kg2/p2pppsp1/2ps2p1p/1p7/2P1P1PP1/PPSP1PN1P/2G2S1R1/LN2KG2L b Bb 1';
    expect(toSfen(parseSfen(s))).toBe(s);
  });

  it('writes Japanese move names', () => {
    const pos = parseSfen(INITIAL_SFEN);
    expect(moveToKanji(pos, usiToMove('7g7f'))).toBe('▲７六歩');
    pos.doMove(usiToMove('7g7f'));
    pos.doMove(usiToMove('3c3d'));
    expect(moveToKanji(pos, usiToMove('8h2b+'))).toBe('▲２二角成');
    expect(moveToKanji(pos, usiToMove('8h2b'))).toBe('▲２二角不成');
    pos.doMove(usiToMove('8h2b+'));
    expect(moveToKanji(pos, usiToMove('3a2b'), usiToMove('8h2b+') & 127)).toBe('△同銀');
  });
});
