# Уведомление безопасности: транзитивная зависимость `orjson`

**Статус:** риск устранён в `main`; требуется контроль жизненного цикла временного compatibility fork  
**Проверено:** 2026-12-13  
**Исходное обнаружение:** dependency graph до исправления, проверенный в PR #485. **Исправление:** слито в PR #493 (`8ae0b23b0a948baca9fe68028d47965325d23684`).  
**Область:** Python dependency graph приложения Pharmaviyum и CI

## Краткое резюме

На ревизии до исправления, проверенной в PR #485, CI dependency audit завершался ошибкой, поскольку разрешённое окружение содержало `orjson==3.13.0`. По lockfile пакет подтягивался как минимум транзитивно через `langgraph-sdk==0.4.14` и `langsmith==0.14.17`; Job Security Scan сообщал о четырёх advisory: `PYSEC-2026-4403` — `PYSEC-2026-4406`. Это историческое свидетельство, а не текущее состояние зависимостей в `main`.

На той исторической ревизии это была реальная проблема безопасности зависимости, а не ложное срабатывание сканера. 10 декабря 2026 года Trail of Bits и OpenAI публично раскрыли несколько серьёзных уязвимостей upstream orjson, включая проблемы безопасности памяти при сериализации и небезопасное поведение при разборе JSON. CERT/CC независимо опубликовал VU#691395 и сообщил о heap out-of-bounds write в upstream-версиях вплоть до 3.13.0. В опубликованном сообщении указывалось, что исправленной upstream-версии тогда не было. Впоследствии PR #493 устранил уязвимый upstream distribution в `main`; SBOM для release path и reachability assurance остаются последующими задачами, но это не означает, что исходное нарушение всё ещё присутствует в CI.

Не используйте downgrade на более старую upstream-версию orjson как workaround. Раскрытый диапазон затрагивает и предыдущие версии; downgrade не является исправлением.

## Цепочка зависимости

В ревизии до исправления, проверенной в PR #485, `uv.lock` разрешал:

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

Там, где это практически возможно, следует отказаться от зависимости на API orjson. Обновлённая рекомендация Trail of Bits — использовать стандартный модуль Python `json` или `jiter`, если их API и производительность соответствуют требованиям потребителей. Требования к parsing и serialization следует оценивать отдельно, не считая эти варианты полной заменой API orjson без проверки. Для сторонних библиотек, которые пока требуют orjson, необходимо отслеживать поддержку и пересмотреть использование compatibility fork до завершения заявленного периода сопровождения.

## Критерии приёмки

Исходная уязвимая dependency exposure устранена в `main`. Ниже перечислены оставшиеся assurance-задачи и сопровождение:

- [x] Manifest и lockfile обновлены совместно; каноническая генерация lockfile выполнена в PR #493.
- [x] Проверка runtime dependencies подтверждает отсутствие upstream `orjson`.
- [x] Compatibility imports работают для необходимых транзитивных потребителей.
- [x] JSON behavior и compatibility round-trip покрыты regression tests.
- [x] Unit, integration, RAG safety, frontend и CPython 3.15 CI jobs прошли на PR с исправлением.
- [x] `pip-audit` проходит без suppressions и ignored findings.
- [ ] Для release-path всё ещё требуются доказательства SBOM и immutable image.
- [ ] Security review фиксирует reachability analysis путей сериализации/parsing недоверенных данных.
- [ ] Demo и Production deployment paths независимо проверены до release.

Не добавляйте `pip-audit` ignore, не пропускайте сканер и не переходите на уязвимую upstream-версию ради зелёного CI.

## Текущий статус

PR #493 перенёс временную compatibility mitigation `meteorjson[orjson]` в `main`. Канонический lockfile исключает уязвимый upstream distribution `orjson`. В PR с исправлением прошли `pip-audit`, runtime compatibility guard, unit/integration/frontend checks, RAG Safety Regression и Docker smoke validation. Исправление находится в исходном коде и проверенных build environments; это не подтверждает Production deployment. Для release-path ещё требуются SBOM evidence и отдельный security review достижимости путей обработки недоверенных данных. Контролируйте срок сопровождения временного fork до **2027-05-31** и заранее запланируйте переход на поддерживаемую альтернативу. Работа по удалению временной зависимости отслеживается в [Issue #487](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/issues/487); целевой срок завершения — до окончания периода сопровождения. См. [запись о миграции ORJSON](./ORJSON_MIGRATION.md).

## Источники

- [Trail of Bits: Unpatched critical vulnerabilities in orjson (2026-12-10; рекомендация обновлена 2026-12-11)](https://blog.trailofbits.com/2026/12/10/unpatched-critical-vulnerabilities-in-orjson/)
- [CERT/CC VU#691395](https://kb.cert.org/vuls/id/691395)
- [Репозиторий meteorjson и migration guide от Trail of Bits](https://github.com/trailofbits/meteorjson)
- [Релиз meteorjson 3.13.0](https://github.com/trailofbits/meteorjson/releases/tag/v3.13.0)
- [PyPI: meteorjson](https://pypi.org/project/meteorjson/)
- [CVE-2026-120506](https://www.cve.org/CVERecord?id=CVE-2026-120506)
