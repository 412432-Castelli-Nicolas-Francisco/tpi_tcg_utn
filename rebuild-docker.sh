#!/usr/bin/env bash
set -euo pipefail

docker compose down

docker image prune -f --filter dangling=true

docker compose up --build -d api front
