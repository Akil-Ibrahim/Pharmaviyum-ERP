# Карта зависимостей Backend

**Статус:** адресная статическая инвентаризация; это ещё не полный экспорт import graph  
**Проверенная ветка:** `docs/simplify-documentation-index-2026-12-15`  
**Дата проверки:** 2026-12-15  
**Английская версия:** [Backend Dependency Map](./BACKEND_DEPENDENCY_MAP.md)  
**Связанный аудит:** [Аудит архитектуры Backend](./BACKEND_ARCHITECTURE_AUDIT.ru.md)

> Документ фиксирует зависимости, подтверждённые выбранными исходными файлами и поиском по репозиторию. Результаты поиска полезны как доказательства, но не заменяют полный AST/import graph или runtime inventory маршрутов. Отсутствие результата поиска не доказывает отсутствие использования: индекс или запрос могут быть неполными.

## 1. Назначение и область проверки

Цель — сделать явными владение зависимостями и транзакционные границы до начала структурного рефакторинга.

Проверены:
- inventory пакета: 355 Python-файлов в `src/pharmaviyum/` на проверенной ветке;
- application entry point и API router composition;
- application repository port, patient service/repository;
- application/core/shared/AI settings modules;
- каноническая database implementation и compatibility exports;
- обе реализации Unit of Work;
- обе generic repository abstractions;
- выбранные API endpoints и authentication modules;
- architecture tests и результаты поиска по репозиторию.

**Не выполнялись:** построение полного AST import graph, полный call-graph analysis, трассировка dynamic imports, runtime route-table export, полный набор тестов, type checking, linting или production runtime validation.

## 2. Уровни доказательности

| Маркер | Значение |
|---|---|
| **Подтверждено** | Непосредственно проверено в исходном файле или точном Git tree. |
| **Найдено поиском** | Получено через repository-scoped code search; полнота поиска ограничена. |
| **Вывод** | Обоснованная интерпретация подтверждённых фактов; требует проверки перед изменением кода. |
| **Не установлено** | Нужна отдельная инспекция или runtime-проверка. |

## 3. Инвентаризация пакета

В проверенном дереве находится 355 Python-файлов в `src/pharmaviyum/`. Распределение по пакетам первого уровня:

| Пакет / область | Python-файлы |
|---|---:|
| ai | 87 |
| api | 43 |
| core | 36 |
| models | 27 |
| shared | 20 |
| services | 17 |
| db | 16 |
| schemas | 14 |
| modules | 13 |
| workers | 10 |
| middleware | 7 |
| tasks | 7 |
| cqrs | 6 |
| utils | 6 |
| health | 4 |
| application | 3 |
| archiving | 3 |
| cache | 3 |
| events | 6 |
| Остальные корневые и небольшие пакеты | 27 |

Подсчёт сделан по проверенному Git tree и группировке по первому уровню. Количество файлов не характеризует сложность, владение или качество.

## 4. Карта основных зависимостей (подтверждённые пути)

```text
src/pharmaviyum/main.py
  ├── ai.config.settings
  ├── ai.dependencies.ai_container
  ├── api.v1.api_v1_router
  ├── core.health / core.logging / core.static_files
  ├── database.AsyncSessionLocal
  └── observability.opentelemetry

api.v1.__init__
  ├── api.v1.auth
  ├── modules.auth.routes.login
  ├── api.v1.ai / dashboard / orders / users / ...
  └── api.v1.endpoints.patients

api.v1.endpoints.patients
  ├── core.database.get_db
  ├── models.Patient / Pharmacy / Membership / PHIAccessAudit
  ├── modules.auth.deps и tenant resolver
  ├── repositories.PatientRepository
  └── services.PatientService
        └── application.ports.PatientRepositoryPort

database.py
  ├── config.settings
  └── observability.metrics

core.database / db.session / shared.core.database
  └── re-export объектов database.py
```

Это выбранная карта зависимостей, а не полный граф. Схема показывает импорты и границы владения, видимые в проверенных файлах; она не означает, что каждая связь является прямым runtime-вызовом.

## 5. Выводы по границам зависимостей

### 5.1. Application settings: три application-контекста и отдельная AI-конфигурация

