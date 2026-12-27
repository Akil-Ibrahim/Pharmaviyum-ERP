# SINENSIS OS

SINENSIS OS is the planned pharmacy-focused Linux distribution built on **Debian Stable**.

This directory is intentionally isolated from the Pharmaviyum ERP application. The OS will have its own build, test, release, and security lifecycle.

## Initial platform decisions

- Base distribution: Debian Stable (Debian 13 "trixie" at the time this scaffold was authored; verify the supported point release before producing release images).
- Primary architecture: x86_64.
- Desktop: GNOME as the intended default desktop environment.
- Kernel: begin with the Debian-supported kernel for the first bootable prototype; introduce a separately versioned, reproducibly built SINENSIS kernel only after the baseline boots and passes hardware/VM tests.
- VM testing: QEMU.
- Browser access: noVNC over a private GitHub Codespaces forwarded port.
- Application layer: Pharmaviyum ERP runs above the OS; it is not part of the kernel or desktop.

## Web Desktop prototype

The [web-desktop](web-desktop/) directory provides an isolated QEMU + noVNC development harness. It boots a Debian installer ISO as a **guest operating system** and exposes its graphical console in a browser.

This is a VM console, not a browser-based replacement for the host OS. Codespaces keeps its own host kernel; the SINENSIS guest kernel is loaded by QEMU.

See [web-desktop/README.md](web-desktop/README.md) for setup and safety notes.

## Planned milestones

1. Establish a reproducible Debian guest boot and browser console.
2. Automate Debian guest installation and create a bootable SINENSIS development image.
3. Define the SINENSIS package repository and system configuration.
4. Build and test the GNOME desktop profile and visual identity.
5. Add a controlled kernel build pipeline, signing, update/rollback, and recovery.
6. Produce installable images and validate on representative physical hardware.

No production deployment or changes to pharmacy infrastructure are performed by this scaffold.
