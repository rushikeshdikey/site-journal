#!/usr/bin/env bash
# Create / drop the local Postgres dev DB.
# Uses whatever `psql` is on PATH (Homebrew, Postgres.app, or Docker).
set -euo pipefail

DB="${DB_NAME:-site_journal_dev}"
CMD="${1:-create}"

case "$CMD" in
  create)
    if psql -lqt | cut -d '|' -f 1 | grep -qw "$DB"; then
      echo "✓ database $DB already exists"
    else
      createdb "$DB"
      echo "✓ created $DB"
    fi
    ;;
  drop)
    dropdb --if-exists "$DB"
    echo "✓ dropped $DB"
    ;;
  reset)
    dropdb --if-exists "$DB"
    createdb "$DB"
    echo "✓ reset $DB"
    ;;
  *)
    echo "usage: $0 [create|drop|reset]" >&2
    exit 1
    ;;
esac
