// Verifies every generated problem again and writes the app's problem files.
//
//   npx tsx tools/generator/src/build.ts            # reads tools/generator/out/*.jsonl
//
// Each problem is re-solved from scratch with a fresh solver and checked
// against every quality rule, including that no piece can be removed. Any
// problem that fails is dropped and reported.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TsumeSolver, fillDefenderHand, moveToUsi, parseSfen, toSfen, usiToMove, validateTsume } from '@tsume/engine';
import type { Problem } from './generate';
import { DEFAULT_RULES, evaluate, withOnePieceRemoved } from './quality';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'out');
const appDir = join(here, '..', '..', '..', 'app', 'assets', 'problems');

export function verify(p: Problem, solver = new TsumeSolver(2_000_000)): string | null {
  const pos = parseSfen(p.sfen);
  const invalid = validateTsume(pos);
  if (invalid) return invalid;
  const filled = pos.clone();
  fillDefenderHand(filled);
  if (toSfen(filled) !== p.sfen) return 'defender hand is not the remaining pieces';
  // Replay: every stored move must be legal.
  const replay = pos.clone();
  for (const u of p.moves) {
    const m = usiToMove(u);
    if (!replay.legalMoves().includes(m)) return `illegal move ${u}`;
    replay.doMove(m);
  }
  if (replay.legalMoves().length !== 0) return 'not mate at the end';
  const v = evaluate(solver, pos, p.ply, DEFAULT_RULES);
  if (!v.ok) return v.reason;
  if (v.moves.map(moveToUsi).join(' ') !== p.moves.join(' ')) return 'main line differs';
  if (pos.checkMoves().length < DEFAULT_RULES.minChecks) return 'too few checks';
  for (const smaller of withOnePieceRemoved(pos))
    if (evaluate(solver, smaller, p.ply, DEFAULT_RULES).ok) return 'has an unneeded piece';
  return null;
}

if (process.argv[1] && process.argv[1].endsWith('build.ts')) {
  const byPly = new Map<number, Problem[]>();
  const seen = new Set<string>();
  let dropped = 0;
  for (const f of readdirSync(outDir).filter((f) => f.endsWith('.jsonl')).sort()) {
    for (const line of readFileSync(join(outDir, f), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const p = JSON.parse(line) as Problem;
      if (seen.has(p.sfen)) continue;
      seen.add(p.sfen);
      const err = verify(p);
      if (err) {
        dropped++;
        console.error(`drop ${f}: ${p.sfen} (${err})`);
        continue;
      }
      if (!byPly.has(p.ply)) byPly.set(p.ply, []);
      byPly.get(p.ply)!.push(p);
    }
  }
  mkdirSync(appDir, { recursive: true });
  for (const ply of [1, 3, 5, 7]) {
    const list = byPly.get(ply) ?? [];
    const items = list.map((p, i) => ({
      id: `${ply}-${String(i + 1).padStart(4, '0')}`,
      sfen: p.sfen,
      moves: p.moves,
      kif: p.kif,
    }));
    writeFileSync(join(appDir, `ply${ply}.json`), JSON.stringify(items));
    console.log(`${ply}手詰め: ${items.length}問`);
  }
  console.log(`dropped: ${dropped}`);
}
