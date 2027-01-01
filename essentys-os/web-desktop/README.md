# ESSENTYS Web Desktop (QEMU + noVNC)

> **Compatibility contract:** the existing Docker volume `pharmaviyum-erp_sinensis-vm-data`, default disk `/data/sinensis.qcow2`, optional disk names, guest username `sinensis` and `/data/sinensis-credentials.txt` are intentionally retained. They may contain an installed guest and credentials from earlier runs. Do not rename or remove them as part of the source-directory rebrand.

This development harness runs a Debian installer as a QEMU guest and displays its VGA console in a browser through noVNC. It is designed for GitHub Codespaces and mobile-browser access.

## What this does

- Runs QEMU inside the Codespace container using software emulation (TCG).
- Provides guest internet access through QEMU user-mode NAT networking.
- Boots a Debian amd64 installer ISO as a guest.
- Stores the guest disk as a persistent QCOW2 file in a Docker volume.
- Serves the guest's VNC console through noVNC on port 6080.

**Important:** this is a virtual machine, not a desktop session running directly in the Codespace. The guest kernel is tested inside QEMU; the Codespaces host kernel is unchanged.

## Requirements

- A GitHub Codespace with Docker Compose support.
- Enough Codespaces memory for the VM. Start with 4 GiB for the guest if the selected Codespaces machine has sufficient memory; reduce `VM_MEMORY` if needed.
- A Debian amd64 netinst ISO. Download it from the official Debian installation page and place it at `essentys-os/web-desktop/iso/debian-amd64.iso`.

Do not commit the ISO or VM disk image.

## Verify the Debian installer input

Use the current Debian 13 (Trixie) **amd64 netinst** image from the official Debian download pages. The exact point-release filename can change; do not assume that an older ISO is still current.

Before starting QEMU, place these files in `essentys-os/web-desktop/iso/`:

- The Debian amd64 netinst ISO, named locally `debian-amd64.iso`.
- The matching official `SHA512SUMS` file.
- Its detached signature, `SHA512SUMS.sign`.

Verify the checksum file's OpenPGP signature first:

```bash
cd essentys-os/web-desktop/iso
gpg --verify SHA512SUMS.sign SHA512SUMS
```

Continue only when GnuPG reports a good signature **and** the signing key's full fingerprint matches a Debian CD signing key published in the [official Debian image verification guide](https://www.debian.org/CD/verify). Do not trust a key solely because it was downloaded from a keyserver.

Then verify the ISO against the signed checksum list:

```bash
sha512sum --ignore-missing --check SHA512SUMS
```

The output must identify the exact downloaded netinst filename and end in `OK`. If the signature, fingerprint or checksum does not validate, do not boot that ISO. Record the verified release filename, architecture, SHA-512 digest and verification date in the build evidence for each ESSENTYS image.

The ISO and checksum/signature files are local build inputs; do not commit them to the repository.

## First boot: install Debian

From the repository root:

```bash
mkdir -p essentys-os/web-desktop/iso
# Download the current Debian amd64 netinst ISO from https://www.debian.org/distrib/
# Save it as essentys-os/web-desktop/iso/debian-amd64.iso

docker compose -f essentys-os/web-desktop/compose.yaml up --build
```

Wait for the container to report that noVNC is listening on port 6080. In Codespaces, open the **Ports** tab, find port **6080**, and open it in the browser. Keep the port visibility set to **Private**.

The default boot mode is automatic: QEMU tries the persistent disk first and falls back to the Debian ISO if the disk has no bootable system. On a new disk, the Debian installer therefore starts automatically. Complete the installation in the VM console and shut down the guest when the installer finishes. On later starts, the installed Debian system boots from the disk without changing an environment variable.

## Optional unattended Debian 13 + GNOME installation

The installer can run unattended with Debian Installer preseeding. This mode is deliberately opt-in and **requires a new, separate disk**. It refuses the existing default disk and refuses to overwrite any disk file that already exists.

From the repository root, use:

```bash
AUTO_INSTALL=1 VM_DISK=/data/sinensis-auto.qcow2 VM_MEMORY=4096 \
  docker compose -f essentys-os/web-desktop/compose.yaml up --build
```

The installer uses the kernel and initrd from the supplied Debian amd64 ISO, retrieves a generated preseed file from the QEMU user-network host gateway, installs Debian with GNOME, and powers off when installation finishes. The first-run password is randomly generated and stored with mode 0600 in the private Docker data volume; it is not printed, committed, or sent to GitHub.

Retrieve the generated login from the Codespaces terminal after the installer container exits:

```bash
docker run --rm -v pharmaviyum-erp_sinensis-vm-data:/data debian:trixie-slim \
  cat /data/sinensis-credentials.txt
```

Then start the installed guest from the same separate disk:

```bash
AUTO_INSTALL=0 VM_DISK=/data/sinensis-auto.qcow2 BOOT_FROM_DISK=1 \
  docker compose -f essentys-os/web-desktop/compose.yaml up
```

The automatic installer partitions its target disk. Do not point `VM_DISK` at an existing disk. If an installation is interrupted, preserve the disk for diagnosis; restarting unattended installation requires deliberately choosing a different, new disk path. The existing `/data/sinensis.qcow2` is not modified.

## Boot selection

The VM disk persists in the `sinensis-vm-data` Docker volume. The default `BOOT_FROM_DISK=auto` tries the installed disk first and falls back to the installer ISO. Two explicit modes remain available for troubleshooting:

To create and use a **separate disk** without touching an existing `sinensis.qcow2`, set `VM_DISK` to another filename. The override is stored in the same persistent volume:

```bash
VM_DISK=/data/sinensis-auto.qcow2 docker compose -f essentys-os/web-desktop/compose.yaml up --build
```

This creates `sinensis-auto.qcow2` if it does not exist. The default remains `/data/sinensis.qcow2`; do not remove the Docker volume when either disk contains data.

```bash
# Force the Debian installer (CD first)
BOOT_FROM_DISK=0 docker compose -f essentys-os/web-desktop/compose.yaml up --build

# Force boot from the installed disk only
BOOT_FROM_DISK=1 docker compose -f essentys-os/web-desktop/compose.yaml up --build
```

The installer ISO remains attached as virtual media in all modes.

## Useful settings

Set these in the Codespaces terminal before starting Compose:

```bash
export VM_MEMORY=4096
export VM_CPUS=2
docker compose -f essentys-os/web-desktop/compose.yaml up --build
```

If the VM is too slow, reduce display resolution in the guest desktop or use a larger Codespaces machine. QEMU TCG is software emulation and can be substantially slower than hardware-accelerated virtualization.

## Stop and reset

Stop the VM:

```bash
docker compose -f essentys-os/web-desktop/compose.yaml down
```

To delete the VM disk and start the installer again, explicitly remove the named volume:

```bash
docker volume rm pharmaviyum-erp_sinensis-vm-data
```

The volume removal is destructive and deletes the guest OS and its data.

## Security

- Keep Codespaces port 6080 **Private**. Do not change it to Public.
- noVNC in this development scaffold has no independent login layer. Its safety relies on the private Codespaces port-forwarding boundary.
- Do not use this scaffold to expose a VM console to the public internet or to access production systems.
- Do not put credentials, pharmacy data, patient data, or production backups in this VM.
- This is a development prototype, not a hardened remote-desktop service.

## Current limitations

- The guest installation is manual; image creation is not yet automated.
- The initial guest uses the Debian installer kernel. A custom ESSENTYS kernel is a later milestone.
- The scaffold targets amd64. ARM64 support is not configured.
- QEMU runs without KVM by default to remain compatible with restricted Codespaces environments.
