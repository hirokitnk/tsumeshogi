import { Position } from './position';
import {
  BLACK,
  WHITE,
  Color,
  FU,
  OU,
  PIECE_TOTALS,
  isDeadSquare,
  pieceColor,
  pieceType,
  sqX,
  sqY,
  unpromote,
} from './types';

/**
 * Checks that a tsume position (Black to move) is legal:
 * exactly one White king, Black not in a position to capture it, no 二歩,
 * no piece without a future move, and no more pieces than a full set.
 */
export function validateTsume(pos: Position): string | null {
  if (pos.side !== BLACK) return 'attacker must be to move';
  let whiteKings = 0;
  const counts: Record<number, number> = {};
  const pawnFiles: [number, number] = [0, 0];
  for (let s = 0; s < 81; s++) {
    const p = pos.board[s];
    if (!p) continue;
    const t = pieceType(p);
    const c = pieceColor(p);
    if (t === OU && c === WHITE) whiteKings++;
    const base = unpromote(t);
    counts[base] = (counts[base] ?? 0) + 1;
    if (isDeadSquare(t, c, sqY(s))) return 'piece with no future move';
    if (t === FU) {
      const bit = 1 << sqX(s);
      if (pawnFiles[c] & bit) return '二歩';
      pawnFiles[c] |= bit;
    }
  }
  if (whiteKings !== 1) return 'need exactly one defending king';
  for (const c of [BLACK, WHITE] as Color[])
    for (let t = 1; t <= 7; t++) counts[t] = (counts[t] ?? 0) + pos.hand[c * 8 + t];
  for (const [t, n] of Object.entries(counts)) if (n > PIECE_TOTALS[Number(t)]) return 'too many pieces';
  if (pos.inCheck(WHITE)) return 'defending king already in check';
  return null;
}
