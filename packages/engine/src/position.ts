import {
  BLACK,
  WHITE,
  Color,
  FU,
  KE,
  OU,
  PROMOTE,
  Move,
  canPromoteType,
  dropType,
  inZone,
  isDeadSquare,
  isDrop,
  isPromotion,
  makeDrop,
  makeMove,
  makePiece,
  moveFrom,
  moveTo,
  onBoard,
  pieceColor,
  pieceType,
  sqX,
  sqY,
  unpromote,
} from './types';

// ---------------------------------------------------------------------------
// Movement tables
// ---------------------------------------------------------------------------

// The eight directions as (dx, dy) seen from Black (Black moves toward y = 0).
const DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];
const GOLD = [0, 1, 2, 3, 4, 6];
const SILVER = [0, 1, 2, 5, 7];
const ALL = [0, 1, 2, 3, 4, 5, 6, 7];
const ORTH = [1, 3, 4, 6];
const DIAG = [0, 2, 5, 7];

// step[type] / slide[type]: direction indices from Black's point of view.
const STEP: number[][] = [];
const SLIDE: number[][] = [];
for (let t = 0; t <= 14; t++) {
  STEP[t] = [];
  SLIDE[t] = [];
}
STEP[1] = [1]; // FU
SLIDE[2] = [1]; // KY
STEP[4] = SILVER; // GI
SLIDE[5] = DIAG; // KA
SLIDE[6] = ORTH; // HI
STEP[7] = GOLD; // KI
STEP[8] = ALL; // OU
STEP[9] = GOLD; // TO
STEP[10] = GOLD; // NY
STEP[11] = GOLD; // NK
STEP[12] = GOLD; // NG
STEP[13] = ORTH; // UM
SLIDE[13] = DIAG;
STEP[14] = DIAG; // RY
SLIDE[14] = ORTH;

/** Direction index rotated 180 degrees (used for White pieces). */
const flipDir = (d: number): number => 7 - d;

// attackStep[pieceCode][d] = piece standing at S attacks S + DIRS[d] by one step
// attackSlide[pieceCode][d] = piece slides along DIRS[d]
const attackStep: boolean[][] = [];
const attackSlide: boolean[][] = [];
for (let pc = 0; pc < 32; pc++) {
  attackStep[pc] = new Array(8).fill(false);
  attackSlide[pc] = new Array(8).fill(false);
  const t = pc & 15;
  if (t < 1 || t > 14) continue;
  const white = (pc & 16) !== 0;
  for (const d of STEP[t]) attackStep[pc][white ? flipDir(d) : d] = true;
  for (const d of SLIDE[t]) attackSlide[pc][white ? flipDir(d) : d] = true;
}

// ---------------------------------------------------------------------------
// Zobrist hashing (two independent 32-bit halves -> one 53-bit number)
// ---------------------------------------------------------------------------

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}
const r = rng(20261210);
const ZB1 = new Uint32Array(32 * 81);
const ZB2 = new Uint32Array(32 * 81);
const ZH1 = new Uint32Array(2 * 8 * 19);
const ZH2 = new Uint32Array(2 * 8 * 19);
for (let i = 0; i < ZB1.length; i++) {
  ZB1[i] = r();
  ZB2[i] = r();
}
for (let i = 0; i < ZH1.length; i++) {
  ZH1[i] = r();
  ZH2[i] = r();
}
const ZSIDE1 = r();
const ZSIDE2 = r();
const handIdx = (c: Color, t: number, n: number): number => (c * 8 + t) * 19 + n;

// ---------------------------------------------------------------------------
// Position
// ---------------------------------------------------------------------------

interface Undo {
  move: Move;
  captured: number;
  h1: number;
  h2: number;
}

export class Position {
  board = new Int8Array(81);
  /** hand[color * 8 + type] = count, for types FU..KI (1..7). */
  hand = new Int8Array(16);
  side: Color = BLACK;
  king: [number, number] = [-1, -1];
  h1 = 0;
  h2 = 0;
  private undo: Undo[] = [];

  clone(): Position {
    const p = new Position();
    p.board.set(this.board);
    p.hand.set(this.hand);
    p.side = this.side;
    p.king = [this.king[0], this.king[1]];
    p.h1 = this.h1;
    p.h2 = this.h2;
    return p;
  }

  handCount(c: Color, t: number): number {
    return this.hand[c * 8 + t];
  }

