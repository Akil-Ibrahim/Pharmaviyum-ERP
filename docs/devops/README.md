# DevOps & Production Engineering — Pharmaviyum ERP/CRM

## Purpose

This document defines the production engineering roadmap for Pharmaviyum ERP/CRM. The target planning scenario is 100 pharmacies, 200 daily visitors per pharmacy (20,000 total), six employees per pharmacy (600 total), and three POS terminals per pharmacy (300 total). AI request volume and peak concurrency are not yet specified and must be measured; visitor counts must not be treated as AI requests or concurrent sessions.

The project deliberately evolves the existing deployment model instead of introducing infrastructure for its own sake.

## Current baseline

The current delivery chain is:

```text
Pull request targeting main
    -> GitHub Actions CI / tests / security / RAG evaluation
    -> optional pre-merge Demo deployment for the single allowlisted same-repository feat/agentic-testing-demo PR
    -> merge after required checks pass
    -> automatic Demo deployment from main (workflow_dispatch is an explicit manual alternative)
    -> Demo deployment status, logs, and smoke checks

Separate Production release path: reviewed Ansible playbooks -> operator-approved pharmacy-server rollout -> site-specific health, backup/restore and rollback acceptance.
```

FastAPI Cloud hosts the public Demo only. Demo database, cache and worker services must be provisioned and operated according to the Demo deployment runbook. Production uses the same application technology stack on the pharmacy server; Ansible is the infrastructure configuration and application release mechanism. Real Production inventory, per-site credentials and live execution approvals remain outside Git. The Ansible rollout is not considered production-validated until lab/pilot and site acceptance evidence exists.

The current repository also contains an opt-in monitoring Compose stack for controlled deployments. Nginx/edge infrastructure, OpenTelemetry Collector, managed data services and multi-node orchestration are target capabilities, not assumptions about the current base deployment.

GitHub Actions is the CI quality gate. A push to `main` automatically triggers the public Demo deployment after its configured CI, environment and runtime gates pass. A separate pre-merge deployment is restricted to the non-Draft, same-repository `feat/agentic-testing-demo` PR and its exact-head checks; `workflow_dispatch` from `main` is an explicit manual alternative. These paths deploy Demo only. Public CI may validate Ansible and build Demo images. Production images are produced from the private Production source by the controlled Production release pipeline; reviewed Ansible playbooks deploy the approved immutable Production artifact to pharmacy servers after operator approval. Public CI must not connect to live pharmacy hosts.

## Target production principles

1. **Measure before scaling.** Capacity decisions must be based on load-test data and production metrics.
2. **Keep services replaceable.** Containers must be stateless where practical; persistent state belongs in managed or explicitly backed-up systems.
3. **Automate recovery.** Backups, rollback and restore procedures must be executable and tested.
4. **Observe the whole request path.** API, database, Redis, workers and AI/RAG operations need correlated telemetry.
5. **Fail safely.** Timeouts, bounded retries, circuit breakers, rate limits and graceful degradation prevent cascading failures.
6. **Secure the supply chain.** Immutable images, SBOM, provenance, dependency scanning and least privilege are release requirements.
7. **Avoid unnecessary platform complexity.** Kubernetes is an optional later stage, not a prerequisite for production readiness.

## Roadmap

### Stage 1 — Capacity & Load Testing

Establish a measurable baseline before changing infrastructure.

- Use `tests/load/k6/stage1_baseline.js` as the reproducible load-test entry point.
- Start with the current `/health` path and authenticated `/api/v1/ai/query` workload; do not load-test stale API endpoints.
- Progressively add verified CRM reads/writes, search and RAG scenarios using synthetic tenant data.
- Measure RPS, concurrent users, p50/p95/p99 latency, error rate and saturation.
- Measure PostgreSQL connections, query latency and pgvector performance.
- Measure Redis latency and Celery queue depth.
- Measure AI concurrency, model latency and timeouts.
- Record a baseline and repeat tests after every major infrastructure change.

The current k6 thresholds are initial engineering gates, not final SLOs. Recalibrate them after representative measurements.

