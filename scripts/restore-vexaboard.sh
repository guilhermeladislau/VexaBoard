#!/usr/bin/env bash
# Restore a VexaBoard backup created by scripts/backup-vexaboard.sh after verifying SHA-256 checksums.
#
# Usage:
#   DATABASE_URL=postgres://... ./scripts/restore-vexaboard.sh --input-dir ./backups/... [--data-dir ./data] --confirm
set -euo pipefail

INPUT_DIR=""
DATA_DIR="${VEXABOARD_DATA_DIR:-./data}"
CONFIRM=false

while [[ $# -gt 0 ]]; do
  case "$1" in
    --input-dir)
      INPUT_DIR="$2"
      shift 2
      ;;
    --data-dir)
      DATA_DIR="$2"
      shift 2
      ;;
    --confirm)
      CONFIRM=true
      shift 1
      ;;
    -h|--help)
      echo "Usage: DATABASE_URL=... $0 --input-dir DIR [--data-dir DIR] --confirm"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 2
      ;;
  esac
done

if [[ -z "$INPUT_DIR" || ! -d "$INPUT_DIR" ]]; then
  echo "Error: --input-dir must point to an existing backup directory." >&2
  exit 1
fi

if [[ "$CONFIRM" != "true" ]]; then
  echo "Refusing to overwrite target database and data directory without --confirm." >&2
  exit 1
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Error: DATABASE_URL must be set." >&2
  exit 1
fi

if ! command -v pg_restore >/dev/null 2>&1; then
  echo "Error: pg_restore not found on PATH." >&2
  exit 1
fi

echo "[restore] Verifying SHA256SUMS in ${INPUT_DIR} ..."
(
  cd "$INPUT_DIR"
  sha256sum -c SHA256SUMS
)

echo "[restore] Restoring PostgreSQL database from ${INPUT_DIR}/database.dump ..."
if command -v psql >/dev/null 2>&1; then
  # Filter PostgreSQL 17+ session GUCs (e.g. transaction_timeout) so dumps from newer
  # pg_dump clients restore cleanly onto PostgreSQL 15/16 servers while failing fast on SQL errors.
  pg_restore --clean --if-exists --no-owner --no-privileges -f - "${INPUT_DIR}/database.dump" \
    | sed '/^SET transaction_timeout = /d' \
    | psql -v ON_ERROR_STOP=1 --quiet "$DATABASE_URL"
else
  pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$DATABASE_URL" "${INPUT_DIR}/database.dump"
fi

if [[ -f "${INPUT_DIR}/data.tar.gz" ]]; then
  echo "[restore] Restoring data directory into ${DATA_DIR} ..."
  mkdir -p "$DATA_DIR"
  tar -xzf "${INPUT_DIR}/data.tar.gz" -C "$DATA_DIR"
fi

echo "[restore] Restore completed successfully."