  /** Recompute king squares and hash from scratch after a direct edit. */
  refresh(): void {
    this.king = [-1, -1];
    let h1 = 0;
    let h2 = 0;
    for (let s = 0; s < 81; s++) {
      const p = this.board[s];
      if (!p) continue;
      if (pieceType(p) === OU) this.king[pieceColor(p)] = s;
      h1 ^= ZB1[p * 81 + s];
      h2 ^= ZB2[p * 81 + s];
    }
    for (let c = 0; c < 2; c++)
      for (let t = 1; t <= 7; t++) {
        const n = this.hand[c * 8 + t];
        h1 ^= ZH1[handIdx(c as Color, t, n)];
        h2 ^= ZH2[handIdx(c as Color, t, n)];
      }
    if (this.side === WHITE) {
      h1 ^= ZSIDE1;
      h2 ^= ZSIDE2;
    }
    this.h1 = h1 >>> 0;
    this.h2 = h2 >>> 0;
  }

  /** 53-bit hash usable as a Map key. */
  key(): number {
    return (this.h1 >>> 0) * 2097152 + (this.h2 & 0x1fffff);
  }

  private toggleBoard(p: number, s: number): void {
    this.h1 ^= ZB1[p * 81 + s];
    this.h2 ^= ZB2[p * 81 + s];
  }

  private setHand(c: Color, t: number, n: number): void {
    const i = c * 8 + t;
    const old = this.hand[i];
    this.h1 ^= ZH1[handIdx(c, t, old)] ^ ZH1[handIdx(c, t, n)];
    this.h2 ^= ZH2[handIdx(c, t, old)] ^ ZH2[handIdx(c, t, n)];
    this.hand[i] = n;
  }

  doMove(m: Move): void {
    const us = this.side;
    const to = moveTo(m);
    const captured = this.board[to];
    this.undo.push({ move: m, captured, h1: this.h1, h2: this.h2 });
    if (isDrop(m)) {
      const t = dropType(m);
      const pc = makePiece(t, us);
      this.setHand(us, t, this.hand[us * 8 + t] - 1);
      this.board[to] = pc;
      this.toggleBoard(pc, to);
    } else {
      const from = moveFrom(m);
      const pc = this.board[from];
      this.toggleBoard(pc, from);
      this.board[from] = 0;
      if (captured) {
        this.toggleBoard(captured, to);
        const ct = unpromote(pieceType(captured));
        this.setHand(us, ct, this.hand[us * 8 + ct] + 1);
        if (ct === OU) this.king[1 - us] = -1;
      }
      const npc = isPromotion(m) ? pc + PROMOTE : pc;
      this.board[to] = npc;
      this.toggleBoard(npc, to);
      if (pieceType(pc) === OU) this.king[us] = to;
    }
    this.side = (1 - us) as Color;
    this.h1 = (this.h1 ^ ZSIDE1) >>> 0;
    this.h2 = (this.h2 ^ ZSIDE2) >>> 0;
  }

  undoMove(): void {
    const u = this.undo.pop();
    if (!u) throw new Error('nothing to undo');
    const m = u.move;
    this.side = (1 - this.side) as Color;
    const us = this.side;
    const to = moveTo(m);
    if (isDrop(m)) {
      const t = dropType(m);
      this.board[to] = 0;
      this.hand[us * 8 + t]++;
    } else {
      const from = moveFrom(m);
      const npc = this.board[to];
      const pc = isPromotion(m) ? npc - PROMOTE : npc;
      this.board[from] = pc;
      this.board[to] = u.captured;
      if (u.captured) {
        const ct = unpromote(pieceType(u.captured));
        this.hand[us * 8 + ct]--;
        if (ct === OU) this.king[1 - us] = to;
      }
      if (pieceType(pc) === OU) this.king[us] = from;
    }
    this.h1 = u.h1;
    this.h2 = u.h2;
  }

  // -------------------------------------------------------------------------
  // Attacks
  // -------------------------------------------------------------------------

  /** Is square s attacked by any piece of color `by`? */
  isAttacked(s: number, by: Color): boolean {
    const x = sqX(s);
    const y = sqY(s);
    const b = this.board;
    for (let d = 0; d < 8; d++) {
      // Look from s in direction d; an attacker found there must move in the
      // opposite direction (7 - d) to reach s.
      const dx = DIRS[d][0];
      const dy = DIRS[d][1];
      const back = 7 - d;
      let cx = x + dx;
      let cy = y + dy;
      let dist = 1;
      while (onBoard(cx, cy)) {
        const p = b[cy * 9 + cx];
        if (p) {
          if (pieceColor(p) === by) {
            if (dist === 1 && attackStep[p][back]) return true;
            if (attackSlide[p][back]) return true;
          }
          break;
        }
        cx += dx;
        cy += dy;
        dist++;
      }
    }
    // Knights: a knight of color `by` at (x±1, y - 2*fwd) attacks s.
    const ky = by === BLACK ? y + 2 : y - 2;
    if (ky >= 0 && ky < 9) {
      const kn = makePiece(KE, by);
      if (x > 0 && b[ky * 9 + x - 1] === kn) return true;
      if (x < 8 && b[ky * 9 + x + 1] === kn) return true;
    }
    return false;
  }

