# tsumeshogi

Personal tsume-shogi (mate problem) app for iOS, built with Expo.

```
packages/engine/   Shogi rules, tsume solver, SFEN/USI/Japanese notation (TypeScript, shared)
tools/generator/   Problem generator (Node) -> app/assets/problems/*.json
app/               Expo app (Expo Router, react-native-svg)
```

## Commands

```sh
npm install
npm test                                   # engine tests (perft, rules, solver)
tools/generator/run.sh 3 1000 1800 200     # 4 parallel workers -> tools/generator/out/*.jsonl
npx tsx tools/generator/src/build.ts       # re-verify everything -> app/assets/problems/ply*.json
cd app && npx expo start                   # dev server
cd app && npx expo export --platform web   # static web build (used for browser checks)
```

## Shipping to TestFlight

One-time: join the Apple Developer Program, create an Expo account, then

```sh
cd app
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

EAS asks for the Apple ID and sets up certificates and the App Store Connect app (bundle id `com.hirokitnk.tsumeshogi`).
TestFlight builds expire after 90 days; run the same command again to refresh.

## Tsume conventions used

- The attacker (Black) checks on every move; the defender holds every piece not on the board or in Black's hand.
- Every interposition counts as a move (no 無駄合い rule).
- The defender plays the longest resistance; among equally long replies, the one leaving the attacker the fewest hand pieces.
- A problem is kept only if: the attacker's move is the only mating move at every step of the main line (including the last),
  no hand piece is left over, no board piece can be removed without breaking this, and the start has at least
  `--min-checks` (default 3) checking moves, and the defender drops a piece (合駒) at most once on the main line.
- The app judges answers by comparing with the stored main line, and plays the defender's replies from it.
