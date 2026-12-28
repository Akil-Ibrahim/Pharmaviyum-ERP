# SINENSIS

SINENSIS is the system-infrastructure subsystem of the Pharmaviyum repository. It defines a Debian-based, pharmacy-focused operating environment for standardized workstations and future pharmacy-local infrastructure nodes.

It is part of the Pharmaviyum monorepository, with explicit system boundaries and its own versioned image/configuration artifacts, tests and release criteria. It is not an ERP business module and is not yet a production-ready Linux distribution.

## Platform baseline

- Base distribution: Debian 13 (Trixie), subject to verification of the downloaded installer ISO, checksum, architecture and completed installation.
- Kernel: Debian-supported Linux kernel. A custom kernel is out of scope unless a demonstrated hardware, security or lifecycle requirement justifies it.
- Architecture: amd64/x86_64 is the initial target.
- Desktop: GNOME is the intended workstation profile; a validated installation is a milestone, not an assumed current capability.
- Automation: use the shared Pharmaviyum Ansible structure. Do not create a second independent Ansible control plane.
- VM validation: QEMU.
- Browser console: noVNC on a private development port only.
- Application layer: Pharmaviyum ERP runs above the OS and remains independent of SINENSIS internals.

## Architecture

See [SINENSIS Architecture](ARCHITECTURE.md) for component responsibilities, security boundaries, image pipeline, lifecycle, update/recovery policy and delivery gates.

## Web Desktop prototype

The [web-desktop](web-desktop/) directory provides an isolated QEMU + noVNC development harness. It boots a Debian installer ISO as a guest operating system and exposes its graphical console in a browser.

This is a VM console, not a browser-based replacement for the host OS. Codespaces keeps its own host kernel; the SINENSIS guest kernel is loaded by QEMU. Keep the forwarded port private. Do not use this harness for patient data or production pharmacy workloads.

See [web-desktop/README.md](web-desktop/README.md) for setup and safety notes.

## Planned milestones

1. Verify the Debian installer source, architecture and checksum.
2. Establish repeatable Debian guest installation and boot in QEMU.
3. Define the SINENSIS workstation package and configuration profile.
4. Apply the profile through shared Ansible automation and test convergence.
5. Build reproducible SINENSIS test images with provenance and checksums.
6. Add controlled security updates, recovery and monitoring procedures.
7. Validate representative pharmacy hardware and peripherals before any production claim.

The downloaded Debian installer ISO is an input artifact, not a finished SINENSIS image. No production deployment or changes to pharmacy infrastructure are performed by this development scaffold.
