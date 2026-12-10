// Quality rules shared by the generator and the verifier.
import {
  NodeLimitExceeded,
  OU,
  Position,
  TsumeSolver,
  WHITE,
  fillDefenderHand,
  isDrop,
  pieceColor,
  pieceType,
  validateTsume,
} from '@tsume/engine';

export interface Rules {
  /** Minimum number of checking moves in the starting position. */
  minChecks: number;
  /** Maximum number of defender drops (合駒) on the main line. */
  maxInterpositions: number;
}

export const DEFAULT_RULES: Rules = { minChecks: 3, maxInterpositions: 1 };

export type Verdict = { ok: true; moves: number[] } | { ok: false; reason: string };

/** Exact length, unique main line, no leftover, few interpositions. */
export function evaluate(solver: TsumeSolver, pos: Position, ply: number, rules: Rules): Verdict {
  solver.reset();
  try {
    const len = solver.mateLength(pos, ply);
    if (len !== ply) return { ok: false, reason: `length ${len}` };
    const a = solver.analyze(pos, ply);
    if (!a) return { ok: false, reason: 'no mate' };
    if (!a.unique) return { ok: false, reason: 'alternative mate' };
    if (a.leftover !== 0) return { ok: false, reason: 'pieces left over' };
    const drops = a.mainLine.filter((m, i) => i % 2 === 1 && isDrop(m)).length;
    if (drops > rules.maxInterpositions) return { ok: false, reason: 'too many interpositions' };
    return { ok: true, moves: a.mainLine };
  } catch (e) {
    if (e instanceof NodeLimitExceeded) return { ok: false, reason: 'node limit' };
    throw e;
  }
}

/** Positions with one board piece (not the defending king) removed. */
export function* withOnePieceRemoved(pos: Position): Generator<Position> {
  for (let s = 0; s < 81; s++) {
    const p = pos.board[s];
    if (!p || (pieceType(p) === OU && pieceColor(p) === WHITE)) continue;
    const next = pos.clone();
    next.board[s] = 0;
    next.refresh();
    if (validateTsume(next)) continue;
    fillDefenderHand(next);
    yield next;
  }
}
