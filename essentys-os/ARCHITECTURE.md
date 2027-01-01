# ESSENTYS Architecture

ESSENTYS is Pharmaviyum's Enterprise Workstation Platform for pharmacy infrastructure, based on Debian. It is a separate ecosystem product, not an ERP module.

ESSENTYS standardizes, provisions, configures, secures and manages the workstation lifecycle. Debian provides the base operating system; shared Ansible automation applies and maintains the desired configuration.

**Status:** Proposed target architecture backed by an experimental Debian/QEMU bootstrap. This specification distinguishes current evidence from roadmap capabilities.

## 1. Purpose and positioning

ESSENTYS is Pharmaviyum's distinct Enterprise Workstation Platform for pharmacy infrastructure, based on Debian. Its source, build definitions and operational documentation are maintained in the Pharmaviyum monorepository. It defines and validates a Debian-based operating environment for standardized pharmacy workstations and, later, pharmacy-local infrastructure nodes.

ESSENTYS is not an ERP business module, a second Ansible control plane, or currently a production-ready Linux distribution. It has bounded ownership and its own versioned system-image/configuration artifacts, tests and release criteria while remaining in the same repository.

Pharmaviyum ERP is an OS-independent application-layer workload. ESSENTYS is Pharmaviyum's Enterprise Workstation Platform, not a runtime prerequisite for ERP. Windows compatibility is a required target; Android is the mobile POS/terminal target; other Linux distributions are additional, selectively supported server/terminal targets. Business logic, data ownership and authorization must remain independent of ESSENTYS internals.

### Reference platform and OS compatibility policy

| Platform | Role | Target scope |
|---|---|---|
| ESSENTYS (Debian-based) | Enterprise Workstation Platform | Standardized pharmacy infrastructure |
| Windows | Required compatibility target | Existing pharmacy desktops and POS workstations |
| Android | Mobile platform target | Mobile POS and handheld terminals |
| Other Linux distributions | Additional compatibility | Server and terminal environments, defined by an explicit support matrix |

The ERP application must remain portable across its declared supported environments. Hardware access must be isolated behind documented interfaces or OS-specific adapters; compatibility is validated against named device models and versions. This policy defines intended support, not completed validation.

## 2. Logical architecture

```text
Pharmacy hardware / supported virtualization
                 |
                 v
        Debian 13 (Trixie) baseline
        Debian-supported Linux kernel
                 |
                 v
             ESSENTYS
  pharmacy workstation profile, approved
  packages, system policy, device integration
                 |
                 v
       Pharmaviyum ERP application

Cross-cutting management:
  Shared Ansible | CI | image pipeline | monitoring
```

This is a responsibility model, not a requirement that all components run on one machine. Ansible is a cross-cutting management plane, not an operating-system layer.

## 3. Component responsibilities

| Component | Responsibility | Boundary |
|---|---|---|
| Debian | Base distribution, kernel, package manager, system libraries and drivers | Upstream OS foundation; do not fork without demonstrated need |
| ESSENTYS | Pharmacy workstation profile, approved system configuration, package selection and validated device policy | Owns the pharmacy system contract, not ERP business rules |
| Ansible | Provisioning, configuration management and controlled operations | Shared automation for Pharmaviyum infrastructure and ESSENTYS targets |
| Image pipeline | Reproducible construction and publication of installable/test images | Artifacts are versioned and traceable to inputs |
| QEMU | Isolated guest boot, installation and integration testing | Development/CI validation, not proof of physical hardware compatibility |
| noVNC | Browser console for the QEMU development VM | Private development access only; not a production remote desktop |
| Pharmaviyum ERP | Pharmacy workflows, data and business authorization | Runs above the OS and remains portable across supported environments |

## 4. Debian and kernel policy

- Initial target: Debian 13 (Trixie), amd64/x86_64, subject to verification of the actual downloaded installer ISO, checksum, architecture and completed installation.
- Kernel: use the Debian-supported kernel. A custom ESSENTYS kernel is out of scope unless a documented hardware, security or lifecycle requirement justifies the additional maintenance burden.
- Desktop: GNOME is the intended workstation profile; this does not assert that the current guest already has a validated GNOME installation.
- Packages: prefer Debian packages and supported repositories. Third-party repositories require provenance, signature, update and rollback review.
- The downloaded Debian installer ISO is an installation input, not a finished ESSENTYS image.

## 5. Ansible operating model

Use the repository's shared Ansible approach for Pharmaviyum infrastructure. Do not create a second independent Ansible control plane inside ESSENTYS.

Ansible may apply:
- baseline packages and system settings;
- local users and least-privilege access;
- firewall and service configuration;
- approved browser/ERP client installation;
- device-specific configuration after compatibility testing;
- monitoring agents and maintenance policy.

Ansible does not replace secure image construction, package signature verification, device identity, secrets management, endpoint protection or runtime monitoring. Secrets must remain outside Git and be injected through an approved secret-management mechanism.

