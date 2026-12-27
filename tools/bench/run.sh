#!/bin/bash
# One test page on one side of the comparison, in headless Chrome.
#   run.sh <workdir> <old|new|miss> <page> [query]     e.g. run.sh $W new tour 'map=mansion'
# old = the game before the Blender art (commit 9f872fc), or any commit you name: OLD=HEAD run.sh $W old tour
# new = the live working copy; miss = the live code without the Blender files.
# Use a workdir outside the repo. Results: <workdir>/<side>/<page>.json and *.png. Pages: tools/bench/pages, each explained at its top.
# Whatever lies in <workdir>/build can be reached by the pages as build/... (see tools/blender/run.py).
set -u
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../.." && pwd); SIDE=$2; PAGE=$3; QUERY=${4:-}
mkdir -p "$1"; W=$(cd "$1" && pwd); D=$W/$SIDE
case $W/ in "$REPO"/*) echo "use a workdir outside the repo"; exit 2;; esac
[ -f "$HERE/pages/$PAGE.js" ] || { echo "no page called $PAGE"; exit 2; }
case $SIDE in old) PORT=8121;; new) PORT=8122;; miss) PORT=8123;; *) echo "side must be old, new or miss"; exit 2;; esac
nc -z 127.0.0.1 $PORT 2>/dev/null && { echo "port $PORT is in use: is another run of the side '$SIDE' still going?"; exit 3; }
mkdir -p "$D"
case $SIDE in
  old) C=$(git -C "$REPO" rev-parse "${OLD:-9f872fc}") || exit 2
    if [ "$(cat "$D/.commit" 2>/dev/null)" != "$C" ]; then
      [ -f "$D/.commit" ] || [ -z "$(ls -A "$D")" ] || { echo "$D is not empty and not made by this script: choose another workdir"; exit 2; }
      rm -rf "$D"; mkdir -p "$D"; git -C "$REPO" archive "$C" | tar -x -C "$D"; echo "$C" > "$D/.commit"; fi;;
  new) for f in assets src vendor style.css; do ln -sfn "$REPO/$f" "$D/$f"; done; cp "$REPO/index.html" "$D/index.html";;
  miss) mkdir -p "$D/assets/characters"; for f in src vendor style.css; do ln -sfn "$REPO/$f" "$D/$f"; done
    for f in "$REPO"/assets/characters/*; do case $f in */hero-*) ;; *) ln -sfn "$f" "$D/assets/characters/${f##*/}";; esac; done
    ln -sfn "$REPO/assets/icon" "$D/assets/icon"; cp "$REPO/index.html" "$D/index.html";;
esac
ln -sfn "$W/build" "$D/build"
cp "$HERE/pages/$PAGE.js" "$D/_$PAGE.js"
sed "s#</body>#<script type=\"module\" src=\"_$PAGE.js\"></script></body>#" "$D/index.html" > "$D/_$PAGE.html"
cd "$D"; rm -f "$PAGE.json"
python3 "$HERE/server.py" $PORT & SP=$!
sleep .3
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir="$W/profile-$SIDE" --window-size=1920,1080 "http://127.0.0.1:$PORT/_$PAGE.html?debug&tag=$SIDE&$QUERY" >/dev/null 2>&1 & CP=$!
for i in $(seq 1 $((${WAIT:-60} * 4))); do sleep .25; [ -s "$PAGE.json" ] && break; done
sleep .3; kill $CP $SP 2>/dev/null; wait 2>/dev/null
[ -s "$PAGE.json" ] || { echo "no result from $SIDE/$PAGE after ${WAIT:-60} s (longer: WAIT=150 run.sh ...)"; exit 1; }
