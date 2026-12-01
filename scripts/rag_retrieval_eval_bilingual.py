"""Balanced, manually labeled bilingual retrieval slice for pharmacy SOPs.

The corpus is synthetic operational procedure text, not clinical guidance.
Each language has 30 queries over six paired English/Russian source chunks.
Gold labels are source chunk keys, not model-generated judgments.
"""

from __future__ import annotations

BILINGUAL_CORPUS_ROWS = (
    (
        "receiving",
        "Receiving deliveries: compare each delivered item and quantity with the purchase order. Record damaged or missing items on the delivery discrepancy form before signing.",
        "receiving-sop",
        "en",
    ),
    (
        "receiving_ru",
        "Приём поставки: сверить каждую полученную позицию и количество с заказом поставщику. До подписания документов зафиксировать повреждённые или отсутствующие товары в акте расхождений.",
        "receiving-sop-ru",
        "ru",
    ),
    (
        "cold_chain",
        "Refrigerated stock: record refrigerator temperature at opening and closing each day. Quarantine stock if the reading is outside the range printed on its product label and notify the responsible pharmacist.",
        "cold-chain-sop",
        "en",
    ),
    (
        "cold_chain_ru",
        "Холодовая цепь: записывать температуру холодильника при открытии и закрытии аптеки каждый день. Поместить товар в карантин, если показание выходит за пределы диапазона на маркировке, и уведомить ответственного фармацевта.",
        "cold-chain-sop-ru",
        "ru",
    ),
    (
        "returns",
        "Customer returns: returned medicines must not be placed back into saleable inventory. Store them in the designated returns container and record the return in the returns log.",
        "returns-sop",
        "en",
    ),
    (
        "returns_ru",
        "Возврат от покупателя: возвращённые лекарственные препараты нельзя возвращать в доступный для продажи запас. Поместить их в предназначенный контейнер для возвратов и внести запись в журнал возвратов.",
        "returns-sop-ru",
        "ru",
    ),
    (
        "recall",
        "Product recall: identify affected batch numbers, stop dispensing affected stock, move it to the marked quarantine area, and document quantities in the recall register.",
        "recall-sop",
        "en",
    ),
    (
        "recall_ru",
        "Отзыв продукции: определить затронутые номера серий, прекратить отпуск соответствующего товара, переместить его в обозначенную карантинную зону и записать количество в журнал отзыва.",
        "recall-sop-ru",
        "ru",
    ),
    (
        "expiry",
        "Expiry checks: inspect stock shelves monthly, remove expired products from sale, and record the product name, batch number, quantity, and disposal route in the expiry log.",
        "expiry-sop",
        "en",
    ),
    (
        "expiry_ru",
        "Контроль сроков годности: ежемесячно проверять полки, убирать просроченные товары из продажи и записывать название, номер серии, количество и способ утилизации в журнал учёта сроков годности.",
        "expiry-sop-ru",
        "ru",
    ),
    (
        "privacy",
        "Customer privacy: keep printed customer records out of public view, return documents to locked storage after use, and report suspected exposure to the privacy lead.",
        "privacy-sop",
        "en",
    ),
    (
        "privacy_ru",
        "Конфиденциальность покупателей: не оставлять распечатанные записи на виду, после использования возвращать документы в запираемое хранилище и сообщать ответственному за конфиденциальность о возможном раскрытии данных.",
        "privacy-sop-ru",
        "ru",
    ),
)

