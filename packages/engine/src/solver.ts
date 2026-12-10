import { Position } from './position';
import { Move } from './types';

/** Thrown when a search exceeds its node budget. */
export class NodeLimitExceeded extends Error {
  constructor() {
    super('node limit exceeded');
  }
}

interface Entry {
  /** Smallest depth at which the node is known to be proven (mate). */
  proven: number;
  /** Largest depth at which the node is known to be disproven. */
  disproven: number;
}

export interface Analysis {
  /** Exact mate length in plies (odd). */
  length: number;
  /** Main line: the attacker's moves and the defender's longest resistance. */
  mainLine: Move[];
  /** True if every attacker move on the main line is the only mating move. */
  unique: boolean;
  /** Ply index (0-based) of the first attacker move with an alternative, or -1. */
  firstAlternativeAt: number;
  /** Pieces left in the attacker's hand at the end of the main line. */
  leftover: number;
}

/**
 * Depth-limited AND/OR search for short tsume problems.
 *
 * Conventions (see the design notes in README):
 *  - The attacker (side to move at the root) must give check on every move.
 *  - Every interposition counts as a real move (no 無駄合い rule).
 *  - The defender plays the longest resistance; among equally long replies,
 *    the one that leaves the attacker with the fewest hand pieces.
 */
export class TsumeSolver {
  private tt = new Map<number, Entry>();
  nodes = 0;

  constructor(private maxNodes = 2_000_000) {}

  reset(): void {
    this.tt.clear();
    this.nodes = 0;
  }

  private tick(): void {
    if (++this.nodes > this.maxNodes) throw new NodeLimitExceeded();
  }

  private lookup(key: number): Entry {
    let e = this.tt.get(key);
    if (!e) {
      e = { proven: Infinity, disproven: -1 };
      this.tt.set(key, e);
    }
    return e;
  }

  /** Attacker to move: can it mate within `depth` plies (depth odd >= 1)? */
  orMate(pos: Position, depth: number): boolean {
    if (depth < 1) return false;
    const e = this.lookup(pos.key());
    if (e.proven <= depth) return true;
    if (e.disproven >= depth) return false;
    this.tick();
    for (const m of pos.checkMoves()) {
      pos.doMove(m);
      const ok = this.andMate(pos, depth - 1);
      pos.undoMove();
      if (ok) {
        e.proven = Math.min(e.proven, depth);
        return true;
      }
    }
    e.disproven = Math.max(e.disproven, depth);
    return false;
  }

  /** Defender to move (in check): is it mated within `depth` more plies? */
  andMate(pos: Position, depth: number): boolean {
    const e = this.lookup(pos.key());
    if (e.proven <= depth) return true;
    if (e.disproven >= depth) return false;
    this.tick();
    const replies = pos.legalMoves();
    let ok = true;
    if (replies.length === 0) ok = true;
    else if (depth < 2) ok = false;
    else {
      for (const m of replies) {
        pos.doMove(m);
        const r = this.orMate(pos, depth - 1);
        pos.undoMove();
        if (!r) {
          ok = false;
          break;
        }
      }
    }
    if (ok) e.proven = Math.min(e.proven, depth);
    else e.disproven = Math.max(e.disproven, depth);
    return ok;
  }

  /** Exact mate length (odd plies) up to maxPly, or null if none. */
  mateLength(pos: Position, maxPly: number): number | null {
    for (let d = 1; d <= maxPly; d += 2) if (this.orMate(pos, d)) return d;
    return null;
  }

  /** Attacker moves that mate within `depth` plies. */
  matingMoves(pos: Position, depth: number, stopAfter = Infinity): Move[] {
    const out: Move[] = [];
    for (const m of pos.checkMoves()) {
      pos.doMove(m);
      const ok = this.andMate(pos, depth - 1);
      pos.undoMove();
      if (ok) {
        out.push(m);
        if (out.length >= stopAfter) break;
      }
    }
    return out;
  }

  /** Length of the mate after the defender's reply (attacker to move). */
  private remaining(pos: Position, max: number): number {
    for (let d = 1; d <= max; d += 2) if (this.orMate(pos, d)) return d;
    throw new Error('reply escapes a proven mate');
  }

  /**
   * Full analysis: exact length, main line, uniqueness and leftover pieces.
   * Returns null if there is no mate within maxPly.
   */
  analyze(root: Position, maxPly: number): Analysis | null {
    const length = this.mateLength(root, maxPly);
    if (length === null) return null;
    const pos = root.clone();
    const line = this.followLine(pos, length);
    return { length, ...line };
  }

  private followLine(
    pos: Position,
    length: number,
  ): Omit<Analysis, 'length'> {
    const attacker = pos.side;
    const mainLine: Move[] = [];
    let unique = true;
    let firstAlternativeAt = -1;
    let r = length;
    let played = 0;
    for (;;) {
      const mates = this.matingMoves(pos, r, 2);
      if (mates.length === 0) throw new Error('lost the mate');
      if (mates.length > 1 && unique) {
        unique = false;
        firstAlternativeAt = mainLine.length;
      }
      pos.doMove(mates[0]);
      mainLine.push(mates[0]);
      played++;
      r--;
      const replies = pos.legalMoves();
      if (replies.length === 0) break;
      // Longest resistance.
      let best = -1;
      let candidates: Move[] = [];
      for (const m of replies) {
        pos.doMove(m);
        const len = this.remaining(pos, r - 1);
        pos.undoMove();
        if (len > best) {
          best = len;
          candidates = [m];
        } else if (len === best) candidates.push(m);
      }
      let chosen = candidates[0];
      if (candidates.length > 1) {
        // Tie-break: fewest attacker pieces left in hand at the end.
        let fewest = Infinity;
        for (const m of candidates) {
          const p = pos.clone();
          p.doMove(m);
          const sub = this.followLine(p, best);
          if (sub.leftover < fewest) {
            fewest = sub.leftover;
            chosen = m;
          }
        }
      }
      pos.doMove(chosen);
      mainLine.push(chosen);
      played++;
      r = best;
    }
    const leftover = pos.handTotal(attacker);
    for (let i = 0; i < played; i++) pos.undoMove();
    return { mainLine, unique, firstAlternativeAt, leftover };
  }
}
