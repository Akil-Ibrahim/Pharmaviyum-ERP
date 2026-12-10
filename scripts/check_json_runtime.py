"""Fail fast if the vulnerable upstream orjson distribution returns to the runtime."""

from importlib.metadata import PackageNotFoundError, version

import meteorjson


def main() -> None:
    meteorjson_version = version("meteorjson")
    compatibility_version = version("meteorjson-orjson")

    try:
        upstream_version = version("orjson")
    except PackageNotFoundError:
        upstream_version = None

    if upstream_version is not None:
        raise SystemExit(
            f"Vulnerable upstream orjson distribution is installed: {upstream_version}"
        )

    if meteorjson_version != "3.13.0":
        raise SystemExit(
            f"Unexpected meteorjson version: {meteorjson_version}; expected 3.13.0"
        )

    if not compatibility_version.startswith("0.1."):
        raise SystemExit(
            "Unexpected meteorjson-orjson compatibility package version: "
            f"{compatibility_version}"
        )

    # The startup hook must redirect legacy imports used by transitive dependencies.
    import orjson

    if orjson is not meteorjson:
        raise SystemExit("The legacy 'orjson' import did not resolve to meteorjson")

    payload = {"pharmacy": "synthetic", "active": True, "items": [1, 2, 3]}
    encoded = orjson.dumps(payload, option=orjson.OPT_SORT_KEYS)
    expected = b'{"active":true,"items":[1,2,3],"pharmacy":"synthetic"}'
    if encoded != expected or orjson.loads(encoded) != payload:
        raise SystemExit("meteorjson compatibility JSON round-trip failed")

    # Import the direct transitive consumers after the startup hook is installed.
    import langgraph_sdk  # noqa: F401
    import langsmith  # noqa: F401

    print(
        "JSON runtime security check passed: "
        f"meteorjson={meteorjson_version}, "
        f"meteorjson-orjson={compatibility_version}, "
        "upstream orjson distribution absent, legacy import redirected."
    )


if __name__ == "__main__":
    main()
