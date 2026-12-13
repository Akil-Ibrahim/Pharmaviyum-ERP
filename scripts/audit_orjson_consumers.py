"""Inventory installed third-party source references to the legacy orjson API.

This is a static inventory only: a match does not prove the code path is reachable.
It complements, but does not replace, runtime import tracing and dependency review.
"""

from __future__ import annotations

import ast
import json
from importlib import metadata
from pathlib import Path
from typing import Any


TARGET = "orjson"
SOURCE_SUFFIXES = {".py", ".pyi"}
MAX_SOURCE_BYTES = 2 * 1024 * 1024


class OrjsonReferenceVisitor(ast.NodeVisitor):
    def __init__(self) -> None:
        self.references: list[dict[str, Any]] = []

    def visit_Import(self, node: ast.Import) -> None:
        for alias in node.names:
            if alias.name == TARGET or alias.name.startswith(f"{TARGET}."):
                self.references.append(
                    {"kind": "import", "line": node.lineno, "target": alias.name}
                )
        self.generic_visit(node)

    def visit_ImportFrom(self, node: ast.ImportFrom) -> None:
        if node.module and (
            node.module == TARGET or node.module.startswith(f"{TARGET}.")
        ):
            self.references.append(
                {
                    "kind": "from-import",
                    "line": node.lineno,
                    "target": node.module,
                }
            )
        self.generic_visit(node)

    def visit_Call(self, node: ast.Call) -> None:
        function = node.func
        is_dynamic_import = (
            isinstance(function, ast.Name) and function.id == "__import__"
        ) or (
            isinstance(function, ast.Attribute)
            and function.attr == "import_module"
            and isinstance(function.value, ast.Name)
            and function.value.id == "importlib"
        )
        if is_dynamic_import and node.args:
            argument = node.args[0]
            if isinstance(argument, ast.Constant) and isinstance(argument.value, str):
                target = argument.value
                if target == TARGET or target.startswith(f"{TARGET}."):
                    self.references.append(
                        {
                            "kind": "dynamic-import",
                            "line": node.lineno,
                            "target": target,
                        }
                    )
        self.generic_visit(node)


def is_editable_distribution(distribution: metadata.Distribution) -> bool:
    direct_url = distribution.read_text("direct_url.json")
    if not direct_url:
        return False
    try:
        parsed = json.loads(direct_url)
    except json.JSONDecodeError:
        return False
    return bool(parsed.get("dir_info", {}).get("editable"))


def scan_distribution(distribution: metadata.Distribution) -> tuple[list[dict[str, Any]], int]:
    name = distribution.metadata.get("Name") or "unknown"
    version = distribution.version
    results: list[dict[str, Any]] = []
    parse_errors = 0
    seen: set[Path] = set()

    for package_file in distribution.files or ():
        if Path(str(package_file)).suffix not in SOURCE_SUFFIXES:
            continue
        source_path = Path(distribution.locate_file(package_file))
        if source_path in seen:
            continue
        seen.add(source_path)
        try:
            if not source_path.is_file() or source_path.stat().st_size > MAX_SOURCE_BYTES:
                continue
            source = source_path.read_text(encoding="utf-8")
            tree = ast.parse(source, filename=str(source_path))
        except (OSError, UnicodeError):
            continue
        except SyntaxError:
            parse_errors += 1
            continue

        visitor = OrjsonReferenceVisitor()
        visitor.visit(tree)
        for reference in visitor.references:
            results.append(
                {
                    "distribution": name,
                    "version": version,
                    "file": str(package_file),
                    **reference,
                }
            )
    return results, parse_errors


def main() -> int:
    findings: list[dict[str, Any]] = []
    scanned_distributions = 0
    skipped_editable = 0
    parse_errors = 0

    distributions = sorted(
        metadata.distributions(),
        key=lambda item: (
            (item.metadata.get("Name") or "").casefold(),
            item.version,
        ),
    )
    for distribution in distributions:
        if is_editable_distribution(distribution):
            skipped_editable += 1
            continue
        scanned_distributions += 1
        references, errors = scan_distribution(distribution)
        findings.extend(references)
        parse_errors += errors

    findings.sort(
        key=lambda item: (
            item["distribution"].casefold(),
            item["file"],
            item["line"],
            item["kind"],
        )
    )
    print(
        json.dumps(
            {
                "scope": "installed non-editable distributions; .py and .pyi files",
                "static_only": True,
                "scanned_distributions": scanned_distributions,
                "skipped_editable_distributions": skipped_editable,
                "unparseable_source_files": parse_errors,
                "orjson_references": findings,
            },
            indent=2,
            sort_keys=True,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