**Подтверждённые файлы:**
- `src/pharmaviyum/config.py`
- `src/pharmaviyum/core/config.py`
- `src/pharmaviyum/shared/core/config.py`
- `src/pharmaviyum/ai/config.py`

Первые три файла определяют собственный application-level `Settings` и создают глобальный объект `settings`. AI-модуль определяет настройки подсистемы и провайдеров, включая Ollama, Groq, Qwen, OpenAI, Gemini, Redis и pgvector.

**Подтверждённые потребители:**
- `main.py` импортирует `settings` из `ai.config`.
- `database.py`, `redis_client.py`, `core/oauth2.py` и legacy API/auth code импортируют из `config.py`.
- Core health, metrics, logging, security, lifecycle, storage и modular authentication code содержат импорты из `core.config`.
- Поиск в текущем индексированном code search не обнаружил прямых импортов из `shared.core.config`. Это не доказывает отсутствия dynamic или внешних потребителей.

Settings classes имеют существенно разные defaults, имена полей, case-sensitivity и validation behavior. Например, различаются defaults для database pool и срока жизни токенов. Root settings проверяет длину production/staging secret; core и shared settings имеют собственные пути валидации.

**Риск:** эффективная конфигурация компонента зависит от того, какой модуль он импортирует. Простая замена import paths может изменить размер connection pool, token lifetime, URL normalization или security validation.

**Целевая политика:**
1. Определить один канонический application settings object для общей идентичности приложения, environment, security и infrastructure.
2. Оставить AI provider credentials и model/runtime tuning в AI subsystem settings.
3. Организовать получение AI-подсистемой общих инфраструктурных настроек через явную composition mechanism, а не через конкурирующую database/Redis configuration.
4. Сохранить документированные environment-variable aliases на время миграции.
5. Добавить profile tests для development, CI, Demo и Production.
6. Сохранять `shared/core/config.py`, пока не классифицированы все static, dynamic, test и external references.

### 5.2. Database: одна реализация, несколько compatibility paths

**Подтверждено:** `database.py` создаёт async engine, `AsyncSessionLocal`, declarative `Base` и `get_db`.

**Подтверждённые compatibility exports:**
- `core/database.py`
- `db/session.py`
- `shared/core/database.py`

**Найдено поиском:**
- `main.py` импортирует `database.AsyncSessionLocal`.
- `dependencies.py` импортирует `db.session.AsyncSessionLocal`.
- Legacy API handlers импортируют `db.session.get_db`.
- Patient endpoints импортируют `core.database.get_db`.
- Modular authentication dependencies и login routes импортируют `shared.core.database.get_session`.

**Оценка:** создание engine имеет одного владельца. Остаточная проблема — непоследовательные import vocabulary и состояние миграции, а не несколько независимо создаваемых engine в проверенных файлах.

**Целевая политика:** пока считать `src.pharmaviyum.database` канонической инфраструктурной реализацией. Выбрать один канонический session dependency path и переносить импорты постепенно. Сохранять явные compatibility re-exports до миграции потребителей и тестов. Добавить тест, запрещающий новые импорты из устаревающих путей.

### 5.3. Жизненный цикл Session и владение транзакциями

**Подтверждено:** `database.py` определяет каноническую session factory и `get_db`. `dependencies.py` определяет ещё одну функцию `get_db`, использующую ту же импортированную session factory и выполняющую commit после успешного yield, rollback — при исключении.

**Не установлено:** совпадает ли поведение двух dependencies во всех граничных случаях и какая из них используется каждым маршрутом. Полный inventory dependency overrides и test fixtures ещё не построен.

**Необходимое решение:** владение транзакцией должно быть явным для каждого workflow. Request-scoped session provider не должен конфликтовать с application service или Unit of Work, который также делает commit. Для многошаговых операций application use case должен определять атомарную транзакционную границу.

### 5.4. Unit of Work: две реализации с разными контрактами

**Подтверждено:**
- `core/uow.py` самостоятельно создаёт session через `core.database.async_session`; предоставляет `commit()` и `rollback()`.
- `db/unit_of_work.py` получает готовую `AsyncSession`; context manager делает commit при успехе или rollback при исключении, затем закрывает session.
- `db/unit_of_work.py` также предоставляет `uow_scope()`, который создаёт session и передаёт Unit of Work.