**Exit criteria:** a reproducible load-test suite and documented capacity baseline. Business sizing assumptions and the benchmark evidence contract are defined in [`ENGINEERING_BENCHMARK_REQUIREMENTS.md`](./ENGINEERING_BENCHMARK_REQUIREMENTS.md). The translation from that workload into Central, Edge, Mortarium AI and VERIDARIUM hardware profiles is defined in [`PRODUCTION_HARDWARE_SIZING.md`](./PRODUCTION_HARDWARE_SIZING.md) · [Russian](./PRODUCTION_HARDWARE_SIZING.ru.md). Suggested concurrency steps are stress-test profiles, not traffic forecasts.

See `docs/devops/STAGE_1_LOAD_TESTING.md` for execution, variables, measurement requirements and exit criteria.

The offline synthetic RAG orchestration benchmark and its limitations are
documented in
[`STAGE_1_AI_RAG_OFFLINE_RESULTS.md`](./STAGE_1_AI_RAG_OFFLINE_RESULTS.md).

### Stage 2 — Observability

Build a unified telemetry layer around OpenTelemetry.

Target stack:

```text
FastAPI / Celery / AI
        |
OpenTelemetry SDK
        |
OpenTelemetry Collector
   |        |        |
Metrics   Traces    Logs
   |        |        |
Prometheus Tempo     Loki
        \     |     /
           Grafana
```

Track at minimum:

- API request rate and error rate.
- p50/p95/p99 latency.
- Database query and pool latency.
- Redis latency and health.
- Celery queue depth and task duration.
- RAG retrieval/generation latency.
- LLM request latency, errors and concurrency.
- Host/container CPU, memory, disk and network saturation.

Define SLI/SLO targets after Stage 1 measurements rather than inventing arbitrary numbers. Measure trace coverage, context propagation, exporter/collector failures, dropped telemetry, alert delivery and log/trace correlation; instrumentation presence alone is not proof of end-to-end observability.

**Exit criteria:** dashboards, alert rules, correlated traces and documented SLOs.

### Benchmark & Quality Gates

Use [`ENGINEERING_BENCHMARK_REQUIREMENTS.md`](./ENGINEERING_BENCHMARK_REQUIREMENTS.md) as the canonical metric and reporting contract across API, PostgreSQL/pgvector, Redis, RAG, pharmacy-specific AI, agents/MCP, security, OpenTelemetry, frontend E2E and scalability.

Keep independent gates for backend performance, data services, retrieval quality, answer/citation quality, clinical safety, agent/tool correctness, security/tenant isolation, observability, frontend workflows and recovery. Do not collapse these dimensions into a single average score. Confirmed cross-tenant leakage, unauthorized protected tool execution, sensitive telemetry exposure or critical clinical-safety failures block release.

Ragas is used only for metrics supported by the pinned installed version. Retrieval ranking metrics and pharmacy-specific clinical metrics require project evaluators and/or expert-reviewed labels; they must not be described as native Ragas metrics without verifying the API.

Every benchmark must identify commit, environment, workload, dataset, sample size, command and artifact. Distinguish MEASURED, HISTORICAL, ESTIMATED, NOT TESTED and UNAVAILABLE. Codespaces results are not production-capacity evidence.

### Stage 3 — Application Reliability

Harden request and background-work execution.

- Explicit connect/read/write/request timeouts.
- Bounded retries with exponential backoff and jitter.
- Circuit breakers around external dependencies.
- Graceful shutdown and startup/readiness handling.
- Database connection-pool limits.
- Redis connection-pool limits.
- API rate limiting and request-size limits.
- Idempotency for retried write operations where required.
- Celery task time limits and retry policies.
- Backpressure for expensive AI operations.

Avoid unbounded retries and avoid retrying non-idempotent operations blindly.

**Exit criteria:** dependency failures and traffic spikes degrade predictably instead of cascading through the system.

### Stage 4 — PostgreSQL & Redis Reliability

PostgreSQL is both the transactional database and the pgvector store, so it is a primary capacity and availability concern.

PostgreSQL:

- Connection pooling / PgBouncer where justified by measured connection pressure.
- Automated backups.
- Point-in-time recovery.
- Restore verification.
- Replication or managed PostgreSQL when availability requirements justify it.
- `pg_stat_statements` and slow-query monitoring.
- Index and autovacuum review.
- pgvector index and query-plan monitoring.

Redis:

- Define which data is cache, queue state or durable application state.
- Persistence and HA according to workload requirements.
- Monitor memory pressure and eviction policy.
- Monitor Celery broker health and queue depth.
- Select the cache/broker service according to the approved environment profile. Production uses pharmacy-server-local supporting services unless an explicitly approved site profile specifies otherwise; do not assume a hosted managed Redis endpoint.

