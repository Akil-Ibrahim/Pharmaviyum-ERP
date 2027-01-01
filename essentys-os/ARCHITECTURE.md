# ESSENTYS Architecture

ESSENTYS is Pharmaviyum's Debian-based Enterprise Pharmacy Infrastructure Platform. It is a separate ecosystem product, not an ERP module. It provides a managed operating environment and a thin control surface for pharmacy workstations and pharmacy-local server nodes.

ESSENTYS standardizes, provisions, configures, secures and manages infrastructure lifecycle. Debian provides the base operating system; the repository's shared Ansible automation applies and maintains the desired configuration and deploys approved application workloads.

**Status:** Proposed target architecture backed by an experimental Debian/QEMU bootstrap. This specification distinguishes current evidence from roadmap capabilities.

## 1. Purpose and positioning

ESSENTYS is Pharmaviyum's distinct Enterprise Pharmacy Infrastructure Platform, based on Debian. Its source, build definitions and operational documentation are maintained in the Pharmaviyum monorepository. It defines and validates Debian-based operating environments for standardized pharmacy workstations and pharmacy-local server nodes. The target node role (workstation or server) is selected explicitly; the two profiles are not assumed to be identical.

ESSENTYS is not an ERP business module, a second Ansible control plane, or currently a production-ready Linux distribution. It has bounded ownership and its own versioned system-image/configuration artifacts, tests and release criteria while remaining in the same repository.

Pharmaviyum ERP is an OS-independent application-layer workload. ESSENTYS is a recommended, managed deployment environment for pharmacy-local infrastructure, not a runtime prerequisite for ERP. ERP must remain deployable on other explicitly supported operating systems and environments. Windows compatibility is a required target for workstation clients; Android is the mobile POS/terminal target. Business logic, data ownership and authorization must remain independent of ESSENTYS internals.

### Reference platform and OS compatibility policy

| Platform | Role | Target scope |
|---|---|---|
| ESSENTYS (Debian-based) | Enterprise Pharmacy Infrastructure Platform | Managed pharmacy workstations and pharmacy-local server nodes |
| Windows | Required compatibility target | Existing pharmacy desktops and POS workstations |
| Android | Mobile platform target | Mobile POS and handheld terminals |
| Other Linux distributions | Additional compatibility | Server and terminal environments, defined by an explicit support matrix |

The ERP application must remain portable across its declared supported environments. Hardware access must be isolated behind documented interfaces or OS-specific adapters; compatibility is validated against named device models and versions. This policy defines intended support, not completed validation.

## 2. Logical architecture

```text
                 ESSENTYS management surface
             (site / node / workload lifecycle)
                           |
                    Shared Ansible
              (single automation control plane)
                           |
          +----------------+----------------+
          |                                 |
          v                                 v
 Pharmacy server node                Workstation / POS
 Debian + ESSENTYS server profile    Debian + ESSENTYS profile
          |                                 |
          v                                 v
 Pharmaviyum ERP workload            ERP client / peripherals

 VERIDARIUM: independent QA service integrated with ESSENTYS
 through APIs; normally hosted centrally or in CI, not required
 on every pharmacy server.
```

This is a responsibility model, not a requirement that all components run on one machine. Ansible is a cross-cutting management plane, not an operating-system layer.

## 3. Component responsibilities

| Component | Responsibility | Boundary |
|---|---|---|
| Debian | Base distribution, kernel, package manager, system libraries and drivers | Upstream OS foundation; do not fork without demonstrated need |
| ESSENTYS | Pharmacy server/workstation profiles, approved system configuration, node lifecycle and management surface | Owns the infrastructure contract, not ERP business rules or QA verdicts |
| Ansible | Provisioning, configuration management and controlled application deployment | One shared automation control plane for Pharmaviyum infrastructure and ESSENTYS targets; no nested Ansible platform |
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

