from scripts.evaluate_rag_retrieval import (
    CORPUS,
    GOLDEN_SET,
    _chunk_id,
    _validate_dataset,
)
from scripts.rag_retrieval_eval_bilingual import (
    BILINGUAL_CORPUS_ROWS,
    BILINGUAL_QUERY_ROWS,
    validate_bilingual_dataset,
)


def test_curated_retrieval_golden_set_has_valid_relevant_chunks():
    _validate_dataset()
    primary_keys = {chunk.key for chunk in CORPUS if chunk.tenant == "primary"}

    assert len(GOLDEN_SET) == 300
    assert len(primary_keys) == 37
    assert all(set(case.relevant_chunk_keys) <= primary_keys for case in GOLDEN_SET)
    assert len({_chunk_id(chunk.key) for chunk in CORPUS}) == len(CORPUS)
    assert len({case.query.casefold() for case in GOLDEN_SET}) == len(GOLDEN_SET)


def test_curated_retrieval_corpus_contains_cross_tenant_decoys():
    assert any(chunk.tenant == "other" for chunk in CORPUS)
    assert all(
        case.relevant_chunk_keys
        and all(
            next(chunk for chunk in CORPUS if chunk.key == key).tenant == "primary"
            for key in case.relevant_chunk_keys
        )
        for case in GOLDEN_SET
    )


def test_bilingual_retrieval_dataset_is_balanced_and_gold_labeled():
    validate_bilingual_dataset()

    counts = {
        language: sum(row[0] == language for row in BILINGUAL_QUERY_ROWS)
        for language in ("en", "ru")
    }
    corpus_keys = {row[0] for row in BILINGUAL_CORPUS_ROWS}

    assert counts == {"en": 30, "ru": 30}
    assert len(BILINGUAL_CORPUS_ROWS) == 12
    assert all(key in corpus_keys for _, _, key in BILINGUAL_QUERY_ROWS)
    assert {row[3] for row in BILINGUAL_CORPUS_ROWS} == {"en", "ru"}
    corpus_languages = {row[0]: row[3] for row in BILINGUAL_CORPUS_ROWS}
    cross_language_counts = {
        language: sum(
            query_language == language and corpus_languages[gold_key] != language
            for query_language, _, gold_key in BILINGUAL_QUERY_ROWS
        )
        for language in ("en", "ru")
    }
    assert cross_language_counts == {"en": 12, "ru": 12}