  inCheck(c: Color = this.side): boolean {
    const k = this.king[c];
    return k >= 0 && this.isAttacked(k, (1 - c) as Color);
  }

  // -------------------------------------------------------------------------
  // Move generation
  // -------------------------------------------------------------------------

  /** Pseudo-legal moves (may leave own king in check; no 打ち歩詰め test). */
  pseudoMoves(out: Move[] = []): Move[] {
    const us = this.side;
    const b = this.board;
    for (let s = 0; s < 81; s++) {
      const pc = b[s];
      if (!pc || pieceColor(pc) !== us) continue;
      const t = pieceType(pc);
      const x = sqX(s);
      const y = sqY(s);
      const add = (to: number): void => {
        const ty = sqY(to);
        if (canPromoteType(t) && (inZone(us, y) || inZone(us, ty))) {
          out.push(makeMove(s, to, true));
          if (!isDeadSquare(t, us, ty)) out.push(makeMove(s, to, false));
        } else {
          out.push(makeMove(s, to, false));
        }
      };
      for (let d = 0; d < 8; d++) {
        const step = attackStep[pc][d];
        const slide = attackSlide[pc][d];
        if (!step && !slide) continue;
        const dx = DIRS[d][0];
        const dy = DIRS[d][1];
        let cx = x + dx;
        let cy = y + dy;
        while (onBoard(cx, cy)) {
          const to = cy * 9 + cx;
          const q = b[to];
          if (q && pieceColor(q) === us) break;
          add(to);
          if (q || !slide) break;
          cx += dx;
          cy += dy;
        }
      }
      if (t === KE) {
        const ny = us === BLACK ? y - 2 : y + 2;
        if (ny >= 0 && ny < 9) {
          for (const nx of [x - 1, x + 1]) {
            if (nx < 0 || nx > 8) continue;
            const to = ny * 9 + nx;
            const q = b[to];
            if (q && pieceColor(q) === us) continue;
            add(to);
          }
        }
      }
    }
    // Drops
    let pawnFiles = 0;
    const ownPawn = makePiece(FU, us);
    for (let s = 0; s < 81; s++) if (b[s] === ownPawn) pawnFiles |= 1 << sqX(s);
    for (let t = 1; t <= 7; t++) {
      if (!this.hand[us * 8 + t]) continue;
      for (let s = 0; s < 81; s++) {
        if (b[s]) continue;
        const y = sqY(s);
        if (isDeadSquare(t, us, y)) continue;
        if (t === FU && pawnFiles & (1 << sqX(s))) continue; // 二歩
        out.push(makeDrop(t, s));
      }
    }
    return out;
  }

  /** Is the side to move checkmated or stalemated (no legal move at all)? */
  hasLegalMove(): boolean {
    const moves = this.pseudoMoves();
    const us = this.side;
    for (const m of moves) {
      this.doMove(m);
      const ok = !this.inCheck(us);
      this.undoMove();
      // A drop can never answer a check by an adjacent pawn, so ignoring the
      // 打ち歩詰め rule here cannot change the result when it matters.
      if (ok) return true;
    }
    return false;
  }

  /** Is move m (pseudo-legal for the side to move) actually legal? */
  isLegal(m: Move): boolean {
    const us = this.side;
    this.doMove(m);
    let ok = !this.inCheck(us);
    if (ok && isDrop(m) && dropType(m) === FU) {
      // 打ち歩詰め: a pawn drop that checkmates is illegal.
      const them = (1 - us) as Color;
      const k = this.king[them];
      const to = moveTo(m);
      const front = us === BLACK ? to - 9 : to + 9;
      if (k === front && !this.hasLegalMove()) ok = false;
    }
    this.undoMove();
    return ok;
  }

  legalMoves(): Move[] {
    return this.pseudoMoves().filter((m) => this.isLegal(m));
  }

  /** Legal moves that give check to the opponent. */
  checkMoves(): Move[] {
    const us = this.side;
    const them = (1 - us) as Color;
    const out: Move[] = [];
    for (const m of this.pseudoMoves()) {
      this.doMove(m);
      const gives = this.inCheck(them) && !this.inCheck(us);
      this.undoMove();
      if (gives && this.isLegal(m)) out.push(m);
    }
    return out;
  }

  /** Total number of pieces in `c`'s hand. */
  handTotal(c: Color): number {
    let n = 0;
    for (let t = 1; t <= 7; t++) n += this.hand[c * 8 + t];
    return n;
  }
}
