# ADR-0001: Backend Settings Consolidation Strategy

- **Status:** Accepted — migration strategy only; canonical module selection deferred
- **Date:** 2026-12-15
- **Related audit:** [Backend Settings Configuration Audit](../BACKEND_SETTINGS_CONFIGURATION_AUDIT.md)

## Context

The backend has four independently instantiated settings contexts:

1. src/pharmaviyum/config.py — legacy application, database, Redis and legacy-auth configuration.
2. src/pharmaviyum/core/config.py — modular application/security/email configuration.
3. src/pharmaviyum/shared/core/config.py — shared-core settings, instantiated indirectly by the eager shared/core/__init__.py initializer.
4. src/pharmaviyum/ai/config.py — AI provider, RAG, MCP, telemetry and application-lifecycle configuration.

The contexts differ in field names, defaults, environment case sensitivity, validation rules, URL normalization and secret handling. Consumers are split across legacy and modular authentication, the canonical SQLAlchemy engine, FastAPI startup, AI checkpointer and infrastructure clients.

A mechanical merge could change token validity/lifetime, signing-key selection, database targets, TLS behavior, Redis routing, CORS or startup failure semantics. Source defaults do not establish deployed values.

## Decision

Adopt a **contract-first, incremental migration**. Do not merge the four settings classes or delete any module in the current change.

The final canonical application-settings module is intentionally **not selected yet**. Selection is blocked on a complete field-to-consumer inventory and executable compatibility tests. This avoids choosing a module based on its name or apparent centrality rather than verified runtime ownership.

The target architecture should preserve these boundaries:

- One authoritative application/runtime settings contract for cross-cutting concerns (environment, logging, CORS and application identity).
- One authoritative database connection contract for the application engine and an explicitly documented DSN policy for the AI checkpointer.
- Explicit AI-domain settings for provider credentials, model routing, RAG, MCP and AI telemetry.
- No independent copies of shared infrastructure settings across legacy, core and shared-core modules.
- Compatibility adapters/exports during migration, with documented environment-variable aliases and a deprecation window.

## Required gates before choosing the canonical module

1. Inventory every declared field in all four contexts, including nested AI settings.
2. Record every consumer and whether it reads the value directly, passes it to another component, or only causes settings instantiation.
3. Record environment variable names, aliases and precedence, .env behavior, case sensitivity, defaults, validators and secret classification.
4. Resolve conflicting authorities for ENVIRONMENT, DATABASE_URL, Redis, CORS and JWT settings.
5. Add isolated-process tests for environment parsing, alias precedence, validation and URL normalization.
6. Add authentication compatibility tests covering legacy and modular login, token signing/verification, access and refresh expiry, refresh rotation, logout/revocation and password recovery.
7. Verify the application engine and AI checkpointer target the intended database and TLS policy in each deployment environment without exposing credentials.
8. Confirm the migration plan against Demo before any Production rollout.

## Migration sequence

1. **Inventory:** produce the field-level contract matrix and consumer map.
2. **Test:** establish current behavior with characterization tests before changing ownership.
3. **Design:** select the canonical module and publish an updated ADR with explicit field ownership and compatibility mapping.
4. **Introduce adapters:** expose the canonical values to legacy consumers without changing behavior.
5. **Migrate consumers:** move one bounded consumer group at a time; remove duplicate reads only after tests pass.
6. **Decouple package initialization:** stop eager settings construction in shared/core/__init__.py; preserve supported imports while removing the shared settings object.
7. **Deprecate aliases:** announce and retain old environment names for a measured compatibility window.
8. **Remove legacy contexts:** only after repository-wide consumer checks, tests, Demo validation and approved Production release.

## Consequences

### Positive

- Prevents accidental changes to authentication and infrastructure behavior.
- Makes configuration ownership explicit and testable.
- Separates application-wide settings from AI-domain configuration.
- Allows safe, reviewable migration with rollback points.

### Costs

- Temporary compatibility code and multiple settings contexts remain.
- The field inventory and characterization test suite require deliberate engineering effort.
- Canonical module selection is postponed until evidence is complete.

## Non-goals

- This ADR does not authorize changing secrets or deployed environment variables.
- It does not assert that current Demo or Production values are incorrect.
- It does not authorize authentication redesign, database migration or deployment changes.
- It does not claim that all settings consumers have already been exhaustively discovered.

## Revisit when

The complete field-to-consumer matrix and characterization tests are available. At that point, amend this ADR or supersede it with a decision naming the canonical module, field ownership, aliases and removal milestones.
