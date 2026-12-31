#!/bin/sh
# Work on a temporary copy. Overlay only the six pinned public files on the Git base.
set -eu
cd "$(dirname "$0")"
shasum -a 256 -c capture.sha256 locked.sha256 >&2
tmp=$(mktemp -d)
trap 'rm -r "$tmp"' EXIT
dest="$tmp/scripts/w3/answers/acceptance"
case "$1" in
  base|candidate)
    (cd ../../../.. && git archive 750cad8fb612a549967e3d499947c5089239da75 public scripts '*.mjs' package.json package-lock.json > "$tmp/base.tar")
    tar -xf "$tmp/base.tar" -C "$tmp"
    cmp ../../../../package-lock.json "$tmp/package-lock.json"
    cp -R ../../../../node_modules "$tmp/"
    if [ "$1" = candidate ]; then
      shasum -a 256 -c candidate.sha256 >&2
      while read -r hash file; do
        case "$file" in ../../../../public/*) cp "$file" "$tmp/public/";; esac
      done < candidate.sha256
    fi
    ;;
  score)
    shasum -a 256 -c observations.sha256 >&2
    mkdir -p "$tmp/scripts/w3/journeys"
    cp ../../journeys/ids.json "$tmp/scripts/w3/journeys/"
    ;;
  *) exit 2;;
esac
mkdir -p "$dest" "$dest/../holdout"
cp ../holdout/capture.mjs ../holdout/verify-mode.sh ../holdout/score.mjs ../holdout/rubric.md "$dest/../holdout/"
cp ../holdout/capture.mjs ../holdout/verify-mode.sh ../holdout/score.mjs "$dest/"
cp cases.json candidate.sha256 locked.sha256 capture.sha256 replay.sh "$dest/"
if [ "$1" = score ]; then
  cp ../cases.json "$dest/../"
  cp ../holdout/cases.json "$dest/../holdout/"
  cp preflight.mjs "$dest/"
  cp base.json candidate.json observations.sha256 review.json "$dest/"
  node "$dest/score.mjs"
else
  if [ "$1" = candidate ]; then (cd "$dest" && shasum -a 256 -c candidate.sha256 >&2); fi
  sh "$dest/verify-mode.sh" "$2"
fi
