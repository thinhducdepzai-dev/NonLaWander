#!/bin/sh
set -eu
cd "$(dirname "$0")"
# Resolve the shared runner's relative imports against this suite.
exec node --input-type=module - "$@" < ../holdout/run.mjs
