# Аудит архитектуры Backend

**Статус:** оценка на основе проверенных фактов; изменения ещё не утверждены  
**Область:** backend-пакет публичного репозитория, тестовые и конфигурационные границы  
**Проверенная ветка:** `docs/simplify-documentation-index-2026-12-15`  
**Дата проверки:** 2026-12-15  
**Канонический язык:** английский  
**Английская версия:** [Backend Architecture Audit](./BACKEND_ARCHITECTURE_AUDIT.md)

> Документ отделяет наблюдаемые факты репозитория от архитектурных рекомендаций. Это не сертификация Production readiness, не аудит безопасности и не разрешение перемещать или удалять файлы.

## 1. Краткое резюме

Репозиторий представляет собой Python-приложение в архитектуре модульного монолита с точкой входа FastAPI `src.pharmaviyum.main:app`, persistence на SQLAlchemy, отдельным React frontend и развивающимися пакетами доменной логики, AI, инфраструктуры и интеграций.

В кодовой базе уже есть полезные архитектурные механизмы:

- repository protocols в `application/ports/`;
- пакеты с доменной ответственностью, например `modules/auth/`;
- явные функции определения tenant scope;
- AI/RAG ports и тесты архитектурных границ;
- единая очевидная реализация database engine/session factory в `database.py` с compatibility exports в других местах.

Главная проблема не в недостатке каталогов. Проблема в непоследовательном соблюдении границ: часть application paths использует ports и services, тогда как некоторые API handlers напрямую обращаются к SQLAlchemy; сосуществуют несколько settings-контекстов и compatibility-модулей; authentication routes собираются из нескольких реализаций; generic persistence abstractions имеют разные контракты.

**Рекомендуемое направление:** эволюционно развивать существующий модульный монолит. Не вводить микросервисы, не переносить весь код в заново придуманную иерархию каталогов и не выполнять массовые перемещения до проверки зависимостей и runtime call sites.

## 2. Область проверки и уровень доказательности

### Проверено

- Рекурсивное дерево Git для проверенной ветки: 1 492 пути; 355 Python-файлов в `src/pharmaviyum/`.
- Backend entry point, API router aggregation, patient API/service/repository, application repository ports, database и compatibility modules, settings modules, authentication route modules и выбранные architecture tests.
- Настройка тестов в корневом `pyproject.toml`.
- Существующее руководство по структуре репозитория и политика управления документацией.

### Маркировка доказательности

| Маркер | Значение |
|---|---|
| **Подтверждено** | Непосредственно видно в проверенном исходном файле, конфигурации или дереве репозитория. |
| **Наблюдение** | Найдено поиском по репозиторию или проверкой выбранных call sites; может потребоваться полный статический анализ. |
| **Рекомендация** | Предлагаемое целевое поведение, а не описание текущей реализации. |
| **Не установлено** | По проверенным материалам вывод сделать нельзя; требуется дополнительная проверка или запуск. |

Аудит не утверждает, что были запущены полный набор тестов, type checker, linter, runtime smoke tests или инструмент построения графа зависимостей. Статус CI и deployment не предполагается и не выводится из документации.

## 3. Текущая структура Backend

Верхний уровень пакета включает следующие области (показаны не все файлы и подкаталоги):

```text
src/pharmaviyum/
├── ai/
├── api/
├── application/
├── archiving/
├── cache/
├── core/
├── cqrs/
├── db/
├── events/
├── health/
├── i18n/
├── metrics/
├── middleware/
├── models/
├── modules/
├── observability/
├── queue/
├── repositories/
├── schemas/
├── services/
├── shared/
├── storage/
├── sync/
├── tasks/
├── tests/
├── utils/
├── workers/
├── config.py
├── database.py
├── dependencies.py
├── main.py
└── redis_client.py
```

В пакете также существуют отдельные Python-модули на верхнем уровне. Это карта зон ответственности, а не полный файловый inventory.

### Точка входа и композиция приложения

**Подтверждено:** `main.py` создаёт FastAPI application, настраивает middleware и exception handlers, инициализирует общие зависимости в lifespan, подключает health router, раздаёт статические файлы frontend и импортирует `api_v1_router` из `api/v1/__init__.py`.

**Подтверждено:** `api/v1/__init__.py` собирает несколько route modules, включая `api/v1/auth.py` и `modules/auth/routes/login.py`.

