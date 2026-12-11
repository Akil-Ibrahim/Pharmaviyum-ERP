from __future__ import annotations

import re
import sys
from pathlib import Path

WORKFLOWS_DIR = Path(".github/workflows")
USES_LINE = re.compile(
    r"^\s*(?:-\s*)?uses:\s*(?P<target>[^\s#]+)(?:\s+#\s*(?P<comment>.*))?\s*$"
)
FULL_SHA = re.compile(r"^[0-9a-fA-F]{40}$")
VERSION_COMMENT = re.compile(r"(?:v\d+(?:\.\d+){0,2}|\d+\.\d+(?:\.\d+)?)")


def main() -> int:
    failures: list[str] = []
    scanned = 0

    for workflow in sorted((*WORKFLOWS_DIR.rglob("*.yml"), *WORKFLOWS_DIR.rglob("*.yaml"))):
        for line_number, line in enumerate(workflow.read_text(encoding="utf-8").splitlines(), 1):
            if "uses:" not in line:
                continue
            match = USES_LINE.match(line)
            if not match:
                failures.append(f"{workflow}:{line_number}: cannot parse uses reference")
                continue

            target = match.group("target")
            if target.startswith("./"):
                continue
            if target.startswith("docker://"):
                failures.append(
                    f"{workflow}:{line_number}: container actions must use an immutable image digest"
                )
                continue

            scanned += 1
            action, separator, reference = target.rpartition("@")
            if not separator or not FULL_SHA.fullmatch(reference):
                failures.append(
                    f"{workflow}:{line_number}: {target} is not pinned to a full 40-character commit SHA"
                )
                continue

            version_comment = match.group("comment") or ""
            if not VERSION_COMMENT.search(version_comment):
                failures.append(
                    f"{workflow}:{line_number}: {action} must retain a human-readable release version comment"
                )

    if failures:
        print("GitHub Actions pin policy failed:")
        for failure in failures:
            print(f" - {failure}")
        return 1

    print(f"GitHub Actions pin policy passed: {scanned} immutable action references checked.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
