# orjson security migration

**Status:** Temporary mitigation under review  
**Scope:** Python runtime dependencies in Pharmaviyum ERP  
**Reviewed:** 2026-12-11

## Finding

The committed dependency graph resolved `orjson==3.13.0` transitively through:

- `langgraph-checkpoint-postgres`
- `langgraph-sdk`
- `langsmith`

The repository does not directly import `orjson`, but third-party packages may. On 2026-12-11, the CI `pip-audit` job reported four advisories against this resolved version. The public disclosure describes memory corruption during serialization and unsafe deserialization behavior; upstream had no fixed release at review time.

References:

- Trail of Bits disclosure: https://blog.trailofbits.com/2026/12/10/unpatched-critical-vulnerabilities-in-orjson/
- Temporary compatibility fork: https://github.com/trailofbits/meteorjson
- OSV/PyPA advisory database: https://osv.dev/list?ecosystem=PyPI&q=orjson

## Mitigation in this change

The proposed dependency configuration:

1. Adds `meteorjson[orjson]>=3.12,<4` as a direct runtime dependency. The extra installs the compatibility import hook for downstream libraries that still execute `import orjson`.
2. Sets `tool.uv.exclude-dependencies = ["orjson"]` so uv does not install the vulnerable upstream distribution transitively.
3. Regenerates `uv.lock` through the repository's canonical `Regenerate uv.lock` workflow.

Do not downgrade upstream `orjson` as a workaround. The disclosed issues affect older versions too.

## Required verification

Before merging, CI must demonstrate all of the following on the commit containing the regenerated lockfile:

- `uv sync --frozen` succeeds on CPython 3.15.
- `uv tree --frozen --invert --package meteorjson` shows the selected package graph.
- `uv tree --frozen --invert --package orjson` does not resolve an upstream `orjson` distribution.
- `python -m pip show orjson` confirms that the original distribution is not installed; `meteorjson-orjson` compatibility package is expected.
- Third-party imports that expect the `orjson` module resolve to the compatibility shim in an isolated runtime test.
- The full unit, integration, RAG regression, Docker smoke, frontend, and CPython 3.15 compatibility workflows pass.
- `pip-audit` no longer reports the four upstream orjson advisories.

The lockfile generation job resolving successfully is not a substitute for these runtime checks.

## Lifecycle and rollback

`meteorjson` is a temporary fork. Trail of Bits states that its announced maintenance window ends on **2027-05-31** and does not guarantee maintenance or a handoff after that date.

Track upstream dependency releases and remove the compatibility shim once all transitive consumers stop requiring `orjson`, or migrate those consumers to maintained JSON implementations. Reassess before the maintenance window ends.

Rollback must not reintroduce vulnerable upstream `orjson` into a production runtime. If the compatibility shim proves incompatible, block deployment and use a maintained alternative or a reviewed vendored patch rather than reverting blindly.