**Подтверждено:** `api/v1/router.py` определяет отдельные `api_router` и `system_router` с другим набором маршрутов. Именно этот агрегатор не импортируется в `main.py`. Прежде чем считать его неиспользуемым, необходимо проверить все импорты, тесты, ссылки инструментов и runtime entry points.

**Рекомендация:** определить один явно названный API composition root. Endpoint modules должны отвечать за транспорт и wiring зависимостей; бизнес-сценарии следует переносить в application use cases. Удалять альтернативный router можно только после доказательства отсутствия поддерживаемых потребителей.

## 4. Архитектурные выводы

### 4.1. Application ports пока не независимы от persistence-моделей

**Подтверждено:** `application/ports/repositories.py` определяет generic `Repository` и `PatientRepositoryPort`.

**Подтверждено:** этот же модуль импортирует `Patient` из `models.patients`. Контракт возвращает ORM-объекты `Patient` и предоставляет persistence-oriented методы, например загрузку связей.

**Подтверждено:** `PatientService` принимает `PatientRepositoryPort`, но также импортирует ORM-модели, Pydantic request schemas, cache service, metrics, logger и in-process event bus.

**Оценка:** dependency inversion присутствует на границе конструктора repository, но application contract всё ещё связан с persistence- и transport-представлениями. Это частичная граница, а не полностью изолированная domain/application model.

**Рекомендации:**
1. Сохранить существующий port как переходную точку; не заменять его целиком.
2. Для сценариев, где независимость от persistence полезна, определить use-case inputs/outputs и типы доменного уровня.
3. При введении настоящей domain model перенести преобразование ORM/domain в persistence adapters.
4. Не создавать дублирующие DTO для простых CRUD-сценариев без конкретной необходимости.
5. Оставить API/Pydantic schemas на транспортной границе и не использовать их по умолчанию как доменную модель.

### 4.2. API handlers совмещают транспорт, авторизацию, persistence и аудит

**Подтверждено:** `api/v1/endpoints/patients.py` использует `PatientService` для ряда операций, но также принимает `AsyncSession` и напрямую выполняет запросы к pharmacy и membership models. Обработчик AI profile создаёт записи `PHIAccessAudit` и самостоятельно фиксирует транзакцию.

**Оценка:** ответственность endpoint не ограничена HTTP translation. Сценарий доступа к AI profile пациента объединяет разбор запроса, проверку tenant membership, поиск пациента, audit decisions, управление транзакцией и вызов application service.

Это рискованная граница: tenant isolation и решения о доступе к чувствительным данным должны быть одинаковыми во всех точках входа.

**Рекомендации:**
- Ввести application use case для доступа к patient AI profile, включая tenant authorization и orchestration аудита.
- Оставить HTTP handler преобразование request/response и HTTP status.
- Сохранить fail-closed authorization, явный pharmacy scope, семантику аудита и атомарность транзакции.
- Добавить negative tests для доступа из другой аптеки, отсутствующего/неактивного membership, ограничений superuser, отсутствующего пациента и сохранения аудита.
- Не переносить PHI audit writes в best-effort in-process event bus.

### 4.3. Владение authentication routes неоднозначно

**Подтверждено:** API aggregator подключает legacy router `api/v1/auth.py` и modular router `modules/auth/routes/login.py`. Первый задаёт prefix `/api/v1/auth`; второй задаёт `/auth` и подключается с дополнительным prefix `/api/v1`.

Route modules реализуют разные наборы endpoint и используют разные imports конфигурации, security и session.

**Оценка:** это сосуществование нескольких authentication route surfaces, но не доказательство того, что каждый маршрут дублируется или что одну реализацию можно безопасно удалить.

**Рекомендации:**
1. Построить inventory маршрутов по фактическому FastAPI OpenAPI/application route table.
2. Сопоставить каждый маршрут с frontend callers, тестами, OAuth metadata, внешними клиентами и эксплуатационными инструкциями.
3. Выбрать одну каноническую реализацию для каждой authentication capability: login, refresh, logout, recovery, registration, bootstrap.
4. Документировать compatibility routes и сроки deprecation.
5. Перенести callers и тесты до удаления legacy handlers.
6. Сохранить совместимость password hashes, token validation, refresh-token revocation, rate limits, session lifecycle и production secret validation.

Изменения аутентификации требуют отдельного security review и regression suite. Этот аудит не разрешает менять поведение login.

### 4.4. Конфигурация приложения разделена на несколько контекстов

