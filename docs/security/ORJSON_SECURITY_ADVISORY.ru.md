# Уведомление безопасности: транзитивная зависимость `orjson`

**Статус:** требуется активное устранение уязвимости зависимости  
**Проверено:** 2026-12-11  
**Затронутая ревизия репозитория:** PR #485, head `95872a9d54708d141192cd8477c2b1f8cd0b7324`  
**Область:** Python dependency graph приложения Pharmaviyum и CI

## Краткое резюме

CI dependency audit завершается ошибкой, поскольку разрешённое окружение содержит `orjson==3.13.0`. По lockfile пакет подтягивается как минимум транзитивно через `langgraph-sdk==0.4.14` и `langsmith==0.14.17`. Job Security Scan сообщает о четырёх advisory: `PYSEC-2026-4403` — `PYSEC-2026-4406`.

Это реальный security blocker, а не ложное срабатывание сканера. 10 декабря 2026 года Trail of Bits и OpenAI публично раскрыли несколько серьёзных уязвимостей upstream orjson, включая проблемы безопасности памяти при сериализации и небезопасное поведение при разборе JSON. CERT/CC независимо опубликовал VU#691395 и сообщил о heap out-of-bounds write в upstream-версиях вплоть до 3.13.0. На момент публикации исправленная upstream-версия orjson отсутствовала.

Не используйте downgrade на более старую upstream-версию orjson как workaround. Раскрытый диапазон затрагивает и предыдущие версии; downgrade не является исправлением.

## Цепочка зависимости

Проверенный `uv.lock` разрешает:

- `orjson==3.13.0`
- `langgraph-sdk==0.4.14` → `orjson`
- `langsmith==0.14.17` → `orjson`

Команда аудита: `uv run pip-audit --skip-editable`. В проверенном CI запуске она обнаружила четыре проблемы в одном разрешённом пакете `orjson`. Остальные основные jobs CI на этой ревизии прошли, но pipeline завершился ошибкой из-за Security Scan; последующие RAG evaluation и image publication были пропущены.

## Риск и применимость

Раскрытые проблемы важны там, где контролируемые атакующим или иным образом недоверенные значения могут попасть в уязвимые пути JSON-сериализации или parsing. Pharmaviyum обрабатывает API-запросы, аптечные данные, извлечённые документы и AI payloads. Поэтому зависимость следует считать потенциально экспонированной, пока не проверены полные call paths и trust boundaries.

Сам факт наличия пакета не доказывает, что конкретный exploit path достижим в приложении. Но отсутствие прямого импорта в исходном коде Pharmaviyum также не устраняет риск: транзитивные зависимости могут импортировать и использовать пакет внутри себя.

## Решение по устранению

### Кандидат на немедленное снижение риска

Trail of Bits опубликовал `meteorjson` — временный fork, сохраняющий API orjson 3.13 и предоставляющий opt-in compatibility extra для существующих импортов `orjson`, в том числе внутри зависимостей. Начальный релиз — `3.13.0`; проект обозначен как временный, а заявленный период сопровождения заканчивается **2027-05-31**.

Документированный migration path:

1. Добавить закреплённую compatibility dependency `meteorjson[orjson]`.
2. Настроить uv так, чтобы upstream `orjson` исключался из dependency resolution.
3. Перегенерировать `uv.lock` канонической версией uv и штатным workflow репозитория.
4. Проверить, что в установленном окружении есть `meteorjson` и compatibility package, но **нет** upstream `orjson`.
5. Запустить import, serialization, deserialization, API response, LangGraph SDK, LangSmith integration, unit, integration, RAG, CPython 3.15 compatibility и полный dependency-audit checks.
6. Проверить совместимость результатов, поведение ошибок, производительность и provenance пакета до deployment.

Пример формы конфигурации (ещё не внесён в dependency manifest Pharmaviyum):

```toml
[project]
dependencies = [
    "meteorjson[orjson]==3.13.0",
]

[tool.uv]
exclude-dependencies = ["orjson"]
```

Официальные инструкции Trail of Bits являются источником истины для миграции. Не копируйте этот иллюстративный фрагмент без согласования с полным текущим `pyproject.toml`.

### Долгосрочное направление

Там, где это практически возможно, следует отказаться от зависимости на API orjson в пользу стандартного модуля Python `json` или `pydantic_core`, если их семантика и производительность подходят потребителям. Для сторонних библиотек, которые пока требуют orjson, необходимо отслеживать поддержку и пересмотреть использование compatibility fork до завершения заявленного периода сопровождения.

## Критерии приёмки

Уведомление остаётся **открытым**, пока к конкретному commit не приложены применимые доказательства:

- [ ] Manifest и lockfile обновлены совместно; lock resolution актуален.
- [ ] Проверка runtime dependencies подтверждает отсутствие upstream `orjson`.
- [ ] Compatibility imports работают для всех транзитивных потребителей.
- [ ] JSON behavior и error semantics покрыты regression tests.
- [ ] Unit, integration, RAG safety, frontend и CPython 3.15 CI jobs проходят.
- [ ] `pip-audit` проходит без suppressions и ignored findings.
- [ ] SBOM и immutable image отражают исправленный dependency graph.
- [ ] Security review фиксирует reachability analysis путей сериализации/parsing недоверенных данных.
- [ ] Demo и Production deployment paths независимо проверены до release.

Не добавляйте `pip-audit` ignore, не пропускайте сканер и не переходите на уязвимую upstream-версию ради зелёного CI.

## Текущий статус

Этот документ фиксирует finding и план remediation. Он **не** утверждает, что Pharmaviyum уже перешёл на meteorjson или что runtime уже исправлен. Проверенный PR head по-прежнему не проходит Security Scan. Требуется отдельное dependency change с полноценными тестами.

## Источники

- [Trail of Bits: Unpatched critical vulnerabilities in orjson (2026-12-10)](https://blog.trailofbits.com/2026/12/10/unpatched-critical-vulnerabilities-in-orjson/)
- [CERT/CC VU#691395](https://kb.cert.org/vuls/id/691395)
- [Репозиторий meteorjson и migration guide от Trail of Bits](https://github.com/trailofbits/meteorjson)
- [Релиз meteorjson 3.13.0](https://github.com/trailofbits/meteorjson/releases/tag/v3.13.0)
- [PyPI: meteorjson](https://pypi.org/project/meteorjson/)
- [CVE-2026-120506](https://www.cve.org/CVERecord?id=CVE-2026-120506)