**Найдено поиском:** repository code search по `UnitOfWork(` вернул определения двух классов, но не production constructors. Поиск `uow_scope(` вернул только определение helper.

**Оценка:** целевой поиск не обнаружил production call site. Это не доказательство отсутствия dynamic или неиндексированных потребителей.

**Рекомендация:** не выбирать реализацию только по названию каталога. Сначала проверить все references, test coverage и возможные reflection/import-string use. Если обе реализации не используются, удалять их можно только отдельным проверенным cleanup. Если одна нужна, стандартизировать передачу session вызывающим кодом и документировать commit/rollback/close semantics.

### 5.5. Repository abstractions: разные API, ограниченное подтверждённое использование

**Подтверждено:**
- `core/repository.py` определяет `BaseRepository` с методами `get_by_id`, `get_all`, `count`, `create`, `update`, `delete`, `exists`.
- `db/repository.py` определяет `AsyncRepository` с API `get`, `list`, `add`, `delete`; явно оставляет transaction ownership вызывающему коду.
- `repositories/patient.py` наследуется от `BaseRepository`.
- `application/ports/repositories.py` определяет `PatientRepositoryPort`, но импортирует и возвращает ORM-модель `Patient`.
- `services/patient.py` импортирует port и принимает его в конструкторе.

**Найдено поиском:** `AsyncRepository` встречается в `tests/unit/db/test_repository_transaction_boundaries.py`; production subclass целевой поиск не вернул.

**Оценка:** patient workflow — наиболее явно подтверждённая связка port/adapter. Для generic `AsyncRepository` найден профильный тест, но его использование в production не доказано.

**Рекомендация:** сохранять domain-specific repository contracts для реальных query requirements. Не создавать универсальный repository. Решить, является ли generic adapter поддерживаемой основой или test-only primitive, после полного inventory references.

### 5.6. API layer: прямой доступ к ORM присутствует

**Подтверждённые примеры:**
- `api/v1/endpoints/patients.py` использует `PatientService` и `PatientRepository`, но также выполняет прямые запросы для pharmacy/membership scope и записывает PHI access audit.
- `api/v1/orders.py` напрямую запрашивает `Order`, `Patient` и `PatientPurchase` с tenant-aware query helpers.
- `api/v1/patient_purchases.py` напрямую запрашивает patient purchases, memberships и PHI audit records.
- `api/v1/users.py` напрямую работает с user/avatar models.
- `api/v1/pharmacy_entities.py` совмещает API schemas, SQLAlchemy model imports и вызовы inventory movement service.

**Оценка:** API layer не является равномерно тонким. Одни endpoints работают как transport adapters; другие содержат application workflow, authorization/query scoping, persistence и audit orchestration.

**Приоритет:** сначала инвентаризировать и переносить рискованные business workflows (tenant-scoped patient data, PHI access, inventory movement, dispensing и sales). Не начинать с простых read endpoints до выяснения бизнес-инвариантов.

### 5.7. Authentication: композиция двух route modules

**Подтверждено:** `api/v1/__init__.py` подключает и `api/v1/auth.py`, и `modules/auth/routes/login.py`. Modular router подключается с дополнительным prefix `/api/v1`.

**Подтверждено:** модули имеют разные route prefixes, наборы endpoints, security helpers и session imports. Modular route использует `core.config`, `core.security`, Redis и `shared.core.database.get_session`; legacy route использует root `config`, `core.oauth2`, `db.session.get_db` и собственный password context.

**Не установлено:** фактические route collisions, OpenAPI operation IDs, владение frontend callers и маршруты, используемые внешними клиентами.

**Следующий обязательный шаг:** импортировать FastAPI app в контролируемом тестовом окружении и экспортировать фактическую route table и OpenAPI document. Затем сопоставить каждый auth route с frontend usage и tests. Удалять auth route нельзя до подтверждения совместимости и поведения миграции токенов/паролей.

### 5.8. Router composition: существует второй aggregator

**Подтверждено:** `main.py` импортирует `api_v1_router` из `api/v1/__init__.py`. `api/v1/router.py` определяет отдельные `api_router` и `system_router`; в проверенной точке входа приложения он не импортируется.

