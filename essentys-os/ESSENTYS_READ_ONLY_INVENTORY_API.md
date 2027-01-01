# ESSENTYS Read-only Inventory API Contract

- **Status:** proposed contract for the first implementation milestone.
- **Implementation status:** not implemented by this document.
- **Related:** [Management Layer Architecture](MANAGEMENT_LAYER_ARCHITECTURE.md), [UI and Management API Architecture](ESSENTYS_UI_AND_API_ARCHITECTURE.md).

## 1. Purpose and security boundary

The first ESSENTYS API milestone exposes a read-only view of existing pharmacy records and registered Pharmacy Edge installations. It must not enroll/revoke nodes, change pharmacy records, run Ansible, execute shell commands, or trigger deployments.

The existing `PharmacyMembership` model authorizes access to pharmacy business data. It does not grant infrastructure-administration permission. Until a dedicated ESSENTYS capability model is implemented and reviewed, both endpoints below require the existing active-superuser dependency (`CurrentSuperuser`). This is a conservative bootstrap restriction, not the final ESSENTYS RBAC design.

Do not accept a client-supplied pharmacy scope that can broaden the caller's access. The node query must always constrain by the pharmacy ID in the path.

## 2. Endpoints

### `GET /api/v1/essentys/pharmacies`

Returns the pharmacy records visible to an authorized ESSENTYS infrastructure administrator.

Response item fields:

| Field | Type | Meaning |
|---|---|---|
| `id` | integer | Canonical `Pharmacy.id` |
| `code` | string | Existing pharmacy code |
| `name` | string | Pharmacy display name |
| `is_active` | boolean | Business record active flag |

Do not return address, timezone, credentials, membership data or unrelated pharmacy business information unless a separately reviewed UI requirement needs them.

### `GET /api/v1/essentys/pharmacies/{pharmacy_id}/edge-nodes`

Returns registered Edge nodes belonging to exactly one pharmacy.

Response item fields:

| Field | Type | Meaning |
|---|---|---|
| `node_id` | UUID string | Public Edge node identity |
| `display_name` | string | Operator-facing node name |
| `is_active` | boolean | Whether the Edge credential is currently active |
| `created_at` | timestamp | Registration time |
| `last_event_received_at` | timestamp or null | Last accepted synchronization event time |
| `revoked_at` | timestamp or null | Credential revocation time |

Do not expose the internal integer primary key, `credential_hash`, bearer credentials, inbox payloads, or event business data.

## 3. State semantics

The existing `PharmacyEdgeNode.last_seen_at` is updated by the synchronization event ingress when an authenticated Edge event is accepted (including an idempotent duplicate). It is not a dedicated heartbeat and does not establish host reachability, operating-system health, service readiness or ERP health.

Therefore:

- `is_active` describes credential registration/revocation state only.
- `last_event_received_at` describes the last accepted event timestamp only.
- Do not return `healthy`, `online`, `ready` or `degraded` based solely on these fields.
- If no event has been received, return null for `last_event_received_at`; do not fabricate an observation.
- A future host-health model must identify its probe source, observation time, freshness policy and failure semantics independently.

## 4. Authorization and error behavior

- Missing or invalid authentication: existing authentication dependency returns 401.
- Authenticated non-superuser: 403 for both endpoints in this bootstrap phase.
- Unknown `pharmacy_id`: 404.
- Existing pharmacy with no registered Edge nodes: 200 with an empty `items` array.
- Cross-pharmacy access: impossible through query composition; the node query filters by the path `pharmacy_id`.
- No write methods are part of this API contract.

The 403 bootstrap policy must be replaced only after an explicit ESSENTYS capability and site-scope model is implemented, with positive and negative authorization tests. Do not equate a generic pharmacy membership or global superuser flag with the final long-term infrastructure RBAC design.

## 5. Query and response requirements

- Use the existing async SQLAlchemy session dependency.
- Use explicit Pydantic response schemas; do not serialize ORM objects wholesale.
- Order pharmacies by stable canonical ID or code; order nodes by registration time and stable ID.
- Keep queries bounded. If fleet size grows beyond a small operational page, add explicit pagination with a documented maximum page size.
- Use `Cache-Control: no-store` unless a security-reviewed caching policy is introduced.
- Do not return credentials, hashes, event payloads, IP addresses or unrelated personal/business data.
- Do not write audit events for read-only list operations unless the existing audit policy explicitly requires access logging.

## 6. Required tests before merge

### Authentication and authorization
- Unauthenticated caller receives 401.
- Active superuser can list pharmacies.
- Active superuser can list Edge nodes for a pharmacy.
- Non-superuser with active PharmacyMembership receives 403.
- Non-superuser without membership receives 403.
- Revoked/inactive user cannot access either endpoint.

### Tenant and data isolation
- A node from pharmacy B never appears in pharmacy A's response.
- Unknown pharmacy ID returns 404.
- Empty node registry returns an empty list.
- Response does not contain credential hashes, raw credentials, internal node PKs or inbox payloads.

### State correctness
- Null `last_seen_at` remains null.
- `last_seen_at` is represented as `last_event_received_at`, not as host health.
- No response emits `healthy` or `online` based only on `is_active` or event receipt time.

### Non-interference
- GET requests do not mutate records.
- The endpoints do not call Edge enrollment/revocation services, SSH, Ansible, shell commands or deployment runners.

## 7. Frontend integration

The ESSENTYS UI may render these resources as:

- **Pharmacy Sites:** pharmacy code, name and business active flag.
- **Registered Edge Nodes:** display name, credential state, registration timestamp and last accepted event timestamp.

The UI must label the event timestamp precisely (for example, “Last event received”), not “Last heartbeat” or “Last online”. It must not offer enroll, revoke, deploy or restart controls in this read-only milestone.

## 8. Exit criteria

This milestone is complete only when:

1. The two endpoints are implemented in the existing FastAPI v1 router.
2. Response schemas expose only the approved fields.
3. Authentication, authorization, cross-pharmacy isolation and non-interference tests pass.
4. Frontend uses the existing authentication contract and renders the read-only data accurately.
5. CI passes for the exact PR head commit.

Until those conditions are met, this document describes a target contract, not an available feature.
