"""HTTP adapter for a private Hugging Face Text Embeddings Inference reranker."""

from __future__ import annotations

import math
from typing import Any

import httpx

from .ports import RerankerPort
from .schemas import RetrievalResult


class TextEmbeddingsInferenceReranker(RerankerPort):
    """Call a TEI-compatible cross-encoder endpoint without changing retrieval data."""

    def __init__(
        self,
        *,
        endpoint: str,
        api_key: str | None = None,
        timeout_seconds: float = 10.0,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        normalized_endpoint = endpoint.rstrip("/")
        self.endpoint = (
            normalized_endpoint
            if normalized_endpoint.endswith("/rerank")
            else f"{normalized_endpoint}/rerank"
        )
        self.api_key = api_key
        self.timeout_seconds = timeout_seconds
        self.client = client

    async def rerank(
        self, *, query: str, results: list[RetrievalResult], top_k: int
    ) -> list[RetrievalResult]:
        if top_k <= 0:
            raise ValueError("top_k must be positive")
        if not results:
            return []

        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"

        payload = {
            "query": query,
            "texts": [result.chunk.content for result in results],
            "raw_scores": False,
            "return_text": False,
            # Do not truncate clinical evidence: an overlong input must fail
            # and let PgVectorStore retain the original RRF ordering.
            "truncate": False,
        }

        if self.client is not None:
            response = await self.client.post(
                self.endpoint, json=payload, headers=headers
            )
        else:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.post(
                    self.endpoint, json=payload, headers=headers
                )
        response.raise_for_status()

        ranked = response.json()
        if not isinstance(ranked, list) or len(ranked) != len(results):
            raise ValueError("TEI reranker returned an incomplete ranking")

        scores_by_index: dict[int, float] = {}
        for item in ranked:
            if not isinstance(item, dict):
                raise ValueError("TEI reranker returned an invalid ranking item")
            index = item.get("index")
            score_value = item.get("score")
            if isinstance(index, bool) or not isinstance(index, int):
                raise ValueError("TEI reranker returned an invalid result index")
            if index < 0 or index >= len(results) or index in scores_by_index:
                raise ValueError("TEI reranker returned a duplicate or unknown index")
            try:
                score = float(score_value)
            except (TypeError, ValueError) as exc:
                raise ValueError("TEI reranker returned a non-numeric score") from exc
            if not math.isfinite(score):
                raise ValueError("TEI reranker returned a non-finite score")
            scores_by_index[index] = score

        if len(scores_by_index) != len(results):
            raise ValueError("TEI reranker omitted one or more candidates")

        ordered = sorted(
            scores_by_index.items(), key=lambda item: (-item[1], item[0])
        )
        return [
            RetrievalResult(
                chunk=results[index].chunk,
                score=results[index].score,
                retrieval_method="reranked",
                rerank_score=score,
            )
            for index, score in ordered[: min(top_k, len(results))]
        ]
