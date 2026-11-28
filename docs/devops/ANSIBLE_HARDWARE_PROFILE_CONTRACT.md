# Ansible Hardware Profile Contract

**Status:** Design contract; hardware-profile enforcement is not implemented yet.  
**Parent sizing policy:** [Production Hardware Sizing](./PRODUCTION_HARDWARE_SIZING.md).  
**Fleet workload authority:** [Engineering Benchmark Requirements](./ENGINEERING_BENCHMARK_REQUIREMENTS.md).  
**Deployment baseline:** [Pharmacy Edge Ansible Rollout](./PHARMACY_EDGE_ANSIBLE_ROLLOUT.md).

## 1. Purpose

Define how Ansible inventory, preflight and deployment roles will consume approved hardware profiles without inventing hardware minimums or weakening existing fleet safety guards.

This contract is a design specification. It does not claim that the current playbooks collect hardware facts, enforce profile thresholds, or have been executed against physical pharmacy servers.

## 2. Profile registry

Maintain a version-controlled, non-secret profile registry, proposed path:

```text
ansible/
  hardware-profiles/
    profiles.yml
  inventory/
    production/
      hosts.yml
      group_vars/
      host_vars/
```

The registry describes profile identity, deployment role, approval state, evidence reference and required measurements. It must not contain host IPs, credentials, patient data or secret material.

Proposed initial identifiers:

| Profile ID | Deployment role | Intended scope | Initial state |
|---|---|---|---|
| `edge-s-lab` | `edge` | Single-pharmacy laboratory | NOT_APPROVED |
| `edge-p-pilot` | `edge` | Single-pharmacy pilot | NOT_APPROVED |
| `central-f` | `central` | Central fleet services, up to 100 sites | NOT_APPROVED |
| `ai-m` | `ai` | Mortarium AI inference | NOT_APPROVED |
| `qa-v` | `engineering` | VERIDARIUM runners | NOT_APPROVED |

A profile cannot become APPROVED by changing a YAML status alone. Approval requires a benchmark report for the exact hardware/software combination and the acceptance evidence defined in the sizing policy.

## 3. Inventory contract

Every managed host should declare non-secret metadata:

| Variable | Meaning | Rule |
|---|---|---|
| `deployment_role` | `edge`, `central`, `ai` or `engineering` | Required; must match inventory group and playbook |
| `hardware_profile_id` | Registry identifier | Required; exact registry match |
| `hardware_profile_revision` | Registry/profile revision | Required for production |
| `hardware_profile_evidence_ref` | Immutable benchmark report/record reference | Required before production approval |
| `hardware_profile_status` | Derived from registry, not operator override | Never trust a host variable to self-approve |
| `pharmacy_id` / `site_code` | Pharmacy identity | Required and unique for Edge only |
| `storage_data_path` | Persistent application/database path | Required for stateful roles |
| `backup_destination_ref` | Secret-free reference to protected backup destination | Required for stateful production roles |
| `network_profile_id` | Approved network/VPN policy identifier | Required for production |
| `resource_limits_ref` | Approved service CPU/memory/concurrency policy | Required for AI and engineering runners; required for other roles when specified by profile |

Secrets remain in Ansible Vault or an approved secret manager. Never store raw passwords, tokens, private keys, provider credentials or signed URLs in the registry or ordinary inventory.

Example shape only (not a production host record):

```yaml
all:
  children:
    pharmacy_servers:
      hosts:
        pharmacy-edge-example:
          deployment_role: edge
          hardware_profile_id: edge-p-pilot
          hardware_profile_revision: "0.1"
          pharmacy_id: "<operator-provided-immutable-id>"
          site_code: "<operator-provided-site-code>"
          storage_data_path: /opt/pharmaviyum/data
          network_profile_id: "<approved-network-profile>"
          backup_destination_ref: "<protected-site-backup-reference>"
```

The placeholder values above are deliberately not deployable.

## 4. Preflight enforcement contract

Add a controller-side validation stage before any remote connection or mutation. It should:

1. Load the profile registry from the repository at the same commit as the playbook.
2. Reject missing/unknown `hardware_profile_id` and unsupported `deployment_role`.
3. Reject a role/profile mismatch (for example, an Edge host assigned `ai-m`).
4. Reject a production deployment when the registry status is not APPROVED.
5. Reject missing or mismatched profile revision and evidence reference.
6. Check that every required inventory metadata field exists for the selected role.
7. Check uniqueness of pharmacy/site/Edge identities for Edge hosts and uniqueness of Central/AI node identities in their own scopes.
8. Preserve the full-inventory architecture ceiling (100), hard active rollout ceiling (10), staged rollout ceiling (default `pilot`: 1; `wave_2`: 3; `wave_3`: 10), immutable image digest, pinned Docker versions, credential uniqueness and Edge sync all-or-none validation.
9. Fail closed: no fallback to localhost, guessed hardware class, default credentials or an implicit profile.
10. Print only safe metadata in diagnostics; use `no_log: true` for tasks that may touch credentials.