**Подтверждено:** `src/pharmaviyum/config.py`, `src/pharmaviyum/core/config.py` и `src/pharmaviyum/shared/core/config.py` каждый определяют application-level `Settings` и глобальный объект. `src/pharmaviyum/ai/config.py` определяет AI/provider-specific settings, включая provider, Redis и pgvector. Package initializer `shared.core` eagerly импортирует и повторно экспортирует `shared.core.config.settings`; поэтому импорт подмодулей `shared.core` создаёт этот settings object, даже если изученные consumers напрямую не читают его поля.

**Подтверждено:** `main.py` импортирует `settings` из `ai.config`; `database.py` импортирует `settings` из `config.py`; modular authentication route импортирует `core.config.settings`. `shared/core/__init__.py` eagerly импортирует и повторно экспортирует `shared.core.config.settings`, поэтому импорт `shared.core.database` косвенно загружает и создаёт этот settings object. Прямое чтение его полей в изученных consumers не обнаружено; dynamic и external consumers ещё не проверены.

**Оценка:** это отдельные settings-контексты с разными defaults, именами полей и правилами валидации. Настройки AI-провайдеров — обоснованная ответственность подсистемы; дублирование общих параметров приложения (environment, database, Redis, security, application identity) требует явного владельца.

**Рекомендации:**
- Определить один канонический application settings object и один документированный import path.
- Сохранить типизированные AI/provider settings для параметров только AI-подсистемы.
- Определить, как AI settings используют канонические значения общей инфраструктуры.
- Создать явную compatibility mapping для старых имён environment variables.
- Добавить тесты эффективных настроек для development, CI, Demo и утверждённых Production profiles.
- Не переименовывать environment variables и не менять defaults до инвентаризации deployment manifests, secrets, CI и runtime consumers.

### 4.5. Владение Database понятнее, чем пути импорта

**Подтверждено:** `database.py` создаёт SQLAlchemy async engine, session factory, declarative base и `get_db` dependency.

**Подтверждено:** `core/database.py` реэкспортирует объекты из `database.py`; `db/session.py` также реэкспортирует объекты session; `shared/core/database.py` используется отдельными imports modular-auth.

**Оценка:** есть один очевидный владелец реализации, но несколько путей импорта затрудняют понимание владения и повышают риск будущих перемещений.

**Рекомендации:**
- Считать `database.py` текущей канонической реализацией до принятия ADR об изменении.
- Инвентаризировать все импорты compatibility modules.
- Переносить импорты небольшими партиями, сохраняя compatibility re-exports на ограниченный переходный период.
- Добавить architecture test, запрещающий новые production imports из deprecated paths.
- Не переносить создание engine в общий `core/` или `shared/` без ясной причины, связанной с composition root.

### 4.6. Repository abstractions имеют разные контракты

**Подтверждено:** `core/repository.py` определяет `BaseRepository` с методами `get_by_id`, `get_all`, `count`, `create`, `update`, `delete`, `exists`. Patient repository наследуется от него.

**Подтверждено:** `db/repository.py` определяет `AsyncRepository` с другим API (`get`, `list`, `add`, `delete`) и явно оставляет владение транзакцией вызывающему коду.

**Наблюдение:** поиск по репозиторию обнаружил `db.AsyncRepository` в transaction-boundary test; это не является полным доказательством отсутствия других потребителей.

**Рекомендация:** выбрать одну конвенцию persistence adapters на основании реальных use cases, transaction semantics и требований к запросам. Не создавать универсальный generic repository, скрывающий доменные запросы. Сохранять domain-specific repositories там, где они выражают значимые query contracts.

### 4.7. Две реализации Unit of Work требуют проверки использования и семантики

**Подтверждено:** `core/uow.py` и `db/unit_of_work.py` обе определяют класс `UnitOfWork`, но с разными конструкторами и lifecycle semantics.

**Наблюдение:** целевой поиск по репозиторию не выявил production application call site для обеих реализаций.

**Рекомендация:** проверить все импорты и динамические ссылки, тесты и scripts, а затем решить, нужна ли одна реализация. Если она сохраняется, определить единый transaction contract: кто создаёт session, кто делает commit, rollback и close, поддерживаются ли nested transactions. Не оставлять два класса с одинаковым именем и разным поведением без документированной причины совместимости.

### 4.8. Размещение тестов имеет неоднозначную дополнительную область

**Подтверждено:** `pyproject.toml` задаёт `testpaths = ["tests"]`.

**Подтверждено:** в репозитории также существует `src/pharmaviyum/tests/conftest.py`, тогда как architecture tests расположены в корневом `tests/`.

