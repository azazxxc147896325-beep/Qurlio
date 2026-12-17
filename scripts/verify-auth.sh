#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
project="qurlio-auth-$(node -p 'crypto.randomUUID().slice(0,12)')"
export QURLIO_PORT="${QURLIO_PORT:-18125}" INBOX_PORT="${INBOX_PORT:-18126}"
export LOCAL_TEST_SIGNING_KEY="$(node -p 'crypto.randomBytes(32).toString("hex")')"
compose() { docker compose -p "$project" -f compose.yaml -f scripts/auth-test/compose.yaml "$@"; }
compose config --quiet
trap 'compose down --volumes --rmi local' EXIT
compose up --build -d --wait
node scripts/auth-test/check.mjs
