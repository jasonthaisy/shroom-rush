#!/bin/bash
# Contact sheet: many pictures in one, each with its folder and name above it.
#   sheet.sh <out.png|out.jpg> <columns> <cell width> <picture>...     e.g. sheet.sh $W/s.png 2 800 $W/old/face-puffcap-row.png $W/new/face-puffcap-row.png
# Rows are as high as the first picture asks for. An existing <out> is replaced.
set -u
[ $# -ge 4 ] || { sed -n 2,4p "$0"; exit 2; }
O=$(cd "$(dirname "$1")" && pwd)/$(basename "$1"); C=$2; CW=$3; shift 3
T=$(mktemp -d); N=$#; R=$(((N + C - 1) / C))
CH=$(($(sips -g pixelWidth -g pixelHeight "$1" | awk -v w=$CW '/Width/{a=$2} /Height/{h=$2} END{print int(h * w / a + .5)}') + 18))
{ echo "<style>body{margin:0;background:#fff;display:grid;grid-template-columns:repeat($C,${CW}px);font:12px/18px sans-serif}div{height:${CH}px;overflow:hidden}img{width:${CW}px;height:$((CH - 18))px;object-fit:contain;display:block}</style>"
  for f in "$@"; do a=$(cd "$(dirname "$f")" && pwd); echo "<div>${a##*/}/${f##*/}<img src='file://$a/${f##*/}'></div>"; done; } > "$T/s.html"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir="$T/p" --allow-file-access-from-files --hide-scrollbars --window-size=$((C * CW)),$((R * CH)) --screenshot="$T/s.png" "file://$T/s.html" >/dev/null 2>&1 & P=$!
for i in $(seq 1 120); do sleep .25; [ -s "$T/s.png" ] && break; done; sleep .5; kill $P 2>/dev/null; wait 2>/dev/null
rm -f "$O"
case $O in *.jpg) sips -s format jpeg -s formatOptions 75 "$T/s.png" --out "$O" >/dev/null;; *) mv "$T/s.png" "$O";; esac
rm -rf "$T"; ls -l "$O" | awk '{print $5, "bytes"}'
