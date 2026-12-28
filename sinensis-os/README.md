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

## Architecture and trust boundaries

| Layer | Responsibility | Current status |
|---|---|---|
| Debian Stable | Packages, userspace and supported kernel | Development baseline |
| SINENSIS system profile | Workstation configuration, package selection and visual identity | Planned |
| GNOME | Graphical desktop and user session | Target; end-to-end guest validation pending |
| Pharmaviyum ERP | Pharmacy business workflows and authorization | Separate application |
| Mortarium AI | Pharmacist-facing assistance within ERP | Separate application capability |
| VERIDARIUM | Quality engineering and test evidence | Separate product |

The OS does not own prescriptions, dispensing authorization, patient records or pharmacy business logic. It must not be treated as a substitute for ERP access control, auditability or professional judgment.

## Development runtime

```text
GitHub Codespaces host
└── Docker Compose
    └── SINENSIS development container
        ├── QEMU (TCG or KVM when available)
        │   └── Debian guest → intended GNOME desktop
        ├── Persistent QCOW2 disk volume
        └── VNC → noVNC → private browser port 6080
```

The browser console is a development interface, not a replacement operating system or a production remote-desktop service. The guest has NAT networking; the host kernel is not modified. Keep the forwarded port private.

## Installation and recovery boundaries

Manual installation remains the baseline. The opt-in unattended installer extracts the Debian installer kernel and initrd, supplies preseed configuration over the QEMU host gateway, and targets a separate new QCOW2 disk. Existing disks are rejected by that path. The generated login is stored in the private data volume, not in GitHub.

An interrupted installation is not proof of a bootable system. Preserve the disk for diagnosis and validate the installed guest before treating it as a usable workstation. No signed release image, automated rollback, hardened remote access or physical-hardware certification is currently established.

## Engineering acceptance criteria

- Reproducible installer inputs and verified Debian release media.
- Successful unattended installation on a clean disk and confirmed GNOME login.
- Repeatable disk boot after installation without reformatting.
- Tests proving existing disk protection and installer configuration validation.
- Documented package updates, recovery and release provenance before production use.

## Planned milestones

1. Establish a reproducible Debian guest boot and browser console.
2. Automate Debian guest installation and create a bootable SINENSIS development image.
3. Define the SINENSIS package repository and system configuration.
4. Build and test the GNOME desktop profile and visual identity.
5. Add a controlled kernel build pipeline, signing, update/rollback, and recovery.
6. Produce installable images and validate on representative physical hardware.

No production deployment or changes to pharmacy infrastructure are performed by this scaffold.
