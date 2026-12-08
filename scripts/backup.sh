#!/usr/bin/env bash
# Dump the Postgres database to backups/<db>_<YYYY-MM-DD_HHMMSS>.dump (pg_dump custom format).
#
# Usage:   bash scripts/backup.sh
# Env:     BACKUP_DIR   where dumps go (default: ./backups)
#          BACKUP_MODE  auto | docker | local  (default: auto)
#                       auto uses the running docker compose "db" service if there is one,
#                       otherwise the host's pg_dump with DATABASE_URL.
#          KEEP_DAYS    if set, delete dumps in BACKUP_DIR older than this many days.
# Restore: pg_restore --clean --if-exists -d "$DATABASE_URL" backups/<file>.dump
#          (docker: docker compose exec -T db pg_restore -U untold -d untold --clean --if-exists < backups/<file>.dump)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# Read KEY=value from .env without executing it as shell code. Real env vars win.
read_env() {
  local key="$1" value="${!1:-}"
  if [[ -z "$value" && -f .env ]]; then
    value="$(grep -E "^${key}=" .env | tail -n 1 | cut -d= -f2- | tr -d '\r' || true)"
  fi
  printf '%s' "$value"
}

DB_USER="$(read_env POSTGRES_USER)"; DB_USER="${DB_USER:-untold}"
DB_NAME="$(read_env POSTGRES_DB)";   DB_NAME="${DB_NAME:-untold}"
DATABASE_URL="$(read_env DATABASE_URL)"
MODE="${BACKUP_MODE:-auto}"

BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
mkdir -p "$BACKUP_DIR"
OUT="$BACKUP_DIR/${DB_NAME}_$(date +%Y-%m-%d_%H%M%S).dump"
TMP="$OUT.partial"
trap 'rm -f "$TMP"' EXIT

docker_db_running() {
  command -v docker >/dev/null 2>&1 && [[ -n "$(docker compose ps -q --status running db 2>/dev/null)" ]]
}

if [[ "$MODE" == "docker" ]] || { [[ "$MODE" == "auto" ]] && docker_db_running; }; then
  echo "Dumping '$DB_NAME' from the docker compose db service..."
  # Running pg_dump inside the container keeps client and server versions in step.
  docker compose exec -T db pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc > "$TMP"
else
  if ! command -v pg_dump >/dev/null 2>&1; then
    echo "pg_dump is not on PATH and the docker db service isn't running." >&2
    exit 1
  fi
  if [[ -z "$DATABASE_URL" ]]; then
    echo "DATABASE_URL is not set (env or .env)." >&2
    exit 1
  fi
  echo "Dumping with the local pg_dump ($(pg_dump --version))..."
  pg_dump -Fc -f "$TMP" -d "$DATABASE_URL"
fi

mv "$TMP" "$OUT"
echo "Backup written: $OUT ($(du -h "$OUT" | cut -f1))"

if [[ -n "${KEEP_DAYS:-}" ]]; then
  find "$BACKUP_DIR" -maxdepth 1 -name '*.dump' -mtime +"$KEEP_DAYS" -print -delete
fi
