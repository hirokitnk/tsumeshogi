# tsumeshogi

Personal tsume-shogi (mate problem) app for iOS, built with Expo.

```
packages/engine/   Shogi rules, tsume solver, SFEN/USI/Japanese notation (TypeScript, shared)
tools/generator/   Problem generator (Node) -> app/assets/problems/*.json
app/               Expo app (not started yet)
```

## Commands

```sh
npm install
npm test                                   # engine tests (perft, rules, solver)
npx tsx tools/generator/src/generate.ts --ply 3 --count 50 --seed 1 --out out.json
```

## Tsume conventions used

- The attacker (Black) checks on every move; the defender holds every piece not on the board or in Black's hand.
- Every interposition counts as a move (no 無駄合い rule).
- The defender plays the longest resistance; among equally long replies, the one leaving the attacker the fewest hand pieces.
- A problem is kept only if: the attacker's move is the only mating move at every step of the main line (including the last),
  no hand piece is left over, no board piece can be removed without breaking this, and the start has at least
  `--min-checks` (default 3) checking moves.
- The app judges answers by comparing with the stored main line, and plays the defender's replies from it.
