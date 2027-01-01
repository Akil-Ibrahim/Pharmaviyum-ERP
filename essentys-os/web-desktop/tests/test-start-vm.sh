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
expect_rejected "AUTO_INSTALL must be" AUTO_INSTALL=2

# Exercise the destructive-operation guard with a real pre-existing target file.
# The fake ISO is sufficient because the script must reject the disk before
# invoking xorriso, OpenSSL, Python, or QEMU.
printf 'test ISO placeholder\n' > "$TMP_DIR/fake.iso"
printf 'preserve-this-existing-disk\n' > "$TMP_DIR/existing.qcow2"
if env AUTO_INSTALL=1 VM_DISK="$TMP_DIR/existing.qcow2" INSTALL_ISO="$TMP_DIR/fake.iso" \
  bash "$START_VM" >"$TMP_DIR/auto-install.log" 2>&1; then
  fail "AUTO_INSTALL unexpectedly accepted an existing target disk"
fi
grep -q "Refusing AUTO_INSTALL because the target disk already exists" "$TMP_DIR/auto-install.log" || {
  cat "$TMP_DIR/auto-install.log" >&2
  fail "AUTO_INSTALL did not reject the existing target disk"
}
grep -q "preserve-this-existing-disk" "$TMP_DIR/existing.qcow2" || \
  fail "AUTO_INSTALL modified an existing target disk"
grep -q -- '"${BOOT_FROM_DISK:=auto}"' "$START_VM" || fail "Automatic disk-first boot must be the default"
grep -q -- 'order=c,d,menu=on' "$START_VM" || fail "Automatic mode must fall back from disk to installer media"
grep -q -- 'order=d,menu=on' "$START_VM" || fail "Explicit installer mode must remain available"
grep -q -- 'order=c,menu=on' "$START_VM" || fail "Explicit disk-only mode must remain available"

grep -q -- 'AUTO_INSTALL: ${AUTO_INSTALL:-0}' "$COMPOSE_FILE" || fail "Automatic installation must be opt-in"
grep -q -- '127.0.0.1:6080:6080' "$COMPOSE_FILE" || fail "noVNC host port must bind to loopback only"
grep -q -- 'Refusing AUTO_INSTALL on the existing default disk' "$START_VM" || fail "Auto-install must protect the existing VM disk"
grep -q -- 'Refusing AUTO_INSTALL because the target disk already exists' "$START_VM" || fail "Auto-install must refuse to overwrite an existing disk"
grep -q -- 'sinensis-credentials.txt' "$START_VM" || fail "Generated credentials must be persisted in the private data volume"
grep -q -- 'passwd/user-password-crypted' "$START_VM" || fail "Preseed must use a hashed user password"
grep -q -- 'url=http://10.0.2.2:8080/preseed.cfg' "$START_VM" || fail "Installer must fetch preseed from the private QEMU host gateway"
grep -q -- 'tasksel/first multiselect standard, gnome-desktop' "$START_VM" || fail "Automatic installation must select GNOME"
grep -q -- 'debian-installer/exit/poweroff boolean true' "$START_VM" || fail "Installer must power off after unattended installation"

grep -q -- "-nic user,model=virtio-net-pci" "$START_VM" || fail "QEMU guest NAT networking is not configured"
grep -q -- 'QEMU_ACCEL=tcg' "$START_VM" || fail "TCG software acceleration is not the safe default"
if grep -qE '^[[:space:]]*devices:' "$COMPOSE_FILE"; then
  fail "Compose must not require /dev/kvm on hosts without hardware virtualization"
fi
grep -q -- 'VM_DISK: .*sinensis.qcow2' "$COMPOSE_FILE" || fail "Configurable persistent VM disk path is missing"
grep -q -- '${VM_DISK:-/data/sinensis.qcow2}' "$COMPOSE_FILE" || fail "VM_DISK override must preserve the existing disk as its default"

echo "PASS: configuration validation, guarded auto-install, NAT networking, TCG fallback, and persistent disk settings."
