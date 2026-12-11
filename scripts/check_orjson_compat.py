"""Verify the temporary meteorjson compatibility shim in a fresh interpreter."""

from importlib.metadata import PackageNotFoundError, version

import meteorjson
import orjson


def main() -> None:
    meteorjson_version = version("meteorjson")
    compatibility_version = version("meteorjson-orjson")

    try:
        version("orjson")
    except PackageNotFoundError:
        pass
    else:
        raise AssertionError("The vulnerable upstream orjson distribution is installed")

    if orjson is not meteorjson:
        raise AssertionError("The orjson import did not resolve through meteorjson")

    payload = {
        "sku": "PHARMAVIYUM-CI-SMOKE",
        "quantity": 3,
        "amount": "12.50",
        "active": True,
    }
    encoded = orjson.dumps(payload)
    if not isinstance(encoded, bytes):
        raise AssertionError("orjson-compatible dumps() must return bytes")
    if orjson.loads(encoded) != payload:
        raise AssertionError("orjson-compatible loads() did not round-trip payload")

    print(
        "meteorjson compatibility OK: "
        f"meteorjson={meteorjson_version}, shim={compatibility_version}; "
        "upstream orjson distribution absent"
    )


if __name__ == "__main__":
    main()
