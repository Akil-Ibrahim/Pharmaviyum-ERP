#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
START_VM="$SCRIPT_DIR/../start-vm.sh"
COMPOSE_FILE="$SCRIPT_DIR/../compose.yaml"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

expect_rejected() {
  local name="$1"
  shift
  local output="$TMP_DIR/output.log"
  if env VM_DISK="$TMP_DIR/disk.qcow2" INSTALL_ISO="$TMP_DIR/missing.iso" "$@" bash "$START_VM" >"$output" 2>&1; then
    fail "$name unexpectedly succeeded"
  fi
  grep -q "$name" "$output" || {
    cat "$output" >&2
    fail "$name did not produce the expected validation message"
  }
}

expect_rejected "VM_MEMORY must be" VM_MEMORY=1024
expect_rejected "VM_CPUS must be" VM_CPUS=0
expect_rejected "BOOT_FROM_DISK must be" BOOT_FROM_DISK=2
grep -q -- '"${BOOT_FROM_DISK:=auto}"' "$START_VM" || fail "Automatic disk-first boot must be the default"
grep -q -- '"-boot order=c,d,menu=on"' "$START_VM" || fail "Automatic mode must fall back from disk to installer media"
grep -q -- '"-boot order=d,menu=on"' "$START_VM" || fail "Explicit installer mode must remain available"
grep -q -- '"-boot order=c,menu=on"' "$START_VM" || fail "Explicit disk-only mode must remain available"

grep -q -- "-nic user,model=virtio-net-pci" "$START_VM" || fail "QEMU guest NAT networking is not configured"
grep -q -- 'QEMU_ACCEL=tcg' "$START_VM" || fail "TCG software acceleration is not the safe default"
if grep -qE '^[[:space:]]*devices:' "$COMPOSE_FILE"; then
  fail "Compose must not require /dev/kvm on hosts without hardware virtualization"
fi
grep -q -- 'VM_DISK: .*sinensis.qcow2' "$COMPOSE_FILE" || fail "Configurable persistent VM disk path is missing"
grep -q -- '${VM_DISK:-/data/sinensis.qcow2}' "$COMPOSE_FILE" || fail "VM_DISK override must preserve the existing disk as its default"

echo "PASS: configuration validation, NAT networking, TCG fallback, and persistent disk settings."
