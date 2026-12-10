#!/usr/bin/env bash
# Generate problems for one mate length on 4 cores.
#   tools/generator/run.sh PLY TOTAL SECONDS [SEED_BASE]
# Output: tools/generator/out/ply<PLY>-seed<N>.jsonl (appended as found)
set -u
cd "$(dirname "$0")"
ply=$1; total=$2; secs=$3; base=${4:-100}
per=$(( (total + 3) / 4 ))
for i in 0 1 2 3; do
  seed=$((base + i))
  npx tsx src/generate.ts --ply "$ply" --count "$per" --seconds "$secs" --seed "$seed" \
    --out "out/ply$ply-seed$seed.jsonl" 2> "out/ply$ply-seed$seed.log" &
done
wait
echo "ply $ply: $(cat out/ply$ply-*.jsonl 2>/dev/null | wc -l) problems"