**Рекомендация:** проверить все references и test imports до классификации второго aggregator как dead code. После проверки оставить один канонический composition root.


### 5.9 Владение миграциями: корневой Alembic config указывает на корневую историю

**Подтверждено:**
- Корневой `alembic.ini` задаёт `script_location = alembic`.
- Корневой `alembic/env.py` импортирует `Base` из `src.pharmaviyum.db.base`, импортирует `src.pharmaviyum.models` для регистрации ORM metadata и выбирает migration database URL через `src.pharmaviyum.db.migration_config`.
- В package tree также существует `src/pharmaviyum/db/migrations/`; проверенный `env.py` в нём пустой (zero-byte file), при этом в дереве есть отдельный template и revision files.

**Оценка:** настроенная Alembic entry point — корневая директория `alembic/`. Вложенная package migration directory не выбирается корневым `alembic.ini`; использование её отдельным инструментом, тестом или legacy workflow пока не установлено.

**Риск:** разработчики могут принять вложенные revision files за активную историю миграций или обновлять не ту историю. Регистрация model metadata также зависит от явного package import в корневом env.

**Обязательные действия до очистки:**
1. Найти ссылки на `src/pharmaviyum/db/migrations` во всех workflows, scripts, Docker/Ansible commands и developer docs.
2. Сравнить revision identifiers и parent links в обоих расположениях.
3. Выполнить `uv run alembic heads` и `uv run alembic history` с корневым config в безопасном окружении.
4. Проверить `alembic_version` целевой БД только через разрешённый read-only запрос.
5. Определить, является ли вложенная директория исторической, tooling-only или неиспользуемой; архивировать/удалять её только отдельным проверенным изменением после доказательства отсутствия consumers.

**Приоритет:** P0 для ясности migration path; в рамках аудита migration files не перемещать и не переписывать.

## 6. Предлагаемая карта канонического владения

Это целевая политика, а не утверждение, что репозиторий уже ей соответствует.

| Ответственность | Канонический владелец (цель) | Текущее свидетельство / переход |
|---|---|---|
| Application composition | `main.py` + один API composition module | `main.py` использует `api/v1/__init__.py`; второй router требует классификации |
| Общие application settings | один канонический app settings module | Существуют три application settings-контекста |
| AI provider settings | `ai/config.py` | Сохранить типизированные настройки провайдеров |
| Database engine/session factory | `database.py` | Уже есть одна реализация; compatibility exports остаются |
| Request session dependency | одна каноническая dependency | Несколько `get_db` wrappers/import paths требуют сравнения контрактов |
| Business workflows | application use cases / module application | В выбранных API endpoints остаются прямые ORM workflows |
| Domain invariants | business capability modules | Полная карта domain ownership ещё открыта |
| Persistence adapters | module infrastructure / repositories | Текущая структура смешанная |
| Transaction boundary | application use case / explicit UoW | Сосуществуют разные session/commit conventions |
| API schemas | API/module transport layer | Некоторые endpoints смешивают schema и workflow logic |
| Architecture tests | root `tests/architecture` | Сейчас проверяются только отдельные границы |

## 7. Безопасный порядок улучшений

### Этап A — собрать доказательства (без изменения Production behavior)
1. Построить полный AST import graph для всех 355 backend Python-файлов на точном проверенном commit.
2. Сформировать runtime route table и OpenAPI snapshot.
3. Перечислить все импорты и references трёх settings modules, database aliases, repository classes и UoW classes.
4. Зафиксировать все transaction commits/rollbacks в API handlers, services, dependencies и workers.
5. Сохранить текущие pytest collection и CI commands.

**Критерий:** каждый кандидат классифицирован как production, test-only, tooling-only, compatibility-only или unreferenced (с доказательством).

### Этап B — утвердить контракты (сначала ADR)
1. ADR: владение canonical settings и совместимость environment variables.
2. ADR: canonical database/session dependency и transaction ownership.
3. ADR: политика repository contracts.
4. ADR: владение authentication routes и deprecation.
5. ADR: module/domain ownership для inventory, dispensing, POS и patient records.

**Критерий:** ADR рассмотрены; для каждого breaking boundary существует migration и rollback plan.

