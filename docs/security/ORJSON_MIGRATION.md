# orjson security migration

**Status:** Temporary compatibility mitigation merged; removal plan open  
**Scope:** Python runtime dependencies in Pharmaviyum ERP  
**Reviewed:** 2026-12-13

## Historical finding (pre-remediation)

The pre-remediation dependency graph resolved `orjson==3.13.0` transitively through:

- `langgraph-checkpoint-postgres`
- `langgraph-sdk`
- `langsmith`

The repository does not directly import `orjson`, but third-party packages may. On 2026-12-11, the CI `pip-audit` job reported four advisories against this resolved version. The public disclosure describes memory corruption during serialization and unsafe deserialization behavior; upstream had no fixed release at review time.

References:

- Trail of Bits disclosure: https://blog.trailofbits.com/2026/12/10/unpatched-critical-vulnerabilities-in-orjson/
- Temporary compatibility fork: https://github.com/trailofbits/meteorjson
- OSV/PyPA advisory database: https://osv.dev/list?ecosystem=PyPI&q=orjson

## Current mitigation on `main`

PR #486 proposed an initial mitigation but was closed without merging. The effective mitigation was delivered by PR #493, merged on 2026-12-11 as commit `8ae0b23`. The current dependency configuration:

1. Adds `meteorjson[orjson]>=3.12,<4` as a direct runtime dependency. The extra installs the compatibility import hook for downstream libraries that still execute `import orjson`.
2. Sets `tool.uv.exclude-dependencies = ["orjson"]` so uv does not install the vulnerable upstream distribution transitively.
3. Regenerates `uv.lock` through the repository's canonical `Regenerate uv.lock` workflow.

Do not downgrade upstream `orjson` as a workaround. The disclosed issues affect older versions too.

## Verification evidence

PR #493's CI verified the mitigation on its reviewed commit. The canonical lockfile and current `main` dependency configuration were re-inspected on 2026-12-11. The following checks are required to remain green for subsequent changes:

- `uv sync --frozen` succeeds on CPython 3.15.
- `uv tree --frozen --invert --package meteorjson` shows the selected package graph.
- `uv tree --frozen --invert --package orjson` does not resolve an upstream `orjson` distribution.
- `python -m pip show orjson` confirms that the original distribution is not installed; `meteorjson-orjson` compatibility package is expected.
- Third-party imports that expect the `orjson` module resolve to the compatibility shim in an isolated runtime test.
- The full unit, integration, RAG regression, Docker smoke, frontend, and CPython 3.15 compatibility workflows pass.
- `pip-audit` no longer reports the four upstream orjson advisories.

The lockfile generation job resolving successfully is not a substitute for these runtime checks.

## Current source and lockfile inventory (2026-12-11)

The current `main` revision has the following observable state:

- `pyproject.toml` still declares `meteorjson[orjson]>=3.12,<4` as a direct runtime dependency.
- `tool.uv.exclude-dependencies = ["orjson"]` remains enabled.
- `uv.lock` resolves `meteorjson==3.13.0` and `meteorjson-orjson==0.1.0`; it contains no package entry for the vulnerable upstream `orjson` distribution.
- `langgraph-sdk==0.4.14` and `langsmith==0.14.17` remain in the lockfile. Their current locked dependency arrays do not list `orjson` as a required dependency. This does not rule out optional imports or runtime import attempts.
- Repository search found no first-party application import of `orjson`; the explicit import is in the compatibility verification script.

The original advisory and dependency chain describe the pre-remediation lockfile. Do not present that historical `orjson==3.13.0` installation as the current locked state.

The remaining unknown is which installed third-party modules actually attempt `import orjson` in the supported runtime, and whether those code paths are reachable in Pharmaviyum workflows. A lockfile dependency graph alone cannot answer this. Before removing the shim:

1. Inspect installed wheel/source files for `import orjson` and `from orjson` across the complete frozen production dependency set.
2. Instrument isolated unit, integration, RAG and representative runtime workflows to record actual `orjson` import attempts and their importing distributions.
3. Classify each consumer as required, optional/unreachable, or replaceable; capture exact versions and call paths.
4. Prefer maintained upstream releases that no longer require the compatibility shim. Use the standard-library `json` or `pydantic-core` only where semantics, serialization options and performance are verified against the real call sites.
5. Remove the shim in a dedicated change, regenerate the lockfile, verify the full runtime import surface and publish an SBOM/provenance artifact.

Do not remove `meteorjson` solely because the current lockfile lacks an upstream `orjson` package entry: the compatibility import hook is still intentionally installed and its consumers have not yet been exhaustively identified.
## Lifecycle and rollback

`meteorjson` is a temporary fork. Trail of Bits states that its announced maintenance window ends on **2027-05-31** and does not guarantee maintenance or a handoff after that date.

Track the removal work in [Issue #487](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/issues/487), with a target completion before **2027-05-31**. The issue covers consumer inventory, replacement selection, lockfile/SBOM verification and runtime regression evidence.

Track upstream dependency releases and remove the compatibility shim once all transitive consumers stop requiring `orjson`, or migrate those consumers to maintained JSON implementations. Reassess before the maintenance window ends.

Rollback must not reintroduce vulnerable upstream `orjson` into a production runtime. If the compatibility shim proves incompatible, block deployment and use a maintained alternative or a reviewed vendored patch rather than reverting blindly.