## 6. Repository boundaries and lifecycle

Keep ESSENTYS in `essentys-os/` in the Pharmaviyum monorepository. Recommended target ownership:

- `essentys-os/debian/`: installer inputs, package profile and image-build definitions;
- `essentys-os/workstation/`: workstation defaults and desktop profile;
- `essentys-os/security/`: system hardening baseline and policies;
- `essentys-os/tests/`: boot, configuration and integration tests;
- `essentys-os/web-desktop/`: QEMU/noVNC development harness;
- `ansible/`: shared inventories, roles and playbooks, including scoped ESSENTYS roles in the canonical Ansible structure.

The canonical source directory is `essentys-os/`. A temporary repository-root symlink `sinensis-os -> essentys-os` is retained for one transition cycle so the base-branch GitHub Actions workflow and existing local scripts can still resolve their former path while this PR is reviewed. Remove that alias only after the renamed workflow is active on `main` and downstream references have been verified. Persistent VM volume names, disk filenames, guest account identifiers and credential-file names retain their historical `sinensis` identifiers as compatibility contracts; these are data/runtime identifiers, not product branding. Do not rename or delete them without a separately planned data migration.

These are target boundaries; do not move existing files until a reviewed migration is justified.

The OS image and ERP application have separate release artifacts and compatibility declarations. A ESSENTYS release must not silently force an ERP release, and an ERP release must not silently change the base OS.

## 7. Security and trust boundaries

Before production adoption, establish and test:
- least-privilege local accounts and administrative access;
- secure remote administration and private management networks;
- signed, provenance-tracked image and package artifacts;
- controlled security updates and maintenance windows;
- restrictive firewall defaults and a minimal enabled-service set;
- secrets handling without plaintext credentials in Git or images;
- audit logging, time synchronization and monitoring;
- backup, recovery and device re-enrolment;
- separation of workstation, server, development and production credentials.

Do not use patient, prescription or production pharmacy data in the experimental VM harness.

## 8. Build, test and release pipeline

Target pipeline:

1. Verify Debian installer source, architecture and checksum.
2. Build from versioned inputs in a controlled environment.
3. Record package versions, build metadata and artifact checksums.
4. Boot in QEMU and run installation/boot smoke tests.
5. Apply Ansible configuration and verify idempotence and expected state.
6. Run security, service, desktop and application-integration checks.
7. Validate supported hardware models before declaring compatibility.
8. Publish a versioned artifact with release notes, provenance and recovery instructions.

A successful QEMU boot is necessary but insufficient for production readiness. Physical hardware, peripheral compatibility, update recovery and operating procedures require separate evidence.

## 9. Update, rollback and recovery

Before production use, define Debian security-update policy, staged rollout rings (lab, pilot, fleet), ERP/device compatibility checks, backup of required local state, tested rollback or reinstall/re-enrolment, and end-of-life policy for each supported Debian baseline.

Do not promise atomic rollback until the selected filesystem, image layout and update mechanism implement and test it.

## 10. Delivery stages and exit criteria

| Stage | Deliverable | Exit evidence |
|---|---|---|
| 0. Source verification | Verified Debian installer input | Architecture, checksum and provenance recorded |
| 1. VM baseline | Repeatable Debian guest boot/install | QEMU smoke tests and persistent-disk safety verified |
| 2. ESSENTYS profile | Versioned workstation configuration | Ansible convergence, package inventory and desktop checks |
| 3. Image pipeline | Reproducible ESSENTYS test image | Repeated builds and artifact metadata verified |
| 4. Security/operations | Hardening, updates, monitoring and recovery | Security tests, recovery exercise and runbooks |
| 5. Hardware pilot | Supported workstation profile | Representative device/peripheral matrix passed |
| 6. Controlled rollout | Managed pilot deployment | Operational approval, monitoring and rollback readiness |

## 11. Non-goals

- No custom Linux kernel without a documented requirement.
- No Debian fork solely for branding.
- No coupling of ERP business logic to ESSENTYS internals.
- No use of QEMU/noVNC as production infrastructure.
- No claim of offline dispensing or transaction continuity without a separately validated Pharmacy Edge design.
- No production-readiness claim based only on documentation or a successful boot.

## 12. Current status

The repository contains an experimental QEMU + noVNC harness that boots a Debian installer as a guest OS. The Debian 13 baseline, checksum and GNOME installation path must be verified against the actual downloaded artifact and a completed guest installation. The harness is a development environment, not a finished ESSENTYS release image, and must not be used for production pharmacy workloads.

## Related documentation

- [ESSENTYS development bootstrap](./README.md)
- [QEMU/noVNC Web Desktop guide](./web-desktop/README.md)
- [Pharmaviyum Product Ecosystem](../docs/PRODUCT_ECOSYSTEM_OVERVIEW.md)
- [Pharmacy Edge Ansible rollout](../docs/devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.md)