**Exit criteria:** tested backup/restore procedure and documented failure modes for PostgreSQL and Redis.

### Stage 5 — AI/LLM Reliability

AI is a separate capacity domain and must not be allowed to saturate the core CRM API.

Target controls:

```text
Agent Harness / AI Gateway
        |
        +-- model routing
        +-- concurrency limits
        +-- per-tenant quotas
        +-- timeouts
        +-- bounded retries
        +-- circuit breaker
        +-- response/cache policy
        +-- fallback/degraded mode
```

Monitor:

- AI request rate.
- Queue depth.
- Model latency.
- Context/retrieval latency.
- Generation failures.
- Token usage and cost where applicable.
- Per-tenant concurrency.
- RAG quality and safety regression metrics.

**Exit criteria:** AI saturation cannot take down normal CRM traffic, and degraded AI behaviour is observable.

### Stage 6 — Security & Software Supply Chain

Extend the existing CI security baseline.

- Container vulnerability scanning with Trivy or an equivalent scanner.
- Dependency vulnerability scanning.
- SBOM generation and retention.
- Image provenance and signing/verification.
- Secret management through a dedicated secret store in production.
- Least-privilege runtime configuration.
- Network segmentation where required.
- WAF and edge rate limiting where internet exposure requires it.
- Automated dependency update workflow with controlled review.
- Regular base-image updates.

Never place credentials in repository files, Docker images or build logs.

**Exit criteria:** every production image has traceable provenance, an SBOM and a repeatable security verification path.

### Stage 7 — CI/CD & Release Engineering

Keep GitHub Actions as the CI gate and FastAPI Cloud as the Demo hosting/deployment target. Production application deployment is performed on pharmacy servers through the reviewed Ansible playbooks in this repository. Real host inventory, SSH access, per-site credentials and live execution approvals remain operator-controlled and outside Git.

Required capabilities:

- Immutable image identified by commit SHA/digest.
- CI gates before image publication.
- Database migration validation.
- Explicit deployment health checks.
- Automatic rollback procedure.
- Release metadata and audit trail.
- Environment separation.
- Controlled production approval.
- Deployment smoke tests.
- No bypasses such as `continue-on-error` for required checks.

Progressively evaluate canary or blue/green deployment only when the traffic and topology justify it.

**Exit criteria:** a failed release can be detected quickly and rolled back using a documented procedure.

### Stage 8 — Disaster Recovery & Production Validation

Production readiness is not complete until recovery has been tested.

- Define RPO and RTO with the business.
- Document database restore.
- Test restore from a real backup.
- Document Redis recovery expectations.
- Document application redeployment from an immutable image.
- Test dependency outages.
- Test worker failure and queue recovery.
- Run periodic load tests after infrastructure changes.
- Perform controlled failure/chaos tests where appropriate.
- Review SLOs and incident response procedures.

**Exit criteria:** the team can demonstrate recovery rather than only describing it.

## Kubernetes policy

Kubernetes is intentionally **not** part of the mandatory first eight stages.

Introduce Kubernetes only if measured requirements justify orchestration capabilities that Docker Compose + Ansible cannot provide efficiently, such as multi-node scheduling, frequent independent deployments, automated horizontal scaling or substantially larger service fleets.

The target is production reliability, not technology count.

## Target architecture

The diagram below is a **target scaling architecture**, not the currently deployed Production topology. The current Production model is an Ansible-managed pharmacy server. Moving to multiple API nodes, shared edge infrastructure and centralized observability requires separate capacity evidence and an approved deployment design.

```text
                         Internet
                            |
                     CDN / WAF / LB
                            |
                    Nginx / edge layer
                            |
                 +----------+----------+
                 |                     |
              API #1                 API #2
                 |                     |
                 +----------+----------+
                            |
                    OpenTelemetry
                            |
                       Collector
                    /       |       \
               Metrics   Traces     Logs
                  |         |          |
             Prometheus   Tempo       Loki
                    \       |       /
                       Grafana
                            |
          +-----------------+-----------------+
          |                 |                 |
      PostgreSQL          Redis            Celery
      + pgvector          / HA             workers
          |                 |                 |
          +-----------------+-----------------+
                            |
                     Agent Harness
                            |
                 RAG / MCP / LLM routing
                            |
                    Model infrastructure
```

