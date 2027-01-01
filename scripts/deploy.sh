#!/usr/bin/env bash
set -Eeuo pipefail

cat >&2 <<'MESSAGE'
The legacy Docker Compose production deployment entrypoint is retired.

Pharmacy Edge Production is deployed only through the reviewed Ansible workflow.
This script intentionally performs no build, stop, migration, or deployment.

Review:
  docs/devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.md
  docs/devops/ANSIBLE_PHARMACY_EDGE_GUIDE.md

No deployment was performed.
MESSAGE

exit 2