The preflight must validate the complete intended inventory and the selected deployment subset. A `--limit` option must not bypass uniqueness checks across the full inventory or the active rollout guard.

## 5. Remote hardware attestation

After controller-side checks and before service deployment, a remote read-only hardware inspection should collect at minimum:

- CPU vendor/model, logical and physical core counts;
- total and available RAM;
- block-device model, capacity, filesystem, mount point and available space for application/database/backup paths;
- storage type and measured I/O latency/IOPS where the approved test procedure supports it;
- NIC identity, link speed and observed network reachability/latency to approved endpoints;
- OS distribution/version, kernel, Docker Engine and Compose plugin versions;
- UPS presence/telemetry where the site profile requires it.

Do not equate logical CPU count with physical cores. Do not infer NVMe endurance, RAID protection, UPS autonomy, sustained IOPS or network quality from device names alone. Those require trusted host/vendor evidence or explicit measurement.

The attestation result must be compared to the approved profile's exact requirements and stored as a timestamped, non-secret deployment artifact. If a required property cannot be measured reliably, mark it UNKNOWN and block production approval rather than silently passing.

## 6. Profile-specific enforcement

- **Edge-S / Edge-P:** validate local API/database/cache resource envelope, persistent data path, backup path, local readiness and offline operation. Edge-P additionally requires sustained POS/soak, backup/restore and WAN-outage evidence.
- **Central-F:** validate fleet sync ingress, connection/backlog limits, database/observability capacity, HA and recovery requirements. Do not deploy Central-only services on every Edge.
- **AI-M:** validate exact model artifact hash, runtime, CPU/GPU/VRAM/RAM/disk, context length, concurrency and queue limits. Do not infer a valid AI profile from the Edge profile.
- **QA-V:** validate browser worker concurrency, CPU/RAM, artifact storage/retention and network allowlists. Do not share live POS resource pools.

Profile enforcement must not introduce CPU/RAM/disk values until the sizing profile has an approved evidence-backed specification.

## 7. Deployment and drift policy

Before each production deployment:
- validate the profile registry and inventory metadata;
- attest the target host;
- compare observed hardware/software to the approved profile;
- verify release digest, secrets references, backup health and disk headroom;
- record profile ID/revision, attestation ID, commit SHA, release digest and approval identity.

Block deployment on profile drift that affects capacity, security, durability or compatibility. A hardware change, OS major upgrade, storage replacement, model quantization change or concurrency-policy change requires re-attestation and, where material, a new benchmark.

Do not auto-upgrade a host or rewrite profile approval from an Ansible run. Profile changes require reviewed source changes and fresh evidence.

## 8. Implementation sequence

1. **Inventory metadata only:** introduce explicit deployment role/profile references in lab inventory; do not change production rollout behavior.
2. **Registry and controller preflight:** validate profile identity, role compatibility, approval status and evidence references without connecting to hosts.
3. **Read-only attestation:** gather host facts and compare only properties with approved thresholds.
4. **Lab enforcement:** prove pass/fail behavior on disposable lab infrastructure, including unknown/mismatched profile and insufficient disk/RAM cases.
5. **Pilot gate:** enable production profile enforcement only after a real Edge profile is measured and approved.
6. **Fleet expansion:** the implemented default stage is `pilot` (1 selected production pharmacy); advance to 2–3 (`wave_2`) and 4–10 (`wave_3`) only after each stage's acceptance evidence is reviewed. Keep the hard active ceiling at 10. Any 20/50/100-site rollout requires a separate reviewed fleet-deployment change.

## 9. Current implementation status

| Capability | Repository status |
|---|---|
| Architecture ceiling of 100 Edge sites | Implemented in shared fleet guard |
| Hard active rollout ceiling of 10 | Implemented in shared fleet guard |
| Staged rollout ceiling (default pilot = 1; wave_2 = 3; wave_3 = 10) | Implemented in shared fleet guard |
| Unique pharmacy ID and site code checks | Implemented in shared fleet guard |
| Docker package version pin checks | Implemented |
| Immutable release/image digest checks | Implemented |
| Edge sync identity all-or-none checks | Implemented |
| Hardware profile registry | NOT IMPLEMENTED |
| Required profile metadata in inventory | NOT IMPLEMENTED |
| Role/profile compatibility validation | NOT IMPLEMENTED |
| Approved-profile/evidence gate | NOT IMPLEMENTED |
| Remote hardware attestation and drift detection | NOT IMPLEMENTED |
| Profile-specific CPU/RAM/storage/network thresholds | NOT APPROVED — benchmark required |

**Safety conclusion:** the existing Ansible preflight is a useful foundation, but it is not yet a hardware compliance gate. Do not describe a server as hardware-profile validated until the registry, attestation, threshold comparison and evidence artifact exist and have passed on the exact release.