### Этап C — постепенная реализация
1. Добавить architecture tests для запрета новых импортов.
2. Переносить одну группу settings consumers за раз.
3. Переносить одну группу database compatibility imports за раз.
4. Перенести один высокорисковый workflow в application use case.
5. Удалять compatibility exports только после нулевого использования и подтверждения CI.

**Критерий:** целевые regression tests проходят, route contracts не меняются неожиданно, dependency map обновлена.

## 8. Архитектурные guardrails

Начать с небольшого детерминированного набора:

- `domain` code не импортирует FastAPI, SQLAlchemy, Redis или provider SDKs.
- API handlers не владеют многошаговыми business transactions.
- Production modules не добавляют новые импорты из deprecated `shared.core` compatibility paths.
- Создание database engine остаётся в каноническом database module.
- Application ports не импортируют FastAPI request types или transport schemas.
- Tenant-scoped query/use-case paths требуют явного pharmacy scope или документированной superuser policy.
- PHI audit persistence остаётся durable и транзакционно согласованной с решением о доступе.

Правила следует включать только после инвентаризации и документирования существующих исключений.

## 9. Открытые вопросы

- Каков точный import graph, включая dynamic imports и import strings?
- Какова runtime route table и есть ли дубли method/path pairs или operation IDs?
- Какой settings object является авторитетным для каждой production subsystem?
- Семантически ли эквивалентны две `get_db` реализации и какая используется каждым маршрутом?
- Unit of Work classes действительно неактивны или существуют внешние/dynamic consumers?
- Есть ли формальный deprecation plan у вложенного `shared/core`?
- Какие business modules владеют каждой model/table и Alembic migration?
- Какие transaction boundaries необходимы для inventory movements, prescription dispensing и POS sales?

## 10. Критерии приёмки

Инвентаризацию можно переводить в implementation plan, когда:
1. Полный import graph и route table построены на воспроизводимом commit.
2. Для каждого settings/database/repository/UoW compatibility path классифицированы потребители.
3. Transaction ownership задокументирован для критических workflows.
4. Для authentication routes существует route-to-client matrix.
5. Domain ownership сопоставлен с models, migrations и use cases.
6. Для каждого предполагаемого удаления или перемещения есть доказательство нулевого использования и rollback plan.
7. Architecture tests проверяют согласованные границы.

---

**Статус:** адресные выводы по зависимостям зафиксированы. В рамках этой инвентаризации production source code, authentication behavior, database schema и deployment configuration не изменялись.


## 11. Дополнительные доказательства по транзакционным путям (2026-12-15)

**Ветка, проверенная для этого дополнения:** `feat/backend-ai-engineering-skills`  
**Метод:** read-only проверка выбранных файлов исходного кода и тестов, а также поиск по репозиторию. Это не полный AST call graph и не runtime-аудит разрешения зависимостей.

### 11.1 Идентичность dependencies и обёртки

- `src/pharmaviyum/shared/core/database.py:get_session` напрямую присваивается canonical-функции `database.get_db`. Импорты того же объекта функции имеют общую идентичность для FastAPI dependency overrides.
- `src/pharmaviyum/dependencies.py:get_db` — отдельная async-generator функция, использующая canonical `AsyncSessionLocal`. Целевой поиск по коду не обнаружил импортов этой обёртки в application modules; перед признанием её неиспользуемой это нужно перепроверить.
- `src/pharmaviyum/ai/dependencies.py:get_db_session` получает фабрику из `request.app.state.db_session_factory` и выполняет commit после успешного yield. Application lifespan передаёт туда canonical `AsyncSessionLocal`. Целевой поиск обнаружил определение, но не прямые call sites.
- Persistence adapters Mortarium напрямую получают canonical factory. `PgVectorStore.upsert()` самостоятельно фиксирует транзакцию; `DocumentVersionManager.archive_old_versions()` и `rollback_to_version()` также выполняют commit. Активные API ingestion routes отправляют Celery-задачу `ingest_document`, которая использует canonical alias `core.database.async_session_factory` и `PgVectorStore`, но сейчас не вызывает `IngestionOrchestrator`/`DocumentVersionManager`. Orchestrator создаётся при инициализации AI, однако целевой поиск не обнаружил call site `ingest_file()`. MCP tools, например patient history, также напрямую открывают session через alias той же canonical factory.

