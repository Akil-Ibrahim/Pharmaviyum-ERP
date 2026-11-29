# Pharmaviyum Production Hardware Sizing & Capacity Profiles

**Status:** Architecture and sizing policy; hardware quantities are not yet production-approved.  
**Canonical workload source:** [Engineering Benchmark Requirements](./ENGINEERING_BENCHMARK_REQUIREMENTS.md).  
**Detailed workload model:** [Capacity Workload Model](../performance/CAPACITY_WORKLOAD_MODEL.md).  
**Deployment model:** [Production/Demo Infrastructure Baseline](../deployment/PRODUCTION_DEMO_INFRASTRUCTURE_BASELINE.md) and [Pharmacy Edge Ansible Rollout](./PHARMACY_EDGE_ANSIBLE_ROLLOUT.md).

## 1. Purpose

This document translates the canonical 100-pharmacy business scenario into infrastructure roles, sizing inputs and acceptance gates. It does not claim that a particular CPU, RAM, disk or network configuration has already been benchmarked or approved for Production.

The canonical target is:

| Dimension | Per pharmacy | Network of 100 |
|---|---:|---:|
| Pharmacies | 1 | 100 |
| Employees (all roles) | 6 | 600 |
| Daily customer visits | 200 | 20,000 |
| Public operating window | 14 hours (08:00–22:00 local) | 14 hours |
| POS checkout stations | 3 | 300 |
| Dedicated manager-office workstation | 1 | 100 |
| Physical workstation/computer positions | 4 | 400 |

The six employees are total staff. The three checkout workflows are included in those six roles. The manager-office computer is additional equipment, not an additional employee or automatically an additional concurrent session.

## 2. Correct deployment topology

**The 100-pharmacy target is not one oversized application/database server serving all pharmacies.** The documented Production model is a Central/Edge architecture:

- Each pharmacy has its own Pharmacy Edge server and local transactional boundary.
- Each Edge runs the approved local application/API and its local PostgreSQL plus supporting cache/worker services according to the site profile.
- POS, inventory and other approved deterministic local workflows must continue without a WAN connection to Central.
- Central services provide fleet coordination, authenticated synchronization ingress, shared operational visibility and centrally hosted Mortarium AI by default.
- Mortarium AI inference is a separate capacity domain. Do not place its model runtime on every Edge by default.
- VERIDARIUM test execution is an engineering workload and must use isolated test infrastructure; it must not compete with live pharmacy POS resources.
- Ansible configures hosts and deploys approved immutable releases. It does not transport business events or replace the application Sync Engine.

Logical view:

```text
                 Central platform (fleet scope)
        +---------------------------------------------+
        | Central API / sync ingress / fleet control  |
        | Central observability and operations        |
        | Mortarium AI gateway + model runtime        |
        +----------------------+----------------------+
                               |
                    authenticated sync / HTTPS
             +-----------------+-----------------+
             |                 |                 |
          Edge 001          Edge 002          Edge 100
        +-----------+      +-----------+      +-----------+
        | Local API |      | Local API |      | Local API |
        | PostgreSQL|      | PostgreSQL|      | PostgreSQL|
        | Cache/jobs|      | Cache/jobs|      | Cache/jobs|
        | POS/local |      | POS/local |      | POS/local |
        +-----------+      +-----------+      +-----------+
```

This is a logical target, not a claim that 100 Edge nodes or a Central platform are currently deployed.

## 3. Hardware profiles to size independently

### 3.1 Pharmacy Edge — one pharmacy

The Edge profile must be sized against one pharmacy's measured local workload, not by dividing a hypothetical central server by 100.

Inputs to preserve:
- six total employee identities/roles;
- three concurrent cashier journeys as a deliberate single-pharmacy stress case;
- one manager-office workstation as provisioned equipment, with active manager sessions modelled only after usage is confirmed;
- 200 daily visits and the 14-hour public operating window;
- local API, PostgreSQL, cache/queue, synchronization outbox/inbox, backup and telemetry overhead.

Measure on the exact candidate host:
- API throughput and p50/p95/p99 latency under approved workflow mix;
- PostgreSQL query latency, connection-pool wait, I/O latency, WAL growth and backup duration;
- cache/broker latency, queue depth and oldest-message age;
- CPU, peak and sustained memory, disk IOPS/latency, disk growth and network use;
- POS transaction correctness, idempotency, stock conservation and recovery;
- local operation during Central/WAN interruption.

Do not size a site using only the daily visitor count. Arrival curves, basket mix, visit-to-sale conversion, active sessions and background work remain approval/measurement inputs.

### 3.2 Central platform — fleet scope

Size Central for measured fleet-level duties, not for local POS transactions that are designed to remain on Edge.

Measure:
- concurrent Edge connections and sync event arrival rate;
- event payload sizes, backlog growth, replay throughput and conflict handling;
- central API read/write mix and fleet-management workflows;
- Central PostgreSQL storage, connection and query demand if self-managed;
- observability ingestion, retention and cardinality;
- availability, failover, backup and restore requirements;
- the effect of 1, 10, 25, 50 and 100 connected sites, including reconnect bursts after WAN outages.

Do not assume all 100 sites synchronize continuously or reconnect simultaneously without an explicit test profile. Reconnect storms and backlog replay must be separate stress scenarios.

### 3.3 Mortarium AI platform — model/inference scope

Keep model inference isolated from Edge POS and from latency-sensitive Central sync services unless a measured deployment profile proves safe co-location.

