#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="${COMPOSE_FILE:-${ROOT_DIR}/docker-compose.yml}"
DB_SERVICE="${DB_SERVICE:-postgres}"
DB_USER="${DB_USER:-postgres}"
DB_NAME="${DB_NAME:-pharmaviyum}"
BACKUP_DIR="${BACKUP_DIR:-${ROOT_DIR}/backups/postgres}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_FILE="${BACKUP_DIR}/pharmaviyum_${TIMESTAMP}.sql.gz"

if [[ ! -f "${COMPOSE_FILE}" ]]; then
  printf 'Compose file not found: %s\n' "${COMPOSE_FILE}" >&2
  exit 2
fi
if [[ ! "${RETENTION_DAYS}" =~ ^[0-9]+$ ]]; then
  echo "RETENTION_DAYS must be a non-negative integer." >&2
  exit 2
fi

COMPOSE_ARGS=(-f "${COMPOSE_FILE}")
if [[ -n "${COMPOSE_ENV_FILE:-}" ]]; then
  if [[ ! -f "${COMPOSE_ENV_FILE}" ]]; then
    printf 'Compose env file not found: %s\n' "${COMPOSE_ENV_FILE}" >&2
    exit 2
  fi
  COMPOSE_ARGS+=(--env-file "${COMPOSE_ENV_FILE}")
fi

mkdir -p "${BACKUP_DIR}"
TEMP_FILE="$(mktemp "${BACKUP_DIR}/.pharmaviyum_${TIMESTAMP}.XXXXXX")"
cleanup() { rm -f "${TEMP_FILE}"; }
trap cleanup EXIT

echo "Creating PostgreSQL backup from Compose service '${DB_SERVICE}'..."
docker compose "${COMPOSE_ARGS[@]}" exec -T "${DB_SERVICE}" \
  pg_dump --no-owner --no-acl -U "${DB_USER}" "${DB_NAME}" | gzip -9 > "${TEMP_FILE}"

if [[ ! -s "${TEMP_FILE}" ]]; then
  echo "Backup output is empty; refusing to publish it." >&2
  exit 1
fi

mv "${TEMP_FILE}" "${BACKUP_FILE}"
find "${BACKUP_DIR}" -type f \\
  \\( -name 'pharmaviyum_*.sql.gz' -o -name 'backup_*.sql.gz' \\) \\
  -mtime "+${RETENTION_DAYS}" -delete

trap - EXIT
echo "Backup created: ${BACKUP_FILE}"
