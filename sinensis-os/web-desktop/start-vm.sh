#!/usr/bin/env bash
set -Eeuo pipefail

: "\${VM_MEMORY:=4096}"
: "\${VM_CPUS:=2}"
: "\${VM_DISK_SIZE:=40G}"
: "\${BOOT_FROM_DISK:=auto}"
: "\${VM_DISK:=/data/sinensis.qcow2}"
: "\${INSTALL_ISO:=/iso/debian-amd64.iso}"
: "\${AUTO_INSTALL:=0}"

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
if [[ ! "$AUTO_INSTALL" =~ ^[01]$ ]]; then
  echo "AUTO_INSTALL must be 0 (disabled) or 1 (enabled)." >&2
  exit 2
fi
if [[ ! -f "$INSTALL_ISO" ]]; then
  echo "Debian installer ISO not found: $INSTALL_ISO" >&2
  echo "Place an amd64 Debian netinst ISO in sinensis-os/web-desktop/iso/." >&2
  exit 2
fi

mkdir -p "$(dirname "$VM_DISK")"
if [[ "$AUTO_INSTALL" == "1" ]]; then
  if [[ "$VM_DISK" == "/data/sinensis.qcow2" ]]; then
    echo "Refusing AUTO_INSTALL on the existing default disk." >&2
    echo "Set VM_DISK=/data/sinensis-auto.qcow2 to use a separate disk." >&2
    exit 2
  fi
  if [[ -e "$VM_DISK" ]]; then
    echo "Refusing AUTO_INSTALL because the target disk already exists: $VM_DISK" >&2
    echo "Choose a new disk path. Existing disks are never overwritten." >&2
    exit 2
  fi
  for tool in xorriso openssl python3; do
    command -v "$tool" >/dev/null 2>&1 || {
      echo "Required auto-install tool is missing: $tool" >&2
      exit 2
    }
  done
fi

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

QEMU_KERNEL_ARGS=()
PRESEED_PID=""
if [[ "$AUTO_INSTALL" == "1" ]]; then
  BOOT_MODE="guarded unattended Debian 13 + GNOME installation"
  INSTALL_DIR=/run/sinensis-installer
  PRESEED_DIR=/run/sinensis-preseed
  mkdir -p "$INSTALL_DIR" "$PRESEED_DIR"
  KERNEL="$INSTALL_DIR/vmlinuz"
  INITRD="$INSTALL_DIR/initrd.gz"

  xorriso -osirrox on -indev "$INSTALL_ISO" \
    -extract /install.amd/vmlinuz "$KERNEL" \
    -extract /install.amd/initrd.gz "$INITRD" >/dev/null 2>&1
  if [[ ! -s "$KERNEL" || ! -s "$INITRD" ]]; then
    echo "The ISO does not contain the expected Debian amd64 installer kernel/initrd." >&2
    exit 2
  fi

  umask 077
  PASSWORD="$(openssl rand -hex 24)"
  PASSWORD_HASH="$(printf '%s' "$PASSWORD" | openssl passwd -6 -stdin)"
  printf 'username=sinensis\npassword=%s\n' "$PASSWORD" > /data/sinensis-credentials.txt
  unset PASSWORD

  cat > "$PRESEED_DIR/preseed.cfg" <<PRESEED
#_preseed_V1
d-i debian-installer/locale string en_US.UTF-8
d-i keyboard-configuration/xkb-keymap select us
d-i netcfg/choose_interface select auto
d-i netcfg/get_hostname string sinensis-os
d-i netcfg/get_domain string local
d-i mirror/country string manual
d-i mirror/http/hostname string deb.debian.org
d-i mirror/http/directory string /debian
d-i mirror/http/proxy string
d-i passwd/root-login boolean false
d-i passwd/make-user boolean true
d-i passwd/user-fullname string SINENSIS User
d-i passwd/username string sinensis
d-i passwd/user-password-crypted password \${PASSWORD_HASH}
d-i clock-setup/utc boolean true
d-i time/zone string Europe/Kyiv
d-i partman-auto/disk string /dev/vda
d-i partman-auto/method string regular
d-i partman-auto/choose_recipe select atomic
d-i partman-partitioning/confirm_write_new_label boolean true
d-i partman/choose_partition select finish
d-i partman/confirm boolean true
d-i partman/confirm_nooverwrite boolean true
d-i apt-setup/cdrom/set-first boolean false
tasksel tasksel/first multiselect standard, gnome-desktop
d-i pkgsel/include string sudo qemu-guest-agent
d-i grub-installer/only_debian boolean true
d-i grub-installer/with_other_os boolean false
d-i grub-installer/bootdev string /dev/vda
d-i finish-install/reboot_in_progress note
d-i cdrom-detect/eject boolean false
d-i debian-installer/exit/poweroff boolean true
PRESEED

  python3 -m http.server 8080 --bind 0.0.0.0 --directory "$PRESEED_DIR" \
    >/run/sinensis-preseed-http.log 2>&1 &
  PRESEED_PID=$!
  for _ in {1..30}; do
    if (echo >/dev/tcp/127.0.0.1/8080) >/dev/null 2>&1; then
      break
    fi
    sleep 0.1
  done
  if ! kill -0 "$PRESEED_PID" 2>/dev/null; then
    echo "Could not start the private preseed HTTP server." >&2
    exit 1
  fi
  QEMU_KERNEL_ARGS=(-kernel "$KERNEL" -initrd "$INITRD"
    -append "auto=true priority=critical url=http://10.0.2.2:8080/preseed.cfg interface=auto netcfg/dhcp_timeout=60 --- quiet")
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
  "\${BOOT_ARGS[@]}"
  "\${QEMU_KERNEL_ARGS[@]}"
  -vga std
  -display none
  -vnc 127.0.0.1:0
  -usb -device usb-tablet
)

qemu-system-x86_64 "\${QEMU_ARGS[@]}" &
QEMU_PID=$!
WS_PID=""

cleanup() {
  if [[ -n "$WS_PID" ]]; then
    kill "$WS_PID" 2>/dev/null || true
  fi
  if [[ -n "$PRESEED_PID" ]]; then
    kill "$PRESEED_PID" 2>/dev/null || true
  fi
  kill "$QEMU_PID" 2>/dev/null || true
  wait "$QEMU_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Starting noVNC on port 6080..."
websockify --web=/usr/share/novnc 0.0.0.0:6080 127.0.0.1:5900 &
WS_PID=$!
wait "$QEMU_PID"
