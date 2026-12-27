#!/bin/bash
# Old-against-new tests in headless Chrome.
#   run.sh <workdir> <old|new|miss> <page> [query]     e.g. run.sh $W new tour 'map=mansion'
# old = the game before the graphics upgrade (commit 9f872fc); new = the live working copy; miss = live code without the Blender files.
# Use a workdir outside the repo. Results: <workdir>/<side>/<page>.json and *.png. Pages: tools/bench/pages.
set -u
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../.." && pwd); W=$1; SIDE=$2; PAGE=$3; QUERY=${4:-}
D=$W/$SIDE; mkdir -p "$D"
case $SIDE in
  old) [ -d "$D/src" ] || git -C "$REPO" archive 9f872fc | tar -x -C "$D"; PORT=8121;;
  new) for f in assets src vendor style.css; do ln -sfn "$REPO/$f" "$D/$f"; done; cp "$REPO/index.html" "$D/index.html"; PORT=8122;;
  miss) mkdir -p "$D/assets"; for f in src vendor style.css; do ln -sfn "$REPO/$f" "$D/$f"; done; [ -L "$D/assets/characters" ] && rm "$D/assets/characters"; mkdir -p "$D/assets/characters"; for f in "$REPO"/assets/characters/*; do case $f in */hero-*) ;; *) ln -sfn "$f" "$D/assets/characters/${f##*/}";; esac; done; ln -sfn "$REPO/assets/icon" "$D/assets/icon"; cp "$REPO/index.html" "$D/index.html"; PORT=8123;;
  *) echo "side must be old, new or miss"; exit 2;;
esac
cp "$HERE/pages/$PAGE.js" "$D/_$PAGE.js"
sed "s#</body>#<script type=\"module\" src=\"_$PAGE.js\"></script></body>#" "$D/index.html" > "$D/_$PAGE.html"
cd "$D"; rm -f "$PAGE.json"
python3 "$HERE/server.py" $PORT & SP=$!
sleep .3
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir="$W/profile-$SIDE" --window-size=1920,1080 "http://127.0.0.1:$PORT/_$PAGE.html?debug&tag=$SIDE&$QUERY" >/dev/null 2>&1 & CP=$!
for i in $(seq 1 240); do sleep .25; [ -s "$PAGE.json" ] && break; done
sleep .3; kill $CP $SP 2>/dev/null; wait 2>/dev/null
[ -s "$PAGE.json" ] || { echo "no result from $SIDE/$PAGE after 60 s"; exit 1; }