Record for each candidate model/runtime and exact host:
- model artifact identifier, quantization and SHA-256;
- CPU/GPU model, VRAM, system RAM and disk footprint;
- context length, concurrency and queue policy;
- time-to-first-token, end-to-end latency, tokens/second and peak memory;
- timeout, cancellation, saturation and recovery behavior;
- RAG evaluation, citation support, medication entity accuracy, negation preservation, multilingual retrieval and patient/tenant isolation.

The model identifier in a deployment document is a target configuration only until the exact artifact is downloaded, hashed and evaluated on the target hardware. Never infer AI concurrency from 20,000 daily visitors.

### 3.4 VERIDARIUM engineering/test platform

Run Playwright browsers, agent workers, trace collection and evidence processing in a dedicated CI/staging or engineering environment. Use synthetic tenants and disposable data. Define its resource limits independently; do not run stress tests against live pharmacy infrastructure without explicit approval and safe test controls.

## 4. Sizing profiles and evidence status

Do not publish fixed CPU/RAM/disk recommendations as proven requirements until the corresponding profile has been tested. Maintain a versioned hardware profile for each role:

| Profile | Scope | Required recorded properties | Current sizing status |
|---|---|---|---|
| Edge-S | One pharmacy / lab | CPU, RAM, NVMe capacity and endurance, IOPS/latency, NIC, UPS, OS and service limits | NOT APPROVED — measure |
| Edge-P | One pharmacy / pilot | Same as Edge-S plus sustained POS/soak, backup/restore and WAN-outage evidence | NOT APPROVED — measure |
| Central-F | Fleet coordination for up to 100 sites | API/DB/queue/observability resources, network, storage, HA and recovery | NOT APPROVED — measure |
| AI-M | Mortarium model inference | GPU/VRAM or CPU profile, RAM, model disk, concurrency and latency | NOT APPROVED — model benchmark required |
| QA-V | VERIDARIUM runners | Browser worker concurrency, CPU/RAM, artifact storage and retention | NOT APPROVED — runner benchmark required |

For each approved profile, record vendor/model, CPU topology, RAM type/capacity, storage model/RAID/filesystem, measured IOPS and latency, network bandwidth/latency, OS/kernel, Docker/Compose versions, power/UPS assumptions, service CPU/memory limits and exact benchmark report.

A hardware profile becomes **MEASURED** only when the report contains the exact commit, environment, workload, duration, concurrency, raw artifacts, saturation observations and limitations required by the canonical benchmark. A vendor specification or static sizing estimate is not a benchmark result.

## 5. Capacity validation sequence

1. **Single Edge lab:** validate one pharmacy with synthetic data, one Edge host, three cashier sessions and the approved local workflow mix.
2. **Single Edge soak/recovery:** run the approved sustained workload; test backup, isolated restore and Central/WAN outage.
3. **Multi-Edge pilot:** validate 5 sites, then 20 and 50 only after the previous gates pass. Confirm tenant/site identity, synchronization and isolation.
4. **Fleet-scale test:** exercise up to 100 synthetic Edge identities, including controlled reconnect bursts, backlog replay and Central saturation.
5. **AI isolation test:** measure Mortarium independently, then run a bounded mixed workload and prove AI saturation does not degrade POS or synchronization SLOs.
6. **VERIDARIUM isolation test:** validate runner concurrency and evidence storage outside the live pharmacy resource pool.

The fleet rollout sequence in the Ansible plan is an operational rollout proposal; it is not a substitute for these capacity tests.

## 6. Workload assumptions that must not be invented

The benchmark does not currently establish:
- actual concurrent authenticated users or active sessions;
- role split and shift overlap among six employees;
- manager workstation active-session overlap;
- visitor arrival curve or peak-hour multiplier;
- visit-to-sale conversion and basket distribution;
- endpoint calls per business journey;
- AI requests per visit/task, AI concurrency or context size;
- Central sync event rate, payload distribution or reconnect correlation;
- required availability, RPO/RTO, retention and regional data-residency targets.

Keep these values as **NOT SPECIFIED** until approved by pharmacy operations or measured in a representative pilot. Do not translate 20,000 visits/day into RPS, VUs, AI calls or server count by guesswork.

## 7. Relationship to Ansible and deployment

Ansible inventories must identify the deployment role (Central, Edge, AI or engineering runner), hardware profile, site identity, storage paths, network/VPN profile and backup destination. Secrets and live host details remain outside Git.

Ansible preflight should reject:
- missing or unapproved hardware profile;
- insufficient free disk or unsupported OS/runtime versions;
- missing site identity or duplicated Edge identity;
- absent backup destination or failed backup-age checks;
- invalid image digest or missing required secrets;
- unapproved concurrency/resource settings for AI or runner workloads.

The current Ansible starter rollout is limited to 1–10 sites. The 100-site architecture target does not authorize changing that guard. Fleet limits change only after explicit engineering review and staged acceptance.

## 8. Acceptance gates

A production hardware profile is accepted only when:
- the exact host and software versions are recorded;
- representative synthetic workload and concurrency are approved;
- API, database, cache, sync and POS business invariants pass;
- CPU, memory, storage, network and queue saturation are measured;
- backup and isolated restore are demonstrated;
- Central/WAN outage and recovery behavior are verified;
- telemetry is correlated and redacted;
- Mortarium and VERIDARIUM resource isolation is demonstrated where applicable;
- benchmark report and remediation backlog are retained against an exact commit.

**Current conclusion:** the repository defines a 100-pharmacy business target and a Central/Edge deployment model. It does not yet establish final CPU, RAM, storage, GPU, server counts or production capacity. Those decisions remain NOT APPROVED until representative lab/pilot measurements exist.