**Оценка:** вложенный каталог тестов не входит в настроенный default test path. По имеющимся данным нельзя определить, является ли он legacy, вспомогательной инфраструктурой или намеренно запускается отдельно.

**Рекомендации:**
- Хранить тестовые наборы в корневом `tests/`, если у package-local tests нет отдельного документированного назначения.
- Инвентаризировать вложенные тесты и ссылки до перемещения или удаления.
- Удалять устаревшие fixtures только после проверки imports, CI commands и локальных workflows.
- Сохранять синтетические тестовые данные и не использовать жёстко заданную developer-specific БД в общих fixtures.
- Разделить scopes: unit, integration, API, architecture, security, contract и E2E.

### 4.9. Архитектурный контроль пока неполон

**Подтверждено:** `tests/architecture/test_ai_rag_boundaries.py` проверяет отдельные AI/RAG import boundaries. `tests/unit/test_architecture_boundaries.py` проверяет аннотацию repository port в PatientService, расположение ERP adapter и поведение tenant context.

**Оценка:** это полезные точечные тесты, но они пока не обеспечивают полную политику зависимостей всех backend-модулей.

**Рекомендация:** добавить небольшой набор детерминированных AST/import-graph проверок:
- запрещённые импорты между слоями;
- зависимости между доменами;
- политика доступа API к persistence;
- deprecated compatibility import paths;
- циклические импорты;
- владение модулями и разрешённые публичные интерфейсы.

Начинать следует с правил, которые можно доказать на текущем коде. Не создавать чрезмерный denylist, блокирующий законную framework composition или провоцирующий большой несвязанный рефакторинг.

### 4.10. Руководство по структуре репозитория содержит устаревший путь

**Подтверждено:** в дереве проверенной ветки отсутствует `scripts/start.sh`, хотя `docs/architecture/repository-structure.md` и русская версия называют его entrypoint запуска контейнера и миграций.

**Рекомендация:** исправить документацию на основании реального startup contract в Dockerfile/Compose после трассировки текущей команды контейнера и всех deployment callers. Не создавать placeholder script только для соответствия устаревшему документу.

## 5. Принципы целевой архитектуры

Цель — развиваемый модульный монолит, а не минимальное количество каталогов.

### Направление зависимостей

```text
Входящие адаптеры
  HTTP / CLI / workers / scheduled jobs
          |
          v
Application use cases
  orchestration / authorization workflow / transaction boundary
          |
          v
Domain model и domain policies
  invariants / value objects / domain services
          ^
          |
Исходящие порты
  persistence / cache / messaging / external services
          ^
          |
Infrastructure adapters
  SQLAlchemy / Redis / providers / filesystem / telemetry
```

Схема выражает политику зависимостей, а не утверждение, что все текущие модули уже ей соответствуют. Framework composition должна находиться в application composition root.

### Владение модулями

Предпочтительна вертикальная организация по бизнес-возможностям, если модуль имеет значимые domain rules, владение данными, workflows и тесты. При необходимости внутренняя структура может быть такой:

```text
modules/<capability>/
├── api/              # transport adapters, если принадлежат модулю
├── application/      # use cases и ports
├── domain/           # бизнес-правила и инварианты
├── infrastructure/   # persistence и внешние адаптеры
└── tests/            # необязательные тесты модуля, если их поддерживает tooling
```

Не создавайте пустые слои. Простые CRUD-возможности могут иметь более простую структуру. У shared-кода должен быть явный владелец; он не должен превращаться в свалку общих компонентов.

### Кандидаты для уточнения доменных границ

Это кандидаты для domain discovery, а не требование немедленно создавать каталоги:

- identity and access;
- pharmacy / tenant administration;
- patient records;
- drug catalog;
- inventory and stock movements;
- procurement and suppliers;
- prescriptions and dispensing;
- POS and sales;
- notifications;
- pharmacy synchronization / Edge;
- Mortarium AI.

Итоговые границы должны выводиться из существующих workflows, моделей, миграций, API, владения и инвариантов. Особенно важно сохранить атомарность, трассируемость и аудит на границах prescription, dispensing, inventory и POS.

## 6. Правила размещения нового кода

