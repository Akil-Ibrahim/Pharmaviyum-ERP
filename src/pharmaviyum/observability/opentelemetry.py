"""OpenTelemetry tracing setup for the Pharmaviyum application.

The SDK is optional at runtime: when no OTLP endpoint is configured, spans are
still created locally but are not exported. Instrumentation never blocks app
startup when an optional exporter cannot be initialized.
"""

from __future__ import annotations

import logging
import os
from typing import Any
from urllib.parse import urlsplit

from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.httpx import (
    HTTPX2ClientInstrumentor,
    HTTPXClientInstrumentor,
)
from opentelemetry.instrumentation.sqlalchemy import SQLAlchemyInstrumentor
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.sdk.trace.sampling import ParentBased, TraceIdRatioBased

from src.pharmaviyum.ai.config import settings
from src.pharmaviyum.database import engine

logger = logging.getLogger(__name__)

_provider: TracerProvider | None = None
_instrumented = False
_shutdown = False


def _is_production_environment(environment: str | None) -> bool:
    return (environment or "").strip().lower() in {"production", "prod", "staging"}


def _allow_sensitive_client_instrumentation(
    environment: str | None, opt_in: bool
) -> bool:
    normalized = (environment or "").strip().lower()
    return (
        bool(opt_in)
        and normalized in {"development", "dev", "test"}
        and not (_is_production_environment(normalized))
    )


def configure_opentelemetry(app: Any) -> TracerProvider | None:
    """Configure process-wide tracing and instrument application dependencies."""
    global _provider, _instrumented

    if _shutdown:
        logger.warning("OpenTelemetry provider has already been shut down")
        return None

    if not settings.otel.enabled:
        logger.info("OpenTelemetry is disabled")
        return None

    if _provider is None:
        resource = Resource.create(
            {
                "service.name": settings.otel.service_name,
                "service.version": "1.0.0",
                "deployment.environment.name": settings.environment,
            }
        )
        sampler = ParentBased(root=TraceIdRatioBased(settings.otel.sample_rate))
        provider = TracerProvider(resource=resource, sampler=sampler)

        endpoint = settings.otel.exporter_endpoint
        if endpoint:
            try:
                parsed_endpoint = urlsplit(endpoint)
                if parsed_endpoint.scheme in {"http", "https"}:
                    target = parsed_endpoint.netloc
                    insecure = parsed_endpoint.scheme == "http"
                else:
                    target = endpoint
                    insecure = False
                if not target:
                    raise ValueError("OTLP gRPC endpoint must include a host and port")
                provider.add_span_processor(
                    BatchSpanProcessor(
                        OTLPSpanExporter(endpoint=target, insecure=insecure)
                    )
                )
                logger.info("OpenTelemetry OTLP exporter configured")
            except Exception:
                # Observability must not prevent the pharmacy API from starting.
                logger.exception("OpenTelemetry exporter initialization failed")
        else:
            logger.warning(
                "OpenTelemetry is enabled without an OTLP endpoint; spans will "
                "not be exported. Set OTEL_EXPORTER_ENDPOINT or "
                "OTEL_EXPORTER_OTLP_ENDPOINT."
            )

        trace.set_tracer_provider(provider)
        _provider = provider

    if not _instrumented:
        instrumentations = []
        environment = getattr(settings.environment, "value", settings.environment)
        server_opt_in = (
            os.getenv("OTEL_INCLUDE_FASTAPI_REQUEST_SPANS", "false").lower() == "true"
        )
        if _allow_sensitive_client_instrumentation(str(environment), server_opt_in):
            from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor

            instrumentations.append(
                (
                    "FastAPI",
                    lambda: FastAPIInstrumentor.instrument_app(
                        app,
                        tracer_provider=_provider,
                        excluded_urls="health,ready,metrics,openapi.json,docs,redoc",
                    ),
                )
            )
        else:
            logger.info(
                "FastAPI request auto-instrumentation disabled; enable only in "
                "development/test after verifying route and URL redaction"
            )

        sensitive_opt_in = (
            os.getenv("OTEL_INCLUDE_SENSITIVE_CLIENT_SPANS", "false").lower() == "true"
        )
        if _allow_sensitive_client_instrumentation(str(environment), sensitive_opt_in):
            instrumentations.extend(
                [
                    (
                        "SQLAlchemy",
                        lambda: SQLAlchemyInstrumentor().instrument(
                            engine=engine.sync_engine,
                            tracer_provider=_provider,
                        ),
                    ),
                    (
                        "HTTPX",
                        lambda: HTTPXClientInstrumentor().instrument(
                            tracer_provider=_provider
                        ),
                    ),
                    (
                        "HTTPX2",
                        lambda: HTTPX2ClientInstrumentor().instrument(
                            tracer_provider=_provider
                        ),
                    ),
                ]
            )
        else:
            logger.info(
                "Sensitive SQLAlchemy/HTTPX auto-instrumentation disabled; "
                "enable only in development/test with explicit opt-in"
            )
        for name, instrument in instrumentations:
            try:
                instrument()
                logger.info("OpenTelemetry %s instrumentation enabled", name)
            except Exception:
                logger.exception("OpenTelemetry %s instrumentation setup failed", name)
        _instrumented = True
    return _provider


def shutdown_opentelemetry() -> None:
    """Flush and shut down the SDK provider during application shutdown."""
    global _shutdown

    if _provider is not None and not _shutdown:
        try:
            _provider.force_flush(timeout_millis=5_000)
        except Exception:
            logger.exception("OpenTelemetry span flush failed")
        try:
            _provider.shutdown()
        except Exception:
            logger.exception("OpenTelemetry provider shutdown failed")
        # The OpenTelemetry global provider cannot be replaced safely in-process.
        # Keep the closed provider reference and prevent accidental re-creation.
        _shutdown = True
