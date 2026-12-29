#!/bin/sh
set -eu
cd "$(dirname "$0")"
# Use the sealed browser harness, with this suite's lock and grading rules.
exec node --input-type=module - "$@" < ../holdout/run.mjs