# Each query is independently labeled against one source chunk. The RU and EN
# sets are intentionally equal in size and cover the same six SOP concepts.
BILINGUAL_QUERY_ROWS = (
    ("en", "What should staff compare when a delivery arrives?", "receiving"),
    ("en", "Where are damaged or missing items recorded before signing?", "receiving_ru"),
    ("en", "How is a supplier delivery checked against the order?", "receiving"),
    ("en", "What must be documented if a shipment is incomplete?", "receiving"),
    ("en", "Which form records a delivery quantity mismatch?", "receiving_ru"),
    ("ru", "С чем нужно сверить полученные товары при приёмке поставки?", "receiving_ru"),
    ("ru", "Где фиксируют повреждённые или отсутствующие позиции до подписания?", "receiving"),
    ("ru", "Как проверяют поставку поставщика по заказу?", "receiving_ru"),
    ("ru", "Что необходимо задокументировать при неполной поставке?", "receiving_ru"),
    ("ru", "В каком документе отмечают расхождение количества при поставке?", "receiving"),
    ("en", "When should refrigerator temperatures be recorded?", "cold_chain"),
    ("en", "What happens when a refrigerator reading is outside the label range?", "cold_chain"),
    ("en", "Who is notified about a cold-chain temperature excursion?", "cold_chain_ru"),
    ("en", "Can stock outside its labeled temperature range remain available for sale?", "cold_chain"),
    ("en", "Which stock must be quarantined after an out-of-range reading?", "cold_chain_ru"),
    ("ru", "Когда нужно записывать температуру холодильника?", "cold_chain_ru"),
    ("ru", "Что делать, если температура холодильника выходит за пределы на маркировке?", "cold_chain_ru"),
    ("ru", "Кого уведомляют о нарушении температурного режима?", "cold_chain"),
    ("ru", "Можно ли продавать товар после выхода температуры за пределы диапазона?", "cold_chain_ru"),
    ("ru", "Какой товар помещают в карантин при отклонении температуры?", "cold_chain"),
    ("en", "Can returned medicines go back into saleable inventory?", "returns"),
    ("en", "Where should returned medicines be stored?", "returns"),
    ("en", "Which record is updated when a customer returns medicine?", "returns_ru"),
    ("en", "What is prohibited after a medicine is returned by a customer?", "returns_ru"),
    ("en", "How are customer medicine returns handled?", "returns"),
    ("ru", "Можно ли вернуть препарат от покупателя в доступный для продажи запас?", "returns_ru"),
    ("ru", "Где следует хранить возвращённые покупателем лекарства?", "returns_ru"),
    ("ru", "Какой журнал обновляют при возврате лекарства?", "returns"),
    ("ru", "Что запрещено делать с препаратом после возврата покупателем?", "returns"),
    ("ru", "Как обрабатывают возврат лекарственного препарата от покупателя?", "returns_ru"),
    ("en", "What should staff do with stock affected by a product recall?", "recall"),
    ("en", "Where is recalled stock moved after dispensing stops?", "recall"),
    ("en", "Which batch details are recorded in a recall?", "recall_ru"),
    ("en", "Can affected batches continue to be dispensed during a recall?", "recall"),
    ("en", "Where are recalled quantities documented?", "recall_ru"),
    ("ru", "Что делать с товаром, затронутым отзывом продукции?", "recall_ru"),
    ("ru", "Куда перемещают отозванный товар после прекращения отпуска?", "recall_ru"),
    ("ru", "Какие сведения о серии записывают при отзыве?", "recall"),
    ("ru", "Можно ли продолжать отпуск затронутых серий во время отзыва?", "recall_ru"),
    ("ru", "Где фиксируют количество отозванной продукции?", "recall"),
    ("en", "How often should shelves be checked for expired products?", "expiry"),
    ("en", "What information belongs in the expiry log?", "expiry_ru"),
    ("en", "What must be removed from sale during an expiry check?", "expiry"),
    ("en", "How is disposal of expired stock documented?", "expiry_ru"),
    ("en", "Which batch and quantity details are recorded for expired items?", "expiry"),
    ("ru", "Как часто нужно проверять полки на наличие просроченных товаров?", "expiry_ru"),
    ("ru", "Какие сведения вносят в журнал сроков годности?", "expiry"),
    ("ru", "Что необходимо убрать из продажи при проверке сроков годности?", "expiry_ru"),
    ("ru", "Как документируют утилизацию просроченного товара?", "expiry"),
    ("ru", "Какие сведения о серии и количестве записывают для просроченных товаров?", "expiry_ru"),
    ("en", "How should printed customer records be protected?", "privacy"),
    ("en", "Where are customer documents stored after use?", "privacy"),
    ("en", "Who should receive a report about suspected data exposure?", "privacy_ru"),
    ("en", "Can printed customer records be left in public view?", "privacy"),
    ("en", "What should staff do with confidential documents after reviewing them?", "privacy_ru"),
    ("ru", "Как следует защищать распечатанные записи покупателей?", "privacy_ru"),
    ("ru", "Где хранят документы покупателей после использования?", "privacy_ru"),
    ("ru", "Кому сообщают о возможном раскрытии данных?", "privacy"),
    ("ru", "Можно ли оставлять распечатанные записи покупателей на виду?", "privacy_ru"),
    ("ru", "Что делать с конфиденциальными документами после ознакомления?", "privacy"),
)


def validate_bilingual_dataset() -> None:
    """Validate paired languages, gold keys, and balanced query counts."""
    corpus_languages = {row[0]: row[3] for row in BILINGUAL_CORPUS_ROWS}
    if len(corpus_languages) != len(BILINGUAL_CORPUS_ROWS):
        raise ValueError("Bilingual corpus keys must be unique")
    counts = {"en": 0, "ru": 0}
    cross_language_counts = {"en": 0, "ru": 0}
    for language, query, key in BILINGUAL_QUERY_ROWS:
        if language not in counts:
            raise ValueError(f"Unsupported benchmark language: {language}")
        source_language = corpus_languages.get(key)
        if not query.strip() or source_language not in counts:
            raise ValueError(f"Invalid {language} gold source for query: {query}")
        counts[language] += 1
        if source_language != language:
            cross_language_counts[language] += 1
    if counts != {"en": 30, "ru": 30}:
        raise ValueError(f"Expected 30 queries per language, got {counts}")
    if cross_language_counts != {"en": 12, "ru": 12}:
        raise ValueError(
            "Expected 12 cross-language queries per query language, "
            f"got {cross_language_counts}"
        )
