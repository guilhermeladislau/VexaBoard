#!/usr/bin/env bash
# Backup PostgreSQL database and persistent VexaBoard data/ directory with SHA-256 checksums.
#
# Usage:
#   DATABASE_URL=postgres://... ./scripts/backup-vexaboard.sh [--output-dir ./backups/2026-01-01] [--data-dir ./data]
set -euo pipefail

OUTPUT_DIR=""
DATA_DIR="${VEXABOARD_DATA_DIR:-./data}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --output-dir)
      OUTPUT_DIR="$2"
      shift 2
      ;;
    --data-dir)
      DATA_DIR="$2"
      shift 2
      ;;
    -h|--help)
      echo "Usage: DATABASE_URL=... $0 [--output-dir DIR] [--data-dir DIR]"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 2
      ;;
  esac
done

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Error: DATABASE_URL must be set." >&2
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "Error: pg_dump not found on PATH." >&2
  exit 1
fi

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUTPUT_DIR="${OUTPUT_DIR:-./backups/vexaboard-${TIMESTAMP}}"
mkdir -p "$OUTPUT_DIR"
chmod 700 "$OUTPUT_DIR"

echo "[backup] Dumping PostgreSQL database to ${OUTPUT_DIR}/database.dump ..."
pg_dump --format=custom --no-owner --no-privileges --file="${OUTPUT_DIR}/database.dump" "$DATABASE_URL"

HAS_DATA=false
if [[ -d "$DATA_DIR" ]]; then
  echo "[backup] Archiving data directory (${DATA_DIR}) to ${OUTPUT_DIR}/data.tar.gz ..."
  tar -czf "${OUTPUT_DIR}/data.tar.gz" -C "$DATA_DIR" .
  HAS_DATA=true
else
  echo "[backup] Data directory ${DATA_DIR} does not exist; skipping data.tar.gz."
fi

cat > "${OUTPUT_DIR}/manifest.json" <<EOF
{
  "product": "VexaBoard",
  "createdAtUtc": "${TIMESTAMP}",
  "hasDataArchive": ${HAS_DATA},
  "databaseDump": "database.dump",
  "dataArchive": $(if [[ "$HAS_DATA" == "true" ]]; then echo '"data.tar.gz"'; else echo 'null'; fi)
}
EOF

(
  cd "$OUTPUT_DIR"
  if [[ "$HAS_DATA" == "true" ]]; then
    sha256sum database.dump data.tar.gz manifest.json > SHA256SUMS
  else
    sha256sum database.dump manifest.json > SHA256SUMS
  fi
)

echo "[backup] Completed successfully in ${OUTPUT_DIR}."
echo "[backup] IMPORTANT: Keep OPENMAIC_SECRET_KEY (or data/instance-secret.key) securely backed up alongside this backup."
