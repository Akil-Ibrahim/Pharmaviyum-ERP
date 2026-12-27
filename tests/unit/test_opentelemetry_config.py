"""Tests for OpenTelemetry configuration used by the API process."""

from __future__ import annotations

from unittest.mock import MagicMock

import pytest

from src.pharmaviyum.ai.config import OTelSettings


def test_otel_settings_accept_standard_otlp_endpoint(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("OTEL_ENABLED", "true")
    monkeypatch.setenv("OTEL_EXPORTER_OTLP_ENDPOINT", "https://otel.example.com:4317")
    monkeypatch.setenv("OTEL_SERVICE_NAME", "pharmaviyum-api")
    monkeypatch.setenv("OTEL_SAMPLE_RATE", "0.25")

    settings = OTelSettings(_env_file=None)

    assert settings.enabled is True
    assert settings.exporter_endpoint == "https://otel.example.com:4317"
    assert settings.service_name == "pharmaviyum-api"
    assert settings.sample_rate == 0.25


def test_otel_settings_accept_legacy_endpoint_name(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("OTEL_EXPORTER_ENDPOINT", "http://collector:4317")

    settings = OTelSettings(_env_file=None)

    assert settings.exporter_endpoint == "http://collector:4317"


def test_otel_settings_accept_legacy_sampling_variable(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("OTEL_TRACES_SAMPLE_RATE", "0.35")

    settings = OTelSettings(_env_file=None)

    assert settings.sample_rate == 0.35


def test_otel_sampling_rate_is_bounded():
    with pytest.raises(ValueError):
        OTelSettings(sample_rate=1.1)


def test_agent_harness_trace_id_uses_active_w3c_trace():
    from opentelemetry.sdk.trace import TracerProvider

    from src.pharmaviyum.ai.harness.agent_harness import _current_trace_id

    provider = TracerProvider()
    tracer = provider.get_tracer("test")
    with tracer.start_as_current_span("request") as span:
        expected = f"{span.get_span_context().trace_id:032x}"
        assert _current_trace_id() == expected
    provider.shutdown()


def test_otel_is_disabled_by_default(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("OTEL_ENABLED", raising=False)

    settings = OTelSettings(_env_file=None)

    assert settings.enabled is False


def test_sensitive_client_spans_are_opt_in_and_never_enabled_in_production():
    from src.pharmaviyum.observability.opentelemetry import (
        _allow_sensitive_client_instrumentation,
    )

    assert _allow_sensitive_client_instrumentation("development", True) is True
    assert _allow_sensitive_client_instrumentation("development", False) is False
    assert _allow_sensitive_client_instrumentation("production", True) is False
    assert _allow_sensitive_client_instrumentation("prod", True) is False
    assert _allow_sensitive_client_instrumentation("", True) is False
    assert _allow_sensitive_client_instrumentation("staging", True) is False


def test_custom_span_attributes_are_allowlisted():
    from src.pharmaviyum.ai.observability.tracer import ObservabilityTracer

    span = MagicMock()
    span_context = MagicMock()
    span_context.__enter__.return_value = span
    tracer = MagicMock()
    tracer.start_as_current_span.return_value = span_context
    observability = ObservabilityTracer.__new__(ObservabilityTracer)
    observability.tracer = tracer

    with observability.start_span(
        "mortarium.test",
        **{
            "ai.rag.source_count": 3,
            "ai.model_name": "test-model",
            "patient.id": 123,
            "prompt": "sensitive clinical query",
        },
    ):
        pass

    recorded = {call.args[0] for call in span.set_attribute.call_args_list}
    assert recorded == {"ai.rag.source_count", "ai.model_name"}


def test_ai_spans_only_allow_reviewed_names_and_operational_attributes():
    from src.pharmaviyum.ai.observability.tracer import (
        _safe_span_attributes,
        _safe_span_name,
    )

    assert _safe_span_name("mortarium.agent.execute") == "mortarium.agent.execute"
    assert _safe_span_name("patient-123-query") == "pharmaviyum.ai.operation"
    assert _safe_span_attributes(
        {
            "ai.model_name": "approved-model",
            "ai.execution_success": True,
            "patient.id": 123,
            "ai.prompt": "patient clinical details",
            "http.url": "https://example.test/?token=secret",
        }
    ) == {
        "ai.model_name": "approved-model",
        "ai.execution_success": True,
    }


def test_legacy_telemetry_delegates_to_the_canonical_provider(monkeypatch):
    from src.pharmaviyum.core import telemetry

    app = object()
    legacy_engine = object()
    configured = []
    monkeypatch.setattr(
        telemetry, "configure_opentelemetry", lambda target: configured.append(target)
    )

    telemetry.setup_telemetry(app=app, engine=legacy_engine)

    assert configured == [app]


def test_shutdown_keeps_global_provider_reference_and_is_idempotent(monkeypatch):
    from src.pharmaviyum.observability import opentelemetry as telemetry

    provider = MagicMock()
    monkeypatch.setattr(telemetry, "_provider", provider)
    monkeypatch.setattr(telemetry, "_shutdown", False)

    telemetry.shutdown_opentelemetry()
    telemetry.shutdown_opentelemetry()

    assert telemetry._provider is provider
    assert telemetry._shutdown is True
    provider.force_flush.assert_called_once_with(timeout_millis=5_000)
    provider.shutdown.assert_called_once_with()


def test_configure_does_not_create_a_second_provider_after_shutdown(monkeypatch):
    from src.pharmaviyum.observability import opentelemetry as telemetry

    monkeypatch.setattr(telemetry, "_shutdown", True)
    monkeypatch.setattr(telemetry.settings.otel, "enabled", True)

    assert telemetry.configure_opentelemetry(app=None) is None


def test_production_environment_aliases_are_recognized():
    from src.pharmaviyum.observability.opentelemetry import (
        _is_production_environment,
    )

    assert _is_production_environment("production") is True
    assert _is_production_environment("prod") is True
    assert _is_production_environment("development") is False
    assert _is_production_environment("test") is False


def test_sensitive_redis_and_console_exporters_are_not_registered():
    from src.pharmaviyum.core import telemetry as legacy_telemetry
    from src.pharmaviyum.observability import opentelemetry as app_telemetry

    assert not hasattr(legacy_telemetry, "RedisInstrumentor")
    assert not hasattr(legacy_telemetry, "ConsoleSpanExporter")
    assert not hasattr(app_telemetry, "RedisInstrumentor")


def test_sensitive_client_instrumentation_includes_httpx2(
    monkeypatch: pytest.MonkeyPatch,
):
    from src.pharmaviyum.observability import opentelemetry as telemetry

    calls = []
    provider = MagicMock()
    monkeypatch.setattr(telemetry, "_provider", provider)
    monkeypatch.setattr(telemetry, "_instrumented", False)
    monkeypatch.setattr(telemetry, "_shutdown", False)
    monkeypatch.setattr(telemetry.settings.otel, "enabled", True)
    monkeypatch.setattr(telemetry.settings, "environment", "development")
    monkeypatch.setenv("OTEL_INCLUDE_SENSITIVE_CLIENT_SPANS", "true")
    monkeypatch.delenv("OTEL_INCLUDE_FASTAPI_REQUEST_SPANS", raising=False)

    monkeypatch.setattr(
        telemetry.SQLAlchemyInstrumentor,
        "instrument",
        lambda self, **kwargs: calls.append("SQLAlchemy"),
    )
    monkeypatch.setattr(
        telemetry.HTTPXClientInstrumentor,
        "instrument",
        lambda self, **kwargs: calls.append("HTTPX"),
    )
    monkeypatch.setattr(
        telemetry.HTTPX2ClientInstrumentor,
        "instrument",
        lambda self, **kwargs: calls.append("HTTPX2"),
    )

    telemetry.configure_opentelemetry(app=object())

    assert calls == ["SQLAlchemy", "HTTPX", "HTTPX2"]

