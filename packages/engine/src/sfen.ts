import { Position } from './position';
import {
  BLACK,
  WHITE,
  Color,
  FU,
  GI,
  HAND_TYPES,
  HI,
  KA,
  KE,
  KI,
  KY,
  Move,
  OU,
  PIECE_TOTALS,
  PROMOTE,
  dropType,
  fileOf,
  isDrop,
  isPromotion,
  makeDrop,
  makeMove,
  makePiece,
  moveFrom,
  moveTo,
  pieceColor,
  pieceType,
  rankOf,
  sq,
  unpromote,
} from './types';

const LETTERS: Record<number, string> = { [FU]: 'P', [KY]: 'L', [KE]: 'N', [GI]: 'S', [KA]: 'B', [HI]: 'R', [KI]: 'G', [OU]: 'K' };
const FROM_LETTER: Record<string, number> = Object.fromEntries(
  Object.entries(LETTERS).map(([t, l]) => [l, Number(t)]),
);

export const INITIAL_SFEN = 'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1';

export function parseSfen(sfen: string): Position {
  const parts = sfen.trim().split(/\s+/);
  const [boardStr, sideStr = 'b', handStr = '-'] = parts;
  const pos = new Position();
  const rows = boardStr.split('/');
  if (rows.length !== 9) throw new Error(`bad sfen board: ${boardStr}`);
  rows.forEach((row, y) => {
    let x = 0;
    let promoted = false;
    for (const ch of row) {
      if (ch >= '1' && ch <= '9') {
        x += Number(ch);
      } else if (ch === '+') {
        promoted = true;
      } else {
        const t = FROM_LETTER[ch.toUpperCase()];
        if (!t) throw new Error(`bad sfen piece: ${ch}`);
        const color: Color = ch === ch.toUpperCase() ? BLACK : WHITE;
        pos.board[sq(x, y)] = makePiece(promoted ? t + PROMOTE : t, color);
        promoted = false;
        x++;
      }
    }
    if (x !== 9) throw new Error(`bad sfen row: ${row}`);
  });
  pos.side = sideStr === 'w' ? WHITE : BLACK;
  if (handStr !== '-') {
    let n = 0;
    for (const ch of handStr) {
      if (ch >= '0' && ch <= '9') {
        n = n * 10 + Number(ch);
      } else {
        const t = FROM_LETTER[ch.toUpperCase()];
        const color: Color = ch === ch.toUpperCase() ? BLACK : WHITE;
        pos.hand[color * 8 + t] += n || 1;
        n = 0;
      }
    }
  }
  pos.refresh();
  return pos;
}

export function toSfen(pos: Position, moveNumber = 1): string {
  const rows: string[] = [];
  for (let y = 0; y < 9; y++) {
    let row = '';
    let empty = 0;
    for (let x = 0; x < 9; x++) {
      const p = pos.board[sq(x, y)];
      if (!p) {
        empty++;
        continue;
      }
      if (empty) row += empty;
      empty = 0;
      const t = pieceType(p);
      const l = LETTERS[unpromote(t)];
      row += (t > OU ? '+' : '') + (pieceColor(p) === BLACK ? l : l.toLowerCase());
    }
    if (empty) row += empty;
    rows.push(row);
  }
  let hand = '';
  for (const c of [BLACK, WHITE] as Color[]) {
    for (const t of HAND_TYPES) {
      const n = pos.hand[c * 8 + t];
      if (!n) continue;
      const l = c === BLACK ? LETTERS[t] : LETTERS[t].toLowerCase();
      hand += (n > 1 ? n : '') + l;
    }
  }
  return `${rows.join('/')} ${pos.side === BLACK ? 'b' : 'w'} ${hand || '-'} ${moveNumber}`;
}

// --- USI move strings ("7g7f", "8h2b+", "P*5e") -----------------------------

const sqToUsi = (s: number): string => `${fileOf(s)}${String.fromCharCode(96 + rankOf(s))}`;
const usiToSq = (u: string): number => sq(9 - Number(u[0]), u.charCodeAt(1) - 97);

export function moveToUsi(m: Move): string {
  if (isDrop(m)) return `${LETTERS[dropType(m)]}*${sqToUsi(moveTo(m))}`;
  return `${sqToUsi(moveFrom(m))}${sqToUsi(moveTo(m))}${isPromotion(m) ? '+' : ''}`;
}

export function usiToMove(u: string): Move {
  if (u[1] === '*') return makeDrop(FROM_LETTER[u[0]], usiToSq(u.slice(2, 4)));
  return makeMove(usiToSq(u.slice(0, 2)), usiToSq(u.slice(2, 4)), u[4] === '+');
}

// --- Japanese notation ("▲２四銀打", "△同玉") -------------------------------

const KANJI: Record<number, string> = {
  1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '角', 6: '飛', 7: '金', 8: '玉',
  9: 'と', 10: '成香', 11: '成桂', 12: '成銀', 13: '馬', 14: '龍',
};
const ZEN = ['', '１', '２', '３', '４', '５', '６', '７', '８', '９'];
const KAN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

export const pieceKanji = (t: number): string => KANJI[t];

/**
 * Japanese notation for `m` played in `pos` (before the move is made).
 * `prevTo` is the destination of the previous move, for "同".
 * Kept simple: no 右/左/上/引 disambiguation; "打" is added only when a board
 * piece of the same type could also reach the square.
 */
export function moveToKanji(pos: Position, m: Move, prevTo = -1): string {
  const mark = pos.side === BLACK ? '▲' : '△';
  const to = moveTo(m);
  const where = to === prevTo ? '同' : `${ZEN[fileOf(to)]}${KAN[rankOf(to)]}`;
  if (isDrop(m)) {
    const t = dropType(m);
    const ambiguous = pos
      .legalMoves()
      .some((o) => !isDrop(o) && moveTo(o) === to && pieceType(pos.board[moveFrom(o)]) === t);
    return `${mark}${where}${KANJI[t]}${ambiguous ? '打' : ''}`;
  }
  const t = pieceType(pos.board[moveFrom(m)]);
  let suffix = '';
  if (isPromotion(m)) suffix = '成';
  else if (t <= HI && pos.legalMoves().includes(makeMove(moveFrom(m), to, true))) suffix = '不成';
  return `${mark}${where}${KANJI[t]}${suffix}`;
}

// --- Tsume helpers -----------------------------------------------------------

/**
 * Give White (the defender) every piece that is neither on the board nor in
 * Black's hand, as is the convention for tsume problems.
 */
export function fillDefenderHand(pos: Position): void {
  for (const t of [FU, KY, KE, GI, KA, HI, KI]) {
    let used = pos.hand[BLACK * 8 + t];
    for (let s = 0; s < 81; s++) {
      const p = pos.board[s];
      if (p && unpromote(pieceType(p)) === t) used++;
    }
    pos.hand[WHITE * 8 + t] = Math.max(0, PIECE_TOTALS[t] - used);
  }
  pos.refresh();
}
