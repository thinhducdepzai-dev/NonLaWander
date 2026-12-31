#!/bin/sh
# Extra assertion on the persisted permission revision. No changes to questions or scoring.
set -eu
cd "$(dirname "$0")"
shasum -a 256 -c locked.sha256 >&2
runner=$(mktemp ./captureXXXXXX)
trap 'unlink "$runner"' EXIT
sed -e "/const safe=/i\\
    assert.ok(Number.isInteger(initial.agentModeRevision));\\
    assert.equal(trip.agentModeRevision,initial.agentModeRevision);
" capture.mjs > "$runner"
node "$runner" "$@"
