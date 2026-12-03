#!/bin/zsh
# Keeps calling batch.js through ego-browser until every prompt has an image, then re-encodes them into public/art.
cd /Users/punchmairakpete/Desktop/ย/bu-english
W=${1:-0}; P=${2:-p1}
sed -e "s/^const WORKER = 0, WORKERS = 3, PAGE = \"p1\";/const WORKER = $W, WORKERS = 3, PAGE = \"$P\";/" scripts/flow/batch.js > /tmp/eb-flow-batch-$W.js
for i in {1..200}; do
  out=$(ego-browser nodejs < /tmp/eb-flow-batch-$W.js 2>&1)
  echo "$out" | grep -E 'OK|TIMEOUT|LIMIT|ALL_DONE|Error' | tail -12
  echo "$out" | grep -q ALL_DONE && break
  echo "$out" | grep -q LIMIT && { echo "Flow usage limit: switch account in ego lite, then rerun"; break; }
  sleep 5
done
mkdir -p public/art
for f in scripts/flow/art-raw/*.jpg; do b=$(basename $f); [ -f public/art/$b ] || sips -s format jpeg -s formatOptions 70 -Z 1000 "$f" --out public/art/$b >/dev/null 2>&1; done
echo FINISHED $(ls public/art | wc -l)
