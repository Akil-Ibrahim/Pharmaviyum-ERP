# Security Advisory: `orjson` dependency exposure

**Status:** Mitigated on `main`; temporary compatibility fork requires lifecycle monitoring  
**Reviewed:** 2026-12-13  
**Original finding:** pre-remediation dependency graph reviewed in PR #485. **Mitigation:** merged in PR #493 (`8ae0b23b0a948baca9fe68028d47965325d23684`).  
**Scope:** Python dependency graph used by the Pharmaviyum application and CI

## Executive summary

At the pre-remediation revision reviewed in PR #485, the CI dependency audit failed because the resolved environment contained `orjson==3.13.0`. The lockfile showed it was pulled transitively by at least `langgraph-sdk==0.4.14` and `langsmith==0.14.17`; the Security Scan job reported four advisories (`PYSEC-2026-4403` through `PYSEC-2026-4406`). This is historical evidence, not the current `main` dependency state.

At that historical revision, this was a real dependency security blocker, not a scanner false positive. On 2026-12-10, Trail of Bits and OpenAI publicly disclosed multiple serious vulnerabilities in upstream orjson, including memory-safety issues during serialization and unsafe JSON parsing behavior. CERT/CC independently published VU#691395 and reported heap out-of-bounds writes affecting upstream versions through 3.13.0. The public disclosure stated that no patched upstream orjson release was available at publication time. PR #493 subsequently mitigated the vulnerable upstream distribution on `main`; release-path SBOM and reachability assurance remain follow-up work, not evidence that the original dependency finding is still failing CI.

Do not downgrade to an older upstream orjson release as a workaround. The disclosed affected range includes older releases; downgrading is not a remediation.

## Dependency exposure

The pre-remediation revision reviewed in PR #485 resolved:

- `orjson==3.13.0`
- `langgraph-sdk==0.4.14` → `orjson`
- `langsmith==0.14.17` → `orjson`

The audit command is `uv run pip-audit --skip-editable`. On the reviewed CI run it failed with four findings against the single resolved `orjson` package. Other main CI jobs passed on that SHA, but the overall pipeline failed because the security job failed; downstream RAG evaluation and image publication were skipped.

## Risk and applicability

The disclosed issues are relevant where attacker-controlled or otherwise untrusted values can reach vulnerable JSON serialization or parsing paths. Pharmaviyum processes API requests, pharmacy-domain data, retrieved documents and AI-related payloads; therefore, the dependency must be treated as exposed until the complete call paths and trust boundaries have been reviewed.

The presence of the package does not, by itself, prove that a particular exploit path is reachable in this application. Conversely, the absence of a direct import in Pharmaviyum source does not remove the risk: transitive dependencies can import and use the package internally.

## Remediation decision

### Immediate containment candidate

Trail of Bits published `meteorjson`, a temporary fork that preserves the orjson 3.13 API and provides an opt-in compatibility extra for existing `orjson` imports, including imports made by dependencies. Its initial release is `3.13.0`; the project describes itself as temporary and commits to a maintenance window ending **2027-05-31**.

The documented migration pattern is:

1. Add the pinned `meteorjson[orjson]` compatibility dependency.
2. Configure uv to exclude the upstream `orjson` dependency from resolution.
3. Regenerate `uv.lock` with the repository's canonical uv version and workflow.
4. Verify that the installed environment contains `meteorjson` and its compatibility package but does **not** contain upstream `orjson`.
5. Run import, serialization, deserialization, API response, LangGraph SDK, LangSmith integration, unit, integration, RAG, CPython 3.15 compatibility and full dependency-audit checks.
6. Review output compatibility, error behavior, performance and package provenance before deployment.

Example configuration shape (not yet applied to the Pharmaviyum dependency manifest):

```toml
[project]
dependencies = [
    # Keep the version pinned and review upstream maintenance status.
    "meteorjson[orjson]==3.13.0",
]

[tool.uv]
exclude-dependencies = ["orjson"]
```

Use the current official Trail of Bits migration instructions as the source of truth; do not copy this illustrative fragment without reconciling it with the complete existing `pyproject.toml`.

### Long-term direction

Prefer removing the dependency on the orjson API where practical. The updated Trail of Bits recommendation is to use the Python standard-library `json` module or `jiter` when their APIs and performance satisfy the consuming code; evaluate parsing and serialization requirements separately rather than assuming either is a drop-in replacement. For third-party libraries that still require orjson, track upstream support and reassess the compatibility fork before its stated maintenance window ends.

## Required acceptance evidence

The original dependency exposure is mitigated on `main`. Remaining assurance and lifecycle work is tracked below:

- [x] Dependency manifest and lockfile updated together; canonical lock regeneration completed in PR #493.
- [x] Runtime dependency inspection proves upstream `orjson` is absent.
- [x] Compatibility imports work for the required transitive consumers.
- [x] JSON behavior and compatibility round-trip have regression coverage.
- [x] Unit, integration, RAG safety, frontend and CPython 3.15 CI jobs passed on the merged remediation PR.
- [x] `pip-audit` passes without suppressions or ignored findings.
- [ ] Release-path SBOM and immutable image evidence still required.
- [ ] Security review records reachability analysis for untrusted serialization/parsing paths.
- [ ] Demo and Production deployment paths are validated independently before release.

Do not add a `pip-audit` ignore, skip the scanner, or downgrade to an affected upstream version merely to make CI green.

## Current status

PR #493 merged the temporary `meteorjson[orjson]` compatibility mitigation to `main`. The canonical lockfile excludes the vulnerable upstream `orjson` distribution. CI passed `pip-audit`, the runtime compatibility guard, unit/integration/frontend checks, RAG Safety Regression and Docker smoke validation on the remediation PR. The remediation is in source and tested build environments; this does not certify a production deployment. Release-path SBOM evidence and a focused security reachability review remain outstanding. Track the temporary fork's maintenance window through **2027-05-31** and plan migration to a maintained alternative before then. The removal work is tracked in [Issue #487](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/issues/487), with a target completion before the maintenance window closes. See [ORJSON migration record](./ORJSON_MIGRATION.md).

## References

- [Trail of Bits: Unpatched critical vulnerabilities in orjson (2026-12-10; recommendation updated 2026-12-11)](https://blog.trailofbits.com/2026/12/10/unpatched-critical-vulnerabilities-in-orjson/)
- [CERT/CC VU#691395](https://kb.cert.org/vuls/id/691395)
- [Trail of Bits meteorjson repository and migration guide](https://github.com/trailofbits/meteorjson)
- [meteorjson 3.13.0 release](https://github.com/trailofbits/meteorjson/releases/tag/v3.13.0)
- [PyPI: meteorjson](https://pypi.org/project/meteorjson/)
- [CVE-2026-120506](https://www.cve.org/CVERecord?id=CVE-2026-120506)