### 11.2 Доказательства использования Unit of Work

Целевой поиск по `uow_scope`, `UnitOfWork(` и импортам двух UoW-модулей вернул определения, но не production-конструкторы или call sites. Это свидетельство вероятно неактивных абстракций, но не доказательство отсутствия dynamic или external consumers. Нельзя удалять или объединять UoW до завершения статического анализа импортов/call sites и runtime-проверки маршрутов и задач.

### 11.3 Commit ниже границы API route

- `src/pharmaviyum/modules/auth/crud.py` выполняет commit внутри `create_user`, `update_user` и `delete_user`.
- `src/pharmaviyum/modules/auth/routes/users.py` вызывает эти helpers в сценариях создания, обновления и удаления пользователя; другие handlers этого router также выполняют commit напрямую.
- Canonical request dependency выполняет commit после успешного yield. Поэтому route/helper, который уже сделал явный commit, может получить второй commit на том же session при завершении dependency. Само по себе это не доказывает повреждение данных; это избыточный и потенциально запутанный контракт владения транзакцией. Упрощать его можно только после проверки всех callers и error paths.
- POS receipt/checkout/payment и inventory workflows явно фиксируют транзакции на границе бизнес-операции, при этом injected session dependency также имеет commit-after-yield поведение. Существующие workflow tests покрывают важные rollback/idempotency сценарии; нельзя убирать явные границы без сохранения проверенного поведения.

### 11.4 Проверенные тесты

| Тест | Подтверждённая по исходникам область |
|---|---|
| `tests/unit/db/test_repository_transaction_boundaries.py` | Generic repository выполняет flush для add/delete, не выполняя commit |
| `tests/integration/test_pos_checkout.py` | Checkout, idempotency, rollback при нехватке stock, FEFO, settlement/failure оплаты, cancellation |
| `tests/integration/test_inventory_movement_ledger.py` | Журнал inventory movements и сверка балансов |
| `tests/integration/test_outbox_dispatcher.py` | Доставка, retry, порядок событий, lease fencing, dead-letter |
| `tests/unit/db/test_migration_config.py` | Выбор migration credentials и fail-closed поведение для staging/Production |

Исходники тестов были просмотрены, но в рамках этого дополнения они не запускались. Текущая integration fixture создаёт и удаляет схему через `Base.metadata.create_all/drop_all`; это тестовая fixture, а не production-стратегия миграций.

### 11.5 Persistence path Mortarium

- `src/pharmaviyum/api/v1/ingestion.py` отправляет Celery-задачу `ingest_document`. Route не вызывает инициализированный `ai_container.ingestion_orchestrator`.
- Активный worker в `src/pharmaviyum/ai/mortarium_rag/ingestion/tasks.py` передаёт `lambda: session` в `PgVectorStore`, одновременно удерживая внешнюю конструкцию `async with session`. Методы store `initialize()` и `upsert()` каждый входят в один и тот же возвращаемый session как context manager; `upsert()` выполняет commit. Такое вложенное владение контекстом необычно. Упрощать его можно только после проверки поведения закреплённой версии SQLAlchemy и добавления lifecycle tests.
- Созданный `IngestionOrchestrator` имеет отдельный потенциальный риск согласованности: он фиксирует `archive_old_versions()` **до** chunking, embedding и vector upsert. Если после архивирования произойдёт ошибка до успешного сохранения новой версии, предыдущие документы могут остаться archived без активной замены. Поскольку целевой поиск не обнаружил вызов `ingest_file()`, это не классифицируется как активный Production-дефект.
- Активная Celery-задача не использует `DocumentVersionManager` или deduplicator из orchestrator. Нельзя считать versioning/dedup включёнными в активном ingestion API только потому, что эти helpers подключены к инициализированному orchestrator.
- MCP patient-history и pharmacy-operation tools создают session напрямую через compatibility aliases той же canonical factory; patient history фиксирует PHI access decision внутри этой session.

**Связанные тесты, просмотренные по исходникам:** `tests/integration/test_pgvector_schema_migration.py`, `tests/unit/ai/test_pgvector_schema_contract.py` и `tests/unit/ai/test_mortarium_rag_core_contracts.py`. Просмотренные тесты не доказывают атомарность между archival версий и vector upsert либо retry/idempotency активного Celery ingestion worker.

