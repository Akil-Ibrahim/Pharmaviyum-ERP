"""AI layer configuration — Pydantic settings."""

from __future__ import annotations

from typing import Literal
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import AliasChoices, Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class OllamaSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="OLLAMA_")
    base_url: str = "http://localhost:11434"
    fast_model: str = "qwen3.5:9b"
    main_model: str = "qwen3.5:9b"
    complex_model: str = "qwen3.5:9b"
    embedding_model: str = "mxbai-embed-large"
    reranker_model: str = "bge-reranker-v2-m3"
    timeout_seconds: float = 60.0
    temperature: float = 0.1


class GroqSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="GROQ_")
    api_key: SecretStr | None = None
    model: str = "llama-3.1-70b-versatile"
    fast_model: str = "llama-3.1-8b-instant"
    timeout_seconds: float = 30.0
    temperature: float = 0.1


class QwenSettings(BaseSettings):
    """QwenCloud OpenAI-compatible API settings and demo cost guard."""

    model_config = SettingsConfigDict(env_prefix="QWEN_")
    api_key: SecretStr | None = None
    base_url: str = "https://ap-southeast-1.maas.qwencloudapi.com/compatible-mode/v1"
    model: str = "qwen3.8-flash"
    fast_model: str = "qwen3.8-flash"
    complex_model: str = "qwen3.8-flash"
    timeout_seconds: float = 30.0
    temperature: float = 0.1
    max_output_tokens: int = 500
    free_quota_only: bool = False


class OpenAISettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="OPENAI_")
    api_key: SecretStr | None = None
    model: str = "gpt-4o-mini"
    complex_model: str = "gpt-4o"
    embedding_model: str = "text-embedding-3-small"
    embedding_dimensions: int = 1024
    timeout_seconds: float = 30.0
    temperature: float = 0.1


class GeminiSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="GEMINI_")
    api_key: SecretStr | None = None
    model: str = "gemini-3.5-flash"
    fast_model: str = "gemini-3.5-flash-lite"
    complex_model: str = "gemini-2.5-pro"
    embedding_model: str = "gemini-embedding-001"
    embedding_dimensions: int = 1024
    timeout_seconds: float = 30.0
    temperature: float = 0.1


class AnthropicSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="ANTHROPIC_")
    api_key: SecretStr | None = None
    model: str = "claude-3-5-sonnet-20241022"
    timeout_seconds: float = 30.0
    temperature: float = 0.1


class RedisSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="REDIS_")
    url: str = "redis://localhost:6379/0"
    cache_ttl_seconds: int = 86400 * 30
    embedding_cache_ttl: int = 86400 * 30
    prompt_cache_ttl: int = 86400 * 7
    memory_ttl: int = 86400 * 7


class PgVectorSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="PGVECTOR_")
    database_url: SecretStr = Field(
        default=SecretStr(
            "postgresql+asyncpg://postgres:postgres@localhost:5432/pharmaviyum"
        ),
        validation_alias=AliasChoices("PGVECTOR_DATABASE_URL", "DATABASE_URL"),
    )
    table_name: str = "document_chunks"
    hnsw_m: int = 16
    hnsw_ef_construction: int = 200
    hnsw_ef_search: int = 100
    vector_dimensions: int = 1024

    @field_validator("database_url")
    @classmethod
    def normalize_database_url(cls, value: SecretStr) -> SecretStr:
        # This URL is consumed by psycopg's LangGraph checkpointer, not asyncpg.
        # Keep libpq/psycopg's sslmode parameter and remove asyncpg-incompatible
        # channel_binding when a provider supplies a libpq-style connection URL.
        url = value.get_secret_value()
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql://", 1)
        elif url.startswith("postgresql+asyncpg://"):
            url = url.replace("postgresql+asyncpg://", "postgresql://", 1)
        parts = urlsplit(url)
        query = [
            (key, item)
            for key, item in parse_qsl(parts.query, keep_blank_values=True)
            if key.lower() != "channel_binding"
        ]
        return SecretStr(urlunsplit(parts._replace(query=urlencode(query))))


class LangSmithSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="LANGSMITH_")
    enabled: bool = False
    api_key: SecretStr | None = None
    project: str = "pharmaviyum-pharmacist-agent"
    endpoint: str | None = None


class OTelSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="OTEL_")
    enabled: bool = False
    exporter_endpoint: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "OTEL_EXPORTER_OTLP_ENDPOINT", "OTEL_EXPORTER_ENDPOINT"
        ),
    )
    service_name: str = "pharmaviyum-ai"
    sample_rate: float = Field(
        default=0.1,
        ge=0.0,
        le=1.0,
        validation_alias=AliasChoices("OTEL_SAMPLE_RATE", "OTEL_TRACES_SAMPLE_RATE"),
    )


class RAGSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="RAG_")
    max_chunk_tokens: int = 512
    chunk_overlap: int = 50
    top_k: int = 10
    max_context_docs: int = 12
    max_rewrites: int = 2
    max_query_variations: int = 2
    rerank_top_n: int = Field(default=5, ge=1)
    reranker_enabled: bool = False
    reranker_endpoint: str | None = None
    reranker_api_key: SecretStr | None = None
    reranker_timeout_seconds: float = Field(default=10.0, gt=0)
    rrf_k: int = Field(default=60, ge=1)
    similarity_threshold: float = 0.70
    enable_hyde: bool = True
    enable_multi_query: bool = True
    enable_contextual_compression: bool = True
    default_languages: list[str] = ["vi", "en", "ru", "ar", "th", "id"]

    @model_validator(mode="after")
    def validate_reranker_configuration(self) -> "RAGSettings":
        if self.reranker_enabled:
            if not self.reranker_endpoint:
                raise ValueError(
                    "RAG_RERANKER_ENDPOINT is required when reranking is enabled"
                )
            if not self.reranker_endpoint.startswith(("http://", "https://")):
                raise ValueError("RAG_RERANKER_ENDPOINT must use HTTP or HTTPS")
        return self


class TokenBudgetSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="AI_TOKEN_")
    max_input_tokens: int = 6000
    max_output_tokens: int = 500
    safety_margin_tokens: int = 256


class AgentSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="AGENT_")
    max_iterations: int = 5
    max_history_messages: int = 10
    summarization_threshold: int = 20
    enable_checkpointer: bool = True
    enable_hitl: bool = True
    safety_score_threshold: float = 0.9
    streaming_timeout_seconds: float = 60.0


class HalalSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="HALAL_")
    default_country: str = "SA"
    default_fiqh: Literal[
        "Hanafi", "Shafii", "Maliki", "Hanbali", "Ja'fari", "Zaydi"
    ] = "Hanbali"
    enable_istihalah_check: bool = True
    enable_darurah_exception: bool = True
    strict_mode: bool = True


class MCPSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="MCP_")
    server_name: str = "pharmaviyum-mcp"
    server_version: str = "1.0.0"
    tool_timeout_seconds: float = 30.0
    max_retries: int = 3
    circuit_breaker_threshold: int = 5
    circuit_breaker_timeout: float = 60.0
    enable_rbac: bool = True
    enable_analytics: bool = True


class AISettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    ollama: OllamaSettings = Field(default_factory=OllamaSettings)
    groq: GroqSettings = Field(default_factory=GroqSettings)
    qwen: QwenSettings = Field(default_factory=QwenSettings)
    openai: OpenAISettings = Field(default_factory=OpenAISettings)
    anthropic: AnthropicSettings = Field(default_factory=AnthropicSettings)
    gemini: GeminiSettings = Field(default_factory=GeminiSettings)
    redis: RedisSettings = Field(default_factory=RedisSettings)
    pgvector: PgVectorSettings = Field(default_factory=PgVectorSettings)
    langsmith: LangSmithSettings = Field(default_factory=LangSmithSettings)
    otel: OTelSettings = Field(default_factory=OTelSettings)
    rag: RAGSettings = Field(default_factory=RAGSettings)
    token_budget: TokenBudgetSettings = Field(default_factory=TokenBudgetSettings)
    agent: AgentSettings = Field(default_factory=AgentSettings)
    halal: HalalSettings = Field(default_factory=HalalSettings)
    mcp: MCPSettings = Field(default_factory=MCPSettings)

    environment: Literal["development", "staging", "production"] = "development"
    log_level: str = "INFO"
    enable_telemetry: bool = True
    use_cloud_llm: bool = False
    cloud_llm_provider: Literal["gemini", "groq", "qwencloud"] = "gemini"
    cors_origins: list[str] = Field(default_factory=list)

    @field_validator("environment")
    @classmethod
    def validate_environment(cls, v: str) -> str:
        allowed = {"development", "staging", "production"}
        if v not in allowed:
            raise ValueError(f"environment must be one of {allowed}")
        return v


settings = AISettings()
