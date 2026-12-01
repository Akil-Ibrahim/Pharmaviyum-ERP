import json
from uuid import uuid4
from unittest.mock import AsyncMock

import httpx
import pytest
from pydantic import ValidationError

from src.pharmaviyum.ai.config import RAGSettings
from src.pharmaviyum.ai.mortarium_rag.reranker import (
    TextEmbeddingsInferenceReranker,
)
from src.pharmaviyum.ai.mortarium_rag.schemas import Chunk, RetrievalResult
from src.pharmaviyum.ai.mortarium_rag.vector_store import PgVectorStore


def _result(content: str) -> RetrievalResult:
    chunk = Chunk(
        id=uuid4(),
        document_id=uuid4(),
        content=content,
        chunk_index=0,
        chunk_type="general",
        metadata={
            "pharmacy_id": 7,
            "source": "drug-reference.pdf",
            "access_level": "pharmacy",
        },
        token_count=8,
    )
    return RetrievalResult(chunk=chunk, score=0.25, retrieval_method="hybrid")


@pytest.mark.asyncio
async def test_tei_reranker_sorts_by_score_and_preserves_evidence():
    results = [_result("first evidence"), _result("second evidence")]
    captured = {}

    async def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["payload"] = json.loads(request.content)
        captured["authorization"] = request.headers.get("Authorization")
        return httpx.Response(
            200,
            json=[
                {"index": 0, "score": 0.2},
                {"index": 1, "score": 0.95},
            ],
        )

    async with httpx.AsyncClient(
        transport=httpx.MockTransport(handler)
    ) as client:
        reranker = TextEmbeddingsInferenceReranker(
            endpoint="http://tei.internal/",
            api_key="test-token",
            client=client,
        )
        ranked = await reranker.rerank(
            query="Which source supports the dosage form?",
            results=results,
            top_k=1,
        )

    assert captured["url"] == "http://tei.internal/rerank"
    assert captured["authorization"] == "Bearer test-token"
    assert captured["payload"]["texts"] == [
        "first evidence",
        "second evidence",
    ]
    assert captured["payload"]["truncate"] is False
    assert len(ranked) == 1
    assert ranked[0].chunk.id == results[1].chunk.id
    assert ranked[0].chunk.content == "second evidence"
    assert ranked[0].score == results[1].score
    assert ranked[0].rerank_score == 0.95
    assert ranked[0].retrieval_method == "reranked"


@pytest.mark.asyncio
async def test_tei_reranker_rejects_incomplete_response():
    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=[{"index": 0, "score": 0.8}])

    async with httpx.AsyncClient(
        transport=httpx.MockTransport(handler)
    ) as client:
        reranker = TextEmbeddingsInferenceReranker(
            endpoint="http://tei.internal/rerank",
            client=client,
        )
        with pytest.raises(ValueError, match="incomplete"):
            await reranker.rerank(
                query="question",
                results=[_result("one"), _result("two")],
                top_k=2,
            )


def test_rag_settings_require_endpoint_when_reranker_enabled():
    with pytest.raises(ValidationError, match="RAG_RERANKER_ENDPOINT"):
        RAGSettings(reranker_enabled=True)


@pytest.mark.asyncio
async def test_vector_store_skips_remote_reranker_for_patient_scoped_search():
    reranker = AsyncMock()
    store = PgVectorStore(
        session_factory=None,
        reranker=reranker,
        rerank_top_n=3,
    )
    first = _result("patient-specific medication history")
    store.vector_search = AsyncMock(return_value=[first])
    store.bm25_search = AsyncMock(return_value=[])

    ranked = await store.hybrid_search(
        query="patient medication history",
        query_embedding=[0.1],
        top_k=5,
        filters={
            "pharmacy_id": 7,
            "access_level": "patient",
            "patient_id": 42,
        },
    )

    reranker.rerank.assert_not_awaited()
    assert ranked[0].chunk.id == first.chunk.id