### 11.5.1 Существующее покрытие ingestion-тестами

- `tests/unit/test_celery_broker_recovery.py` проверяет ограниченные broker retry settings и поведение после исчерпания retry: задача остаётся в состоянии Celery FAILURE, при этом предпринимаются попытки обновить terminal Redis status и учёт результата в parent batch.
- `tests/integration/test_ingestion_batch_progress.py` проверяет атомарные/idempotent Redis parent counters при повторной доставке результата одного child job. Это не подтверждает idempotency записи документов или vector rows.
- `tests/unit/ai/test_pgvector_schema_contract.py` проверяет read-only schema verification для pgvector; тест не проверяет session lifecycle или transaction behavior `PgVectorStore.upsert()`.
- Среди просмотренных тестов нет проверки сценария успешного vector commit с последующим сбоем Redis completion update, удаления source object с последующим retry, стабильности document/chunk identities между retry или атомарности активации новой версии документа.

Исходники тестов были просмотрены, но в рамках аудита они не запускались.

### 11.6 Окно retry и idempotency активного ingestion

Активный API route отправляет Celery worker. В worker исходный `Document` и каждый `Chunk` по умолчанию получают случайные UUID. `PgVectorStore.upsert()` фиксирует строки с помощью `ON CONFLICT (document_id, chunk_index)`. Затем задача удаляет source object из object storage (для object-backed upload) **до** обновления Redis job status на `completed`.

Это создаёт конкретное окно отказа:
1. Vector rows успешно commit.
2. Source object удалён.
3. Redis completion update завершается ошибкой.
4. Celery task перехватывает исключение и запускает retry.
5. Повторная задача уже не может загрузить удалённый source; в БД chunks уже существуют, но job в итоге может получить статус failed.

Если retry происходит после persistence, но до удаления source, новые случайные UUID документа/chunks также могут обойти существующий conflict key `(document_id, chunk_index)` и создать дубликат логического содержимого. Это риск, выведенный из проверенного control flow; runtime-воспроизведение не выполнялось.

Проверенный `IngestionProgressTracker` хранит job JSON и batch counters в Redis с TTL по умолчанию 24 часа. Следовательно, Redis сейчас является временным хранилищем progress/status, а не durable ingestion ledger. Нельзя рассчитывать, что статус переживёт потерю Redis или истечение TTL. Если workflow требует durable recovery, audit history или reconciliation, нужен tenant-scoped PostgreSQL ingestion-job ledger, а Redis следует использовать как восстанавливаемую progress projection.

**Направление исправления:** завершение ingestion не должно зависеть от доступности Redis после durable persistence; source должен оставаться доступным для восстановления до надёжной фиксации durable terminal state; повторные запуски должны сходиться к одному логическому документу через стабильные idempotency identities или durable ingestion ledger. До изменения реализации нужны failure-injection tests.

### 11.7 Что ещё требуется подтвердить

1. Построить полный AST-based reference inventory для всех dependency wrappers, UoW-классов, прямых commit и session factories.
2. Сгенерировать фактическую FastAPI route table и определить database dependency каждого route по идентичности callable.
3. Проверить consumers session factory в AI vector-store и ingestion, включая commit/rollback boundaries.
4. Добавлять отдельные UoW/dependency tests только если эти абстракции подтверждены как активные или сохраняются как поддерживаемые публичные интерфейсы.
5. Определить transaction ownership для каждого критичного workflow до любого runtime-рефакторинга.

Для этого дополнения не изменялись application runtime code, схема БД, миграции или deployment-конфигурация.


1. Построить полный AST-based reference inventory для всех dependency wrappers, UoW-классов, прямых commit и session factories.
2. Сгенерировать фактическую FastAPI route table и определить database dependency каждого route по идентичности callable.
3. Проверить consumers session factory в AI vector-store и ingestion, включая commit/rollback boundaries.
4. Добавлять отдельные UoW/dependency tests только если эти абстракции подтверждены как активные или сохраняются как поддерживаемые публичные интерфейсы.
5. Определить transaction ownership для каждого критичного workflow до любого runtime-рефакторинга.

Для этого дополнения не изменялись application runtime code, схема БД, миграции или deployment-конфигурация.
