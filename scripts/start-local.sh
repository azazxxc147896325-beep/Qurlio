#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps -a
printf 'Qurlio: http://localhost:%s\n' "${QURLIO_PORT:-8080}"