The exact topology remains subject to capacity measurements and deployment constraints.

## Production checklist

### Reliability

- [ ] Load baseline established.
- [ ] SLOs defined from measured workload.
- [ ] Timeouts configured.
- [ ] Retry policies bounded.
- [ ] Rate limiting enabled.
- [ ] Graceful shutdown verified.
- [ ] Database pooling reviewed.
- [ ] Celery backpressure and task limits configured.

### Observability

- [ ] OpenTelemetry instrumentation enabled where required.
- [ ] Collector deployed.
- [ ] Metrics dashboards available.
- [ ] Distributed tracing available.
- [ ] Centralized logs available.
- [ ] Alert rules tested.

### Data

- [ ] Automated PostgreSQL backups.
- [ ] PITR available where required.
- [ ] Restore test completed.
- [ ] pgvector performance monitored.
- [ ] Redis recovery procedure documented.

### Security

- [ ] Container scanning enabled.
- [ ] Dependency scanning enabled.
- [ ] SBOM retained.
- [ ] Image provenance verified.
- [ ] Production secrets stored outside Git.
- [ ] Runtime least privilege verified.
- [ ] Edge/WAF controls reviewed.

### Delivery

- [ ] Immutable image releases.
- [ ] CI gates enforced.
- [ ] Migration process tested.
- [ ] Smoke tests run after deployment.
- [ ] Rollback procedure tested.
- [ ] Production approval controlled.

### Recovery

- [ ] RPO/RTO documented.
- [ ] Database restore demonstrated.
- [ ] Application redeployment demonstrated.
- [ ] Dependency failure tested.
- [ ] Incident runbook maintained.

## Engineering stages

See [Engineering Roadmap and Delivery Stages](./ENGINEERING_ROADMAP.md) for the staged delivery model, stage owners, evidence requirements and exit criteria. The roadmap separates pharmacy workflow correctness, measured capacity, observability, recovery, Mortarium quality, Edge pilot and controlled fleet expansion.

## Related documentation

- `docs/devops/STAGE_1_LOAD_TESTING.md` — Stage 1 load-test procedure.
- `docs/devops/ENGINEERING_BENCHMARK_REQUIREMENTS.md` — canonical engineering, RAG, clinical AI, agent, security, observability and scalability metrics.
- `docs/devops/PRODUCTION_HARDWARE_SIZING.md` — Central/Edge hardware sizing policy and independent AI/VERIDARIUM capacity profiles; configurations remain unapproved until measured.
- `docs/devops/ANSIBLE_HARDWARE_PROFILE_CONTRACT.md` — proposed inventory metadata, profile registry, controller preflight, hardware attestation and drift enforcement contract.
- `docs/devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.md` — staged Edge rollout: one-pharmacy production pilot, then 2–3 and 4–10 sites; fleet expansion requires separate approval.
- [Off-site backup architecture](./OFFSITE_BACKUP_ARCHITECTURE.md) · [Russian](./OFFSITE_BACKUP_ARCHITECTURE.ru.md) — Restic upload slice, remaining remote-restore work and disaster-recovery acceptance gates.
- [Restic off-site upload runbook](../../ansible/OFFSITE_BACKUP.md) — protected inputs, explicit approval and verification boundary for the first upload implementation; not a DR acceptance record.
- `docs/ai_architecture.md` — AI, RAG, memory, guardrails and MCP architecture.
- `docs/guides/ENVIRONMENT_SETUP.md` — environment configuration and deployment prerequisites.
- `docs/deployment/FASTAPI_CLOUD.md` — public Demo hosting and deployment runbook.
- `docs/guides/TESTING.md` — test and CI strategy.
- `docker-compose.monitoring.yml` — opt-in Prometheus/Grafana monitoring stack.
- `.github/workflows/ci.yml` — CI quality, security, evaluation and image build gates.


## Requirement traceability

Use [Engineering Requirements Traceability](./ENGINEERING_REQUIREMENTS_TRACEABILITY.md) as the cross-domain index linking benchmark requirements to ADRs, implementation surfaces, tests, CI evidence and runtime verification. The matrix records open release blockers and does not claim production readiness. See the [Russian version](./ENGINEERING_REQUIREMENTS_TRACEABILITY.ru.md).
