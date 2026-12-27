#!/bin/bash
# Frame times, old against new: 3 alternating rounds. Let nothing else run meanwhile, no other bench page either.
#   timing.sh <workdir> <town|mansion> [kind,kind,...]     with kinds: 100 of those monsters in view instead of the scenery
# Prints ms per frame (median) per spot or kind, one number per round. OLD=<commit> compares with another commit.
set -u
HERE=$(cd "$(dirname "$0")" && pwd); W=$1; Q="map=$2&crowd=${3:-}"; mkdir -p "$W/timing"; uptime
for r in 1 2 3; do for s in old new; do "$HERE/run.sh" "$W" $s timing "$Q" && mv "$W/$s/timing.json" "$W/timing/$s$r.json" || exit 1; done; done
python3 - "$W/timing" <<'P'
import json, sys
d = {s: [json.load(open(f'{sys.argv[1]}/{s}{r}.json')) for r in (1, 2, 3)] for s in ('old', 'new')}
for s in d:
    for run in d[s]:
        if 'err' in run: sys.exit(f'{s}: {run["err"]}')
for key in d['old'][0]:
    a, b = ([run[key][0] for run in d[s]] for s in ('old', 'new'))
    print(f'{key:18} old {a}  new {b}  ', 'faster in every round' if all(q < p for p, q in zip(a, b)) else 'slower in every round' if all(q > p for p, q in zip(a, b)) else 'mixed')
P