The canonical source directory is `essentys-os/`. The former repository-root compatibility symlink `sinensis-os -> essentys-os` has been removed. Historical `sinensis` identifiers may remain in persistent VM volume names, disk filenames, guest account identifiers and credential-file names as data/runtime compatibility contracts; they are not product branding. Do not rename or delete such identifiers without a separately planned data migration.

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

## 13. Pharmacy server deployment and VERIDARIUM integration

### Pharmacy server deployment model

For a pharmacy site that adopts ESSENTYS, the intended flow is:

1. Install and validate the supported Debian baseline on the pharmacy server.
2. Apply the ESSENTYS server profile and security baseline.
3. An authorized operator selects the site, target host and approved release in the ESSENTYS management surface.
4. The repository's shared Ansible control plane performs preflight checks, applies the server configuration and deploys the selected Pharmaviyum ERP release.
5. The deployment workflow verifies service readiness and reports the result to ESSENTYS.
6. Backup, migration, rollout and rollback remain separate, explicitly controlled operations under their existing runbooks and approval requirements.

ESSENTYS is the management and operating-environment layer; Ansible is the execution mechanism. ESSENTYS must not implement a second deployment engine or duplicate Ansible inventories, roles or playbooks. The management surface should invoke reviewed automation and display its status rather than reimplementing deployment logic.

This is a target architecture. It does not claim that an ESSENTYS installer, management UI, server profile or end-to-end ERP deployment workflow is already implemented or production-ready. The current `ansible/playbooks/deploy.yml` runs the Docker, PostgreSQL and backend roles and verifies backend `/ready`; it does not currently include the existing Nginx role or demonstrate a complete operator-driven ESSENTYS workflow. Treat it as the current backend deployment automation, not proof that every ERP-facing component is deployed. Existing Pharmacy Edge Ansible playbooks remain the operational source of truth until a reviewed ESSENTYS integration is delivered and tested.

### VERIDARIUM relationship

VERIDARIUM is an independent Quality Engineering product integrated into the ESSENTYS ecosystem through documented APIs and status/evidence links. ESSENTYS may provide the operator-facing entry point to launch or inspect approved quality checks. VERIDARIUM owns test planning, controlled execution, assertions, evidence and QA reporting; ESSENTYS owns infrastructure and deployment orchestration.

By default, VERIDARIUM runs as a centrally hosted service or CI workload and tests the deployed ERP through approved test environments and interfaces. It is not a mandatory daemon on every pharmacy server and must not become a boot-critical ESSENTYS dependency. A local runner may be considered only for a documented network, data-residency or isolation requirement.

A release workflow may require defined VERIDARIUM checks before production promotion. A test result is evidence for a release decision, not an autonomous authorization to dispense medicines or a substitute for an accountable human release approver. Test credentials and data must be isolated from live patient and prescription data.

### Deployment and trust boundaries

- ESSENTYS management access, Ansible execution credentials, ERP runtime secrets and VERIDARIUM test credentials are separate security domains.
- Ansible runs from the approved shared control node or CI runner; do not expose an unrestricted Ansible controller on the pharmacy server merely to provide an ESSENTYS UI.
- The ERP application and database remain responsible for their own business authorization, data protection and audit trail.
- VERIDARIUM receives only the test-environment access required for a run; it must not receive unrestricted production database access.
- Production deployment, schema migration, backup restoration and rollback retain explicit operator approval and the existing runbook safeguards.
- Loss or failure of VERIDARIUM must not interrupt ERP runtime or pharmacy operations. It may block a governed release promotion when the release policy requires a passing check.


## Related documentation

- [ESSENTYS development bootstrap](./README.md)
- [QEMU/noVNC Web Desktop guide](./web-desktop/README.md)
- [Pharmaviyum Product Ecosystem](../docs/PRODUCT_ECOSYSTEM_OVERVIEW.md)
- [Pharmacy Edge Ansible rollout](../docs/devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.md)
