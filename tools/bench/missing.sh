#!/bin/bash
# The live game with one Blender file missing at a time: every map, monster, gun, item and ability is used, and only the
# one warning may appear. About 1 minute, in three lanes; prints one line per file.
#   missing.sh <workdir> [assets/props/town.glb ...]     (default: every file)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../.." && pwd); mkdir -p "$1"; W=$(cd "$1" && pwd)/missing; shift
case $W/ in "$REPO"/*) echo "use a workdir outside the repo"; exit 2;; esac
[ $# -gt 0 ] || set -- $(cd "$REPO" && ls assets/monsters/*.glb assets/props/*.glb assets/characters/hero-*.glb)
rm -rf "$W/res"; mkdir -p "$W/res"
lane() { L=$1; PORT=$2; shift 2; D=$W/$L; rm -rf "$D"; mkdir -p "$D"
  for f in src vendor style.css; do ln -s "$REPO/$f" "$D/$f"; done; cp "$HERE/pages/missing.js" "$D/_missing.js"
  sed 's#</body>#<script type="module" src="_missing.js"></script></body>#' "$REPO/index.html" > "$D/_missing.html"
  cd "$D"; python3 "$HERE/server.py" $PORT & SP=$!
  for m in "$@"; do rm -rf assets missing.json; mkdir -p assets/monsters assets/props assets/characters; ln -s "$REPO/assets/icon" assets/icon; ln -s "$REPO/assets/hud" assets/hud
    for f in "$REPO"/assets/monsters/* "$REPO"/assets/props/* "$REPO"/assets/characters/*; do r=${f#"$REPO"/}; [ "$r" = "$m" ] || ln -s "$f" "$r"; done
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir="$W/profile-$L" --window-size=960,600 "http://127.0.0.1:$PORT/_missing.html?debug&local" >/dev/null 2>&1 & CP=$!
    for i in $(seq 1 240); do sleep .25; [ -s missing.json ] && break; done; kill $CP; wait $CP 2>/dev/null
    [ -s missing.json ] && cp missing.json "$W/res/$(echo "$m" | tr / _).json"; done
  kill $SP; }
a=(nothing) b=() c=(); i=0
for f in "$@"; do case $((i++ % 3)) in 0) b+=("$f");; 1) c+=("$f");; 2) a+=("$f");; esac; done
lane a 8131 "${a[@]}" & [ ${#b[@]} -gt 0 ] && lane b 8132 "${b[@]}" & [ ${#c[@]} -gt 0 ] && lane c 8133 "${c[@]}" & wait
python3 - "$W/res" nothing "$@" <<'P'
import json, os, sys
whole = None
for f in sys.argv[2:]:
    path = f'{sys.argv[1]}/{f.replace("/", "_")}.json'
    if not os.path.exists(path): print('LOOK ', f, 'no result'); continue
    d = json.load(open(path)); whole = whole or d
    bad = [e for e in d['errors'] if 'No sculpted' not in e]; warned = len(d['errors']) - len(bad)
    same = all(d.get(k) == whole.get(k) for k in ('town', 'mansion', 'open', 'did'))
    print(' ok  ' if not bad and same and not d.get('gl') and warned == (f != 'nothing') else 'LOOK ', f, f'{warned} warning,', 'collision the same,' if same else 'COLLISION OR MONSTERS DIFFER,', bad[:3] or 'no errors')
P
