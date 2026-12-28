#!/usr/bin/env bash
set -Eeuo pipefail

: "${VM_MEMORY:=4096}"
: "${VM_CPUS:=2}"
: "${VM_DISK_SIZE:=40G}"
: "${BOOT_FROM_DISK:=auto}"
: "${VM_DISK:=/data/sinensis.qcow2}"
: "${INSTALL_ISO:=/iso/debian-amd64.iso}"

if [[ ! "$VM_MEMORY" =~ ^[0-9]+$ ]] || (( VM_MEMORY < 2048 )); then
  echo "VM_MEMORY must be an integer of at least 2048 MiB." >&2
  exit 2
fi

if [[ ! "$VM_CPUS" =~ ^[1-9][0-9]*$ ]]; then
  echo "VM_CPUS must be a positive integer." >&2
  exit 2
fi

if [[ ! "$BOOT_FROM_DISK" =~ ^(auto|[01])$ ]]; then
  echo "BOOT_FROM_DISK must be auto, 0 (installer), or 1 (installed guest)." >&2
  exit 2
fi

if [[ ! -f "$INSTALL_ISO" ]]; then
  echo "Debian installer ISO not found: $INSTALL_ISO" >&2
  echo "Place an amd64 Debian netinst ISO in sinensis-os/web-desktop/iso/." >&2
  exit 2
fi

mkdir -p "$(dirname "$VM_DISK")"

if [[ ! -f "$VM_DISK" ]]; then
  qemu-img create -f qcow2 "$VM_DISK" "$VM_DISK_SIZE"
fi

BOOT_ARGS=(-boot order=c,d,menu=on)
BOOT_MODE="automatic (disk first, installer fallback)"
if [[ "$BOOT_FROM_DISK" == "0" ]]; then
  BOOT_ARGS=(-boot order=d,menu=on)
  BOOT_MODE="Debian-installer (CD first)"
elif [[ "$BOOT_FROM_DISK" == "1" ]]; then
  BOOT_ARGS=(-boot order=c,menu=on)
  BOOT_MODE="installed disk only"
fi

echo "Starting QEMU guest..."
echo "Boot mode: $BOOT_MODE"
echo "VNC is bound to 127.0.0.1 inside this container."

QEMU_ACCEL=tcg
if [[ -r /dev/kvm && -w /dev/kvm ]]; then
  QEMU_ACCEL=kvm
  echo "KVM acceleration is available."
else
  echo "KVM acceleration is unavailable; using TCG software emulation."
fi

QEMU_ARGS=(
  -name sinensis-os-dev
  -machine "q35,accel=$QEMU_ACCEL"
  -cpu max
  -smp "$VM_CPUS"
  -m "$VM_MEMORY"
  -drive "file=$VM_DISK,if=virtio,format=qcow2"
  -nic user,model=virtio-net-pci
  -cdrom "$INSTALL_ISO"
  "${BOOT_ARGS[@]}"
  -vga std
  -display none
  -vnc 127.0.0.1:0
  -usb -device usb-tablet
)

qemu-system-x86_64 "${QEMU_ARGS[@]}" &
QEMU_PID=$!
WS_PID=""

cleanup() {
  if [[ -n "$WS_PID" ]]; then
    kill "$WS_PID" 2>/dev/null || true
  fi
  kill "$QEMU_PID" 2>/dev/null || true
  wait "$QEMU_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Starting noVNC on port 6080..."
websockify --web=/usr/share/novnc 0.0.0.0:6080 127.0.0.1:5900 &
WS_PID=$!
wait "$WS_PID"
