// Tsume problem generator.
//
//   npx tsx tools/generator/src/generate.ts --ply 3 --count 50 --seed 1 --out out.json
//
// Pipeline for each random candidate:
//   1. random position around a defending king, legal for a tsume problem
//   2. exact mate length must equal --ply
//   3. greedy removal of pieces that are not needed (condition 3)
//   4. main line must be unique (condition 1) and use every hand piece (condition 2)
//   5. at least --min-checks checking moves at the start (condition 4)
import { appendFileSync } from 'node:fs';
import { DEFAULT_RULES, Rules, evaluate, withOnePieceRemoved } from './quality';
import {
  BLACK,
  FU,
  GI,
  HI,
  KA,
  KE,
  KI,
  KY,
  NG,
  NK,
  OU,
  Position,
  RY,
  TO,
  TsumeSolver,
  UM,
  WHITE,
  fillDefenderHand,
  makePiece,
  moveTo,
  moveToKanji,
  moveToUsi,
  onBoard,
  sq,

  toSfen,
  validateTsume,
} from '@tsume/engine';

export interface Problem {
  id?: string;
  sfen: string;
  ply: number;
  moves: string[];
  kif: string[];
  checks: number;
}

// --- random helpers ----------------------------------------------------------

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
const pick = <T>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
const int = (r: Rand, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1));

// Weighted piece pools (repetition = weight).
const ATTACK_BOARD = [FU, FU, KY, KE, KE, GI, GI, KI, KI, KA, HI, TO, NG, UM, RY, RY];
const DEFEND_BOARD = [FU, FU, FU, KY, KE, KE, GI, GI, KI, KI, KI, KA, HI, TO, NK];
const ATTACK_HAND = [FU, KY, KE, KE, GI, GI, GI, KI, KI, KI, KA, KA, HI, HI];

function randomNear(r: Rand, kx: number, ky: number, radius: number, pos: Position): number {
  for (let tries = 0; tries < 20; tries++) {
    const x = kx + int(r, -radius, radius);
    const y = ky + int(r, -radius + 1, radius + 1); // bias toward the attacker's side
    if (!onBoard(x, y)) continue;
    const s = sq(x, y);
    if (!pos.board[s]) return s;
  }
  return -1;
}

function randomPosition(r: Rand, ply: number): Position | null {
  const pos = new Position();
  const kx = int(r, 0, 8);
  const ky = r() < 0.6 ? 0 : int(r, 1, 2);
  pos.board[sq(kx, ky)] = makePiece(OU, WHITE);
  const nDef = int(r, 0, ply <= 1 ? 2 : 3);
  const nAtk = int(r, 1, ply <= 3 ? 2 : 3);
  const nHand = int(r, 1, ply <= 1 ? 2 : 3);
  for (let i = 0; i < nDef; i++) {
    const s = randomNear(r, kx, ky, 2, pos);
    if (s >= 0) pos.board[s] = makePiece(pick(r, DEFEND_BOARD), WHITE);
  }
  for (let i = 0; i < nAtk; i++) {
    const s = randomNear(r, kx, ky, 3, pos);
    if (s >= 0) pos.board[s] = makePiece(pick(r, ATTACK_BOARD), BLACK);
  }
  for (let i = 0; i < nHand; i++) pos.hand[BLACK * 8 + pick(r, ATTACK_HAND)]++;
  pos.side = BLACK;
  pos.refresh();
  if (validateTsume(pos)) return null;
  fillDefenderHand(pos);
  return pos;
}

// --- checks -------------------------------------------------------------------

/** Remove pieces that are not needed, as long as the problem stays valid. */
function minimize(solver: TsumeSolver, pos: Position, ply: number, rules: Rules): Position {
  let cur = pos;
  let changed = true;
  while (changed) {
    changed = false;
    for (const next of withOnePieceRemoved(cur)) {
      if (evaluate(solver, next, ply, rules).ok) {
        cur = next;
        changed = true;
        break;
      }
    }
  }
  return cur;
}

function toProblem(pos: Position, ply: number, moves: number[], checks: number): Problem {
  const p = pos.clone();
  const kif: string[] = [];
  let prev = -1;
  for (const m of moves) {
    kif.push(moveToKanji(p, m, prev));
    prev = moveTo(m);
    p.doMove(m);
  }
  const sfen = toSfen(pos);
  return { sfen, ply, moves: moves.map(moveToUsi), kif, checks };
}

export function generate(opts: {
  ply: number;
  count: number;
  seed: number;
  rules: Rules;
  maxSeconds: number;
  onProblem: (p: Problem, stats: string) => void;
}): number {
  const r = mulberry(opts.seed);
  const solver = new TsumeSolver(opts.ply <= 3 ? 200_000 : 1_000_000);
  const seen = new Set<string>();
  const start = Date.now();
  let tried = 0;
  while (seen.size < opts.count && Date.now() - start < opts.maxSeconds * 1000) {
    tried++;
    const pos = randomPosition(r, opts.ply);
    if (!pos) continue;
    if (!evaluate(solver, pos, opts.ply, opts.rules).ok) continue;
    const min = minimize(solver, pos, opts.ply, opts.rules);
    const v = evaluate(solver, min, opts.ply, opts.rules);
    if (!v.ok) continue;
    const checks = min.checkMoves().length;
    if (checks < opts.rules.minChecks) continue;
    const prob = toProblem(min, opts.ply, v.moves, checks);
    if (seen.has(prob.sfen)) continue;
    seen.add(prob.sfen);
    opts.onProblem(prob, `#${seen.size} (tried ${tried}, ${((Date.now() - start) / 1000).toFixed(1)}s)`);
  }
  return seen.size;
}

// --- CLI ----------------------------------------------------------------------
// Each problem is appended to --out as one JSON line as soon as it is found,
// so a long run can be stopped at any time without losing work.

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
}

if (process.argv[1] && process.argv[1].endsWith('generate.ts')) {
  const outPath = arg('out', '');
  generate({
    ply: Number(arg('ply', '3')),
    count: Number(arg('count', '20')),
    seed: Number(arg('seed', '1')),
    rules: {
      minChecks: Number(arg('min-checks', String(DEFAULT_RULES.minChecks))),
      maxInterpositions: Number(arg('max-interpositions', String(DEFAULT_RULES.maxInterpositions))),
    },
    maxSeconds: Number(arg('seconds', '600')),
    onProblem: (p, stats) => {
      console.error(`${stats} ${p.sfen}  ${p.kif.join(' ')}`);
      if (outPath) appendFileSync(outPath, JSON.stringify(p) + '\n');
      else console.log(JSON.stringify(p));
    },
  });
}
