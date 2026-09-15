#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/dev-db.sh reset
pnpm --filter backend db:migrate
pnpm --filter backend db:seed
