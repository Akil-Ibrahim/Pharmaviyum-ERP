"""Runtime architecture contracts for the public API route surface."""

from collections import defaultdict

from fastapi.routing import APIRoute

from src.pharmaviyum.api.v1 import api_v1_router


def test_api_v1_has_no_duplicate_method_path_pairs():
    """Prevent accidental duplicate endpoint registration during router composition."""
    registrations: dict[tuple[str, str], list[str]] = defaultdict(list)

    for route in api_v1_router.routes:
        if not isinstance(route, APIRoute):
            continue
        for method in route.methods or ():
            registrations[(method, route.path)].append(route.name)

    duplicates = {
        f"{method} {path}": names
        for (method, path), names in registrations.items()
        if len(names) > 1
    }

    assert not duplicates, (
        "Duplicate API route registrations detected. Keep compatibility aliases "
        "on distinct paths and document any intentional exception: "
        f"{duplicates}"
    )
