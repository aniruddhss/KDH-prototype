#!/bin/sh
set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: ./docker/restore.sh <path-to-backup.sql.gz>"
  exit 1
fi

BACKUP_FILE="$1"
echo "[Restore] Restoring ${BACKUP_FILE} into PostgreSQL..."
gunzip -c "${BACKUP_FILE}" | pg_restore --clean --if-exists -d "${PGDATABASE:-kdh_project}" -U "${PGUSER:-kdh_user}" -h "${PGHOST:-localhost}"
echo "[Restore] Completed successfully."
