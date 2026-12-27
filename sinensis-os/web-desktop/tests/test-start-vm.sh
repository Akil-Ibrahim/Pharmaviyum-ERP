#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
START_VM="$SCRIPT_DIR/../start-vm.sh"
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

grep -q -- "-nic user,model=virtio-net-pci" "$START_VM" || fail "QEMU guest NAT networking is not configured"

echo "PASS: invalid VM configuration is rejected and guest NAT networking is configured."
