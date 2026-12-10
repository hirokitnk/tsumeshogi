// Pure game logic for solving one problem. No React here, so it can be tested.
import {
  Move,
  Position,
  dropType,
  isDrop,
  moveFrom,
  moveTo,
  moveToKanji,
  moveToUsi,
  parseSfen,
  usiToMove,
} from '@tsume/engine';

export interface Problem {
  id: string;
  sfen: string;
  moves: string[];
  kif: string[];
}

/** Position after playing `played` from the problem's start. */
export function positionAfter(problem: Problem, played: readonly Move[]): Position {
  const pos = parseSfen(problem.sfen);
  for (const m of played) pos.doMove(m);
  return pos;
}

export function solution(problem: Problem): Move[] {
  return problem.moves.map(usiToMove);
}

export type Selection = { kind: 'square'; sq: number } | { kind: 'hand'; type: number } | null;

/** Legal moves for the current selection, grouped by destination square. */
export function movesFor(pos: Position, sel: Selection): Map<number, Move[]> {
  const out = new Map<number, Move[]>();
  if (!sel) return out;
  for (const m of pos.legalMoves()) {
    const matches =
      sel.kind === 'square'
        ? !isDrop(m) && moveFrom(m) === sel.sq
        : isDrop(m) && dropType(m) === sel.type;
    if (!matches) continue;
    const to = moveTo(m);
    out.set(to, [...(out.get(to) ?? []), m]);
  }
  return out;
}

export type Verdict =
  | { kind: 'correct'; played: Move[]; solved: boolean }
  | { kind: 'wrong'; move: Move; label: string };

/** Judge the attacker's move `m` after `played` (attacker to move). */
export function judge(problem: Problem, played: readonly Move[], m: Move): Verdict {
  const sol = solution(problem);
  if (moveToUsi(m) !== problem.moves[played.length]) {
    const pos = positionAfter(problem, played);
    const prevTo = played.length ? moveTo(played[played.length - 1]) : -1;
    return { kind: 'wrong', move: m, label: moveToKanji(pos, m, prevTo) };
  }
  const next = [...played, m];
  return { kind: 'correct', played: next, solved: next.length === sol.length };
}

/** The defender's scripted reply after the attacker's correct move. */
export function defenderReply(problem: Problem, played: readonly Move[]): Move[] {
  const sol = solution(problem);
  if (played.length % 2 === 0 || played.length >= sol.length) return [...played];
  return [...played, sol[played.length]];
}
