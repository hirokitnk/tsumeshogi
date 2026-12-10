// Basic constants and helpers shared by the whole engine.
//
// Board squares are indexed 0..80 as idx = y * 9 + x, where
//   x = 9 - file  (x = 0 is the 9-file on the left of the diagram)
//   y = rank - 1  (y = 0 is rank 1 / "a", the top of the diagram)
// so the board array reads row by row exactly like a printed diagram.

export const BLACK = 0; // 先手 (the attacker in a tsume problem)
export const WHITE = 1; // 後手 (the defending king's side)
export type Color = 0 | 1;

// Piece types. Promoted type = base + 8 for FU..HI.
export const FU = 1;
export const KY = 2;
export const KE = 3;
export const GI = 4;
export const KA = 5;
export const HI = 6;
export const KI = 7;
export const OU = 8;
export const TO = 9;
export const NY = 10;
export const NK = 11;
export const NG = 12;
export const UM = 13;
export const RY = 14;

export const PROMOTE = 8;
export const WHITE_FLAG = 16;

/** Hand piece types, in the order they are usually listed. */
export const HAND_TYPES = [HI, KA, KI, GI, KE, KY, FU] as const;

/** Number of each piece type in a full set (both sides). */
export const PIECE_TOTALS: Record<number, number> = {
  [FU]: 18,
  [KY]: 4,
  [KE]: 4,
  [GI]: 4,
  [KA]: 2,
  [HI]: 2,
  [KI]: 4,
  [OU]: 2,
};

export const sq = (x: number, y: number): number => y * 9 + x;
export const sqX = (s: number): number => s % 9;
export const sqY = (s: number): number => (s / 9) | 0;
export const onBoard = (x: number, y: number): boolean => x >= 0 && x < 9 && y >= 0 && y < 9;

/** Square from shogi coordinates, e.g. fileRank(7, 6) is ７六. */
export const fileRank = (file: number, rank: number): number => sq(9 - file, rank - 1);
export const fileOf = (s: number): number => 9 - sqX(s);
export const rankOf = (s: number): number => sqY(s) + 1;

export const pieceType = (p: number): number => p & 15;
export const pieceColor = (p: number): Color => ((p & WHITE_FLAG) >> 4) as Color;
export const makePiece = (type: number, color: Color): number => type | (color << 4);
export const canPromoteType = (t: number): boolean => t >= FU && t <= HI;
export const unpromote = (t: number): number => (t > OU ? t - PROMOTE : t);
export const isPromoted = (t: number): boolean => t > OU;

/** True if rank y (0-based) is inside `color`'s promotion zone. */
export const inZone = (color: Color, y: number): boolean => (color === BLACK ? y <= 2 : y >= 6);

/** True if a piece of this type would have no legal move on row y. */
export function isDeadSquare(type: number, color: Color, y: number): boolean {
  const r = color === BLACK ? y : 8 - y; // distance from the far edge
  if (type === FU || type === KY) return r === 0;
  if (type === KE) return r <= 1;
  return false;
}

// Moves are packed into a single integer:
//   bits 0..6   : to square (0..80)
//   bits 7..13  : from square (0..80), or 81 + piece type for a drop
//   bit  14     : promote
export type Move = number;
export const DROP_BASE = 81;
export const makeMove = (from: number, to: number, promote = false): Move =>
  to | (from << 7) | (promote ? 1 << 14 : 0);
export const makeDrop = (type: number, to: number): Move => to | ((DROP_BASE + type) << 7);
export const moveTo = (m: Move): number => m & 127;
export const moveFrom = (m: Move): number => (m >> 7) & 127;
export const isDrop = (m: Move): boolean => ((m >> 7) & 127) >= DROP_BASE;
export const dropType = (m: Move): number => ((m >> 7) & 127) - DROP_BASE;
export const isPromotion = (m: Move): boolean => (m & (1 << 14)) !== 0;