| Ответственность | Предпочтительный владелец | Правило |
|---|---|---|
| HTTP routing и serialization | `api/` или module `api/` | В route handlers не размещать многошаговые бизнес-сценарии и произвольную transaction policy. |
| Use cases | `application/` или module `application/` | Координировать domain behavior и ports; не зависеть от FastAPI request objects. |
| Бизнес-инварианты | module `domain/` | Избегать зависимостей от SQLAlchemy, Redis, HTTP и provider SDK. |
| Persistence implementation | `infrastructure/persistence/` или module adapter | Владеть SQLAlchemy queries и ORM mapping. |
| Внешние интеграции | `infrastructure/integrations/` | Скрывать provider SDK за стабильными ports там, где важны замена и тестирование. |
| Общая runtime-инфраструктура | явные infrastructure/composition modules | Logging, telemetry, cache и messaging должны иметь владельца lifecycle. |
| Конфигурация | canonical app settings + subsystem settings | Не создавать несколько глобальных settings objects для одной ответственности. |
| Миграции | корневой `alembic/` | Сохранять историю миграций и проверять forward/backward поведение. |
| Тесты | корневой `tests/` по scope/domain | Fixtures должны быть детерминированными и безопасными для окружения. |

## 7. План миграции

Этот аудит не утверждает перемещение файлов и изменение поведения приложения.

| Этап | Работа | Критерий завершения |
|---|---|---|
| 0. Baseline | Зафиксировать branch/commit, test commands, текущий CI, OpenAPI routes и runtime entry points | Воспроизводимая исходная точка и известные пробелы |
| 1. Dependency inventory | Построить import graph и call-site inventory для settings, repositories, UoW, routers и compatibility modules | Для каждого кандидата определён статус использования |
| 2. Security-sensitive workflows | Сопоставить authentication, tenant scope и PHI audit paths | Утверждены route-to-caller matrix и negative test plan |
| 3. Architecture decisions | Зафиксировать module boundaries, settings ownership, persistence и transaction conventions в ADR | ADR рассмотрены; нет недокументированных breaking decisions |
| 4. Enforcement | Добавить точечные architecture tests и CI checks | Тесты обнаруживают намеренные нарушения и проходят на исходном baseline |
| 5. Incremental migrations | Переносить по одной границе, сохраняя compatibility там, где требуется | Regression tests проходят; deprecated imports сокращаются |
| 6. Documentation alignment | Обновить repository guide, двуязычные индексы и документацию модулей | Ссылки корректны; документы соответствуют реализации |
| 7. Reassessment | Повторить dependency, test, security и route audits | Закрытие подтверждено фактами либо остаточные риски явно указаны |

## 8. Реестр рисков

| Риск | Последствие | Необходимый контроль |
|---|---|---|
| Консолидация authentication routes нарушит клиентов | Недоступность login/refresh/recovery | Route inventory, compatibility window, contract tests |
| Tenant checks переместят или продублируют неправильно | Утечка данных между аптеками | Fail-closed authorization tests и проверка PHI audit |
| Изменится transaction ownership | Частичные записи или потеря audit records | Явный transaction contract и failure-path tests |
| Консолидация settings изменит поведение окружения | Ошибка запуска или небезопасные defaults | Inventory env vars и profile-based validation tests |
| ORM/domain separation выполнится слишком быстро | Масштабный рискованный rewrite | Миграция по use cases, без big-bang conversion |
| Compatibility modules удалят преждевременно | Runtime/import failures | Call-site inventory и CI enforcement до удаления |
| Fixtures переместят/удалят вслепую | Потеря regression coverage | Test collection inventory и проверка точных CI commands |

## 9. Критерии приёмки

Изменение backend-архитектуры принимается только при выполнении условий:

1. Владелец модуля и разрешённый публичный интерфейс документированы.
2. Направление зависимостей явно задано и проверяется для изменённой границы.
3. Инварианты tenant, authorization, privacy, audit и transactions сохранены.
4. Там, где это необходимо, тесты покрывают ошибки и отрицательные authorization paths.
5. Миграции добавляются и проверяются; исторические ревизии не переписываются.
6. Runtime, worker, CLI, container и deployment entry points обновляются согласованно.
7. Не удаляются undocumented compatibility routes или import paths.
8. Английская и русская документация и навигация обновляются в одном изменении.
9. Указываются точные команды, commit SHA, пройденные/непройденные/пропущенные проверки и остаточные риски.
10. Production readiness не заявляется без evidence для соответствующего окружения.

## 10. Открытые вопросы для следующего прохода аудита

