#!/bin/sh
# The holdout grader is unchanged. Run it against the two observed builds
# in a disposable folder, retaining the original reports and their hashes.
set -eu
cd "$(dirname "$0")"
shasum -a 256 -c observations.sha256 >&2
(cd ../holdout && shasum -a 256 -c reports.sha256 && shasum -a 256 -c observations.sha256) >&2
tmp=$(mktemp -d)
trap 'rm -r "$tmp"' EXIT
mkdir -p "$tmp/answers/replay" "$tmp/journeys"
cp ../../journeys/ids.json "$tmp/journeys/"
cp ../cases.json "$tmp/answers/"
cp ../holdout/score.mjs ../holdout/locked.sha256 ../holdout/capture.sha256 ../holdout/candidate.sha256 ../holdout/cases.json ../holdout/capture.mjs ../holdout/rubric.md ../holdout/verify-mode.sh "$tmp/answers/replay/"
cp ../holdout/candidate.json "$tmp/answers/replay/base.json"
cp candidate.json "$tmp/answers/replay/"
node --input-type=module - "$tmp/answers/replay/review.json" <<'NODE'
import {readFileSync,writeFileSync} from 'node:fs';
const load=file=>JSON.parse(readFileSync(file,'utf8'));
const base=load('../holdout/review.json').candidate;
writeFileSync(process.argv[2],JSON.stringify({base,candidate:load('review.json')}));
NODE
cd "$tmp/answers/replay"
shasum -a 256 base.json candidate.json > observations.sha256
node score.mjs
