#!/usr/bin/env bash
set -Eeuo pipefail

# Backward-compatible entrypoint; all backup behavior lives in backup_db.sh.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec "${SCRIPT_DIR}/backup_db.sh" "$@"