- Каковы полные import graphs и runtime consumers для `core/config.py`, `db/session.py`, `shared/core/database.py`, обеих repository classes и обеих Unit of Work classes?
- Какие authentication endpoints вызывает текущий frontend и какие используют внешние интеграции?
- Какие фактические маршруты приложения публикуются для legacy или пересекающихся authentication paths?
- Какие domain modules владеют существующими SQLAlchemy models и Alembic tables?
- Какие endpoints помимо patient API выполняют прямые ORM queries или commits?
- Каковы точные результаты test collection для корневых и вложенных test directories?
- Какая команда Docker/Compose/Ansible является реальным startup contract для каждого поддерживаемого окружения?

На эти вопросы нужно отвечать по исходному коду, тестам, workflow configuration и контролируемым runtime evidence, а не по названиям каталогов.

## 11. Связанные канонические документы

- [Карта зависимостей Backend](./BACKEND_DEPENDENCY_MAP.ru.md)
- [Структура репозитория](./repository-structure.ru.md)
- [Политика управления документацией](../DOCUMENTATION_GOVERNANCE.md)
- [Инженерный справочник](../ENGINEERING_HANDBOOK.ru.md)
- [Индекс ADR](../adr/README.ru.md)
- [Архитектурное видение системы](./pharmaviyum-architecture.ru.md)
- [P0.2: доменный контракт отпуска по рецепту](./P0_2_PRESCRIPTION_DISPENSING_DOMAIN_CONTRACT.ru.md)

---

**Решение по аудиту:** исходные выводы зафиксированы; рефакторинг реализации ожидает инвентаризации зависимостей, рассмотрения ADR и явного утверждения.

## 12. Исходное состояние исполняемых архитектурных проверок

В репозитории уже есть точечные архитектурные и authentication regression tests. Само наличие тестов полезно, но фактическую защиту при каждом изменении определяют их расположение и включение в CI.

| Проверка | Текущее расположение | Что проверяет | Видимость в изученном CI workflow |
|---|---|---|---|
| Зависимость PatientService от port | `tests/unit/test_architecture_boundaries.py` | Аннотация параметра конструктора указывает на `PatientRepositoryPort` | Входит в `pytest tests/unit/ -m unit` |
| Владение ERP adapter | Тот же файл | `ERPAdapter` объявлен в application ports | Входит в unit job |
| Поведение tenant context | Тот же файл | Отсутствующий tenant отклоняется; вложенный context восстанавливает родительский | Входит в unit job |
| OpenAPI-контракт активной authentication | `tests/unit/test_active_auth_routes.py` | Маршруты password recovery/reset существуют; случайный двойной API prefix отсутствует | Входит в unit job |
| Повторное использование reset token и обработка ошибок | Тот же файл | Отклонение повторного токена, claim до обновления и освобождение claim после DB failures | Входит в unit job |
| Границы AI/RAG | `tests/architecture/test_ai_rag_boundaries.py` | Orchestrator не импортирует выбранные concrete infrastructure и CRM modules | **Не выбирается** изученными CI-командами |

### 12.1 Пробел в enforcement

Изученный `.github/workflows/ci.yml` запускает `pytest tests/unit/ -m unit` и `pytest tests/integration/ -m integration`, а также отдельные RAG evaluation tests. Команды, явно запускающей `tests/architecture/`, в workflow нет. Следовательно, AI/RAG boundary tests присутствуют в репозитории, но их обязательное выполнение этим workflow не подтверждено. Это вывод о выборе тестов в CI, а не свидетельство того, что тесты завершаются ошибкой.

### 12.2 Рекомендуемое исправление

Добавить отдельный CI step с явным запуском архитектурного набора, например:

```bash
uv run pytest tests/architecture/ -v
```

Перед включением в обязательный gate следует проверить, что каталог самодостаточен, детерминирован и совместим с CI environment. Существующие unit- и integration-команды при этом оставить без изменений. Успешный запуск нужно фиксировать с точным commit SHA; в рамках этого аудита изучены конфигурация workflow и исходники тестов, но тестовый набор не запускался.

### 12.3 Ограничения текущего покрытия

Изученные тесты не доказывают:

- полноту runtime import graph и отсутствие import cycles;
- полный route-to-frontend-caller contract для authentication;
- какой из трёх settings objects фактически используется каждой deployed subsystem;
- эквивалентность database/session compatibility facades;
- владение transaction boundaries в inventory, dispensing и POS workflows;
- полное покрытие tenant isolation и PHI audit для всех endpoints.

Это остаётся задачами по сбору доказательств. Наличие нескольких architecture tests нельзя считать доказательством архитектурного соответствия всей системы.
