#!/bin/sh
set -eu

TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")
OUT_FILE="/backups/kdh_backup_${TIMESTAMP}.sql.gz"

echo "[Backup] Starting PostgreSQL backup at ${TIMESTAMP}..."
pg_dump -Fc | gzip > "${OUT_FILE}"

if [ -s "${OUT_FILE}" ]; then
  echo "[Backup] Created ${OUT_FILE}"
else
  echo "[Backup] ERROR: Backup file is empty!" >&2
  exit 1
fi

RETENTION="${BACKUP_RETENTION_DAYS:-30}"
find /backups -name "kdh_backup_*.sql.gz" -type f -mtime +"${RETENTION}" -delete
echo "[Backup] Retention cleanup complete (${RETENTION} days)."
