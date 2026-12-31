#!/bin/sh
# Use the locked acceptance deck, browser capture, permission checks and grader.
# Keep both historical manifests and transcripts untouched.
set -eu
cd "$(dirname "$0")"
(cd ../acceptance && shasum -a 256 -c capture.sha256 locked.sha256 observations.sha256 reports.sha256) >&2
tmp=$(mktemp -d)
trap 'rm -r "$tmp"' EXIT
dest="$tmp/scripts/w3/answers/acceptance"
mkdir -p "$dest" "$dest/../holdout" "$tmp/scripts/w3/journeys"
cp ../holdout/capture.mjs ../holdout/verify-mode.sh ../holdout/score.mjs ../holdout/rubric.md ../holdout/cases.json "$dest/../holdout/"
cp ../holdout/capture.mjs ../holdout/verify-mode.sh ../holdout/score.mjs "$dest/"
cp ../acceptance/cases.json ../acceptance/candidate.sha256 ../acceptance/locked.sha256 ../acceptance/capture.sha256 ../acceptance/replay.sh ../acceptance/preflight.mjs "$dest/"
cp ../cases.json "$dest/../"
cp ../../journeys/ids.json "$tmp/scripts/w3/journeys/"
case "$1" in
  1440|390)
    (cd ../../../.. && git archive 750cad8fb612a549967e3d499947c5089239da75 public scripts '*.mjs' package.json package-lock.json > "$tmp/base.tar")
    tar -xf "$tmp/base.tar" -C "$tmp"
    cmp ../../../../package-lock.json "$tmp/package-lock.json"
    cp -R ../../../../node_modules "$tmp/"
    shasum -a 256 -c runtime.sha256 >&2
    while read -r hash file; do
      case "$file" in ../../../../public/*) cp "$file" "$tmp/public/";; esac
    done < runtime.sha256
    cp runtime.sha256 "$dest/"
    (cd "$dest" && shasum -a 256 -c runtime.sha256) >&2
    sh "$dest/verify-mode.sh" "$1"
    ;;
  score)
    shasum -a 256 -c observations.sha256 >&2
    cp ../acceptance/candidate.json "$dest/base.json"
    cp candidate.json "$dest/"
    node --input-type=module - "$dest/review.json" <<'NODE'
import {readFileSync,writeFileSync} from 'node:fs';
const read=file=>JSON.parse(readFileSync(file,'utf8'));
writeFileSync(process.argv[2],JSON.stringify({base:read('../acceptance/review.json').candidate,candidate:read('review.json')}));
NODE
    (cd "$dest" && shasum -a 256 base.json candidate.json > observations.sha256 && node score.mjs)
    ;;
  *) exit 2;;
esac
