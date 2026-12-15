# Карта владения файлами Backend

**Статус:** первичная карта на основе проверенных фактов; это ещё не полный граф зависимостей каждого файла.  
**Ветка:** `docs/simplify-documentation-index-2026-12-15`  
**Область:** Python-пакет `src/pharmaviyum/`.  
**Связанные документы:** [Архитектурный аудит](./BACKEND_ARCHITECTURE_AUDIT.ru.md) · [Карта зависимостей](./BACKEND_DEPENDENCY_MAP.ru.md) · [Целевая структура](./REPOSITORY_TARGET_STRUCTURE.ru.md) · [English version](./BACKEND_FILE_OWNERSHIP_MAP.md)

## 1. Назначение и правила

Карта фиксирует текущее расположение, наблюдаемую ответственность, предлагаемого логического владельца, зависимости, видимые в проверенных импортах, и безопасные дальнейшие действия. Целевой путь — предложение, а не разрешение на перенос файла.

**Обозначения действий**
- **KEEP** — текущее расположение соответствует ответственности.
- **MOVE (planned)** — ответственность должна перейти в другое место целевой архитектуры; только после инвентаризации consumers/imports/tests.
- **CONSOLIDATE (planned)** — конкурирующим реализациям или абстракциям нужен явно определённый владелец.
- **DEPRECATE (planned)** — compatibility facade или legacy surface; удалять только после доказательства отсутствия использования.
- **INVESTIGATE** — доказательств пока недостаточно для безопасного решения.

## 2. Инвентаризация текущего пакета

В проверенной ветке находится 361 файл под `src/pharmaviyum/`. Количество файлов по верхнему уровню:

| Текущий каталог | Файлов | Первичная интерпретация |
|---|---:|---|
| `ai/` | 87 | AI-интеграции, orchestration и retrieval |
| `api/` | 43 | HTTP/WebSocket transport и endpoint composition |
| `core/` | 36 | Cross-cutting runtime, security и infrastructure |
| `models/` | 27 | ORM entities |
| `shared/` | 20 | Shared compatibility и cross-cutting code |
| `services/` | 17 | Application/domain service implementations |
| `db/` | 17 | Database base, migration config, seeds и persistence utilities |
| `schemas/` | 14 | Pydantic/API data contracts |
| `modules/` | 13 | Частичные capability modules (auth, notifications) |
| `cqrs/` | 6 | Commands, queries и event store |
| `events/` | 6 | Event bus, publishers и subscribers |
| `application/` | 3 | Ports/protocol abstractions |
| `repositories/` | 2 | Feature-specific repository implementation |

Количество отражает расположение файлов в данной ветке. Оно не доказывает runtime usage, полноту, качество или безопасность переноса.

## 3. Решения о владении по текущим областям

| Текущий путь | Наблюдаемая ответственность | Предлагаемый логический владелец | Действие |
|---|---|---|---|
| `api/v1/**` | HTTP endpoints и router composition | `modules/<capability>/api` (transport adapters) | MOVE (planned) |
| `api/websocket/**` | WebSocket transport, channels и handlers | `platform/realtime` или capability-owned adapters | INVESTIGATE |
| `api/dependencies.py`, `api/exceptions.py`, `api/middleware.py` | Общие API concerns | `bootstrap/http` или `platform/http` | INVESTIGATE |
| `models/**` | SQLAlchemy ORM entities разных бизнес-областей | `infrastructure/persistence/models` соответствующего capability | MOVE (planned) |
| `schemas/**` | Pydantic request/response contracts | `api/schemas` соответствующего capability или application contracts | MOVE (planned) |
| `services/**` | Смешанные сервисы (patient, ERP, catalog, outbox, cache, event bus, RAG) | Разделить по capability; технические adapters — в platform | CONSOLIDATE |
| `repositories/**` | Patient persistence implementation | Persistence adapter модуля patients | MOVE (planned) |
| `core/repository.py` | Generic SQLAlchemy repository base | `platform/persistence`, если сохраняется | INVESTIGATE |
| `db/repository.py` | Вторая generic async repository abstraction | Сравнить с `core/repository.py` и проверить использование | CONSOLIDATE |
| `application/ports/**` | Repository и ERP protocols | Application layer соответствующего capability | KEEP concept; relocate by owner |
| `modules/auth/**` | Частичная authentication feature | `modules/identity` или `modules/auth` с чётким scope | INVESTIGATE |
| `modules/notifications/**` | Только notification schemas | Notifications capability | KEEP concept; расширять только при необходимости |
| `cqrs/**` | Order command/query и event-store abstractions | Application layer соответствующего capability | INVESTIGATE |
| `events/**`, `shared/events/**`, `services/event_bus.py` | Пересекающаяся event infrastructure | Одна platform eventing implementation плюс capability events | CONSOLIDATE |
| `core/**`, `shared/core/**` | Пересекающиеся config, DB facades, logging, metrics, lifecycle и runtime utilities | `platform/**` и `bootstrap/**` | CONSOLIDATE |
| `db/base.py`, `db/session.py`, `database.py` | Database metadata/session/engine ownership | `platform/persistence` | Сохранить одного canonical owner; сначала карта consumers |
| `db/seeds/**` | Database seed data | `platform/persistence/seeds` или capability fixtures | INVESTIGATE |
| `ai/**` | AI provider и orchestration code | `ai/**` как ограниченная подсистема с capability-facing ports | KEEP concept; проверить внутренние границы |

## 4. Конкретные доказательства на уровне файлов

### 4.1 Router composition API и пересечение authentication

- `api/v1/router.py` импортирует `api.v1.auth.router` и несколько endpoint routers.
- `api/v1/__init__.py` импортирует legacy `api.v1.auth.router` и также `modules.auth.routes.login.router` под именем `modular_auth_router`.
- `api/v1/auth.py` определяет registration, token и current-user endpoints.
- `modules/auth/routes/login.py` определяет access-token login, refresh, logout и password-recovery/reset endpoints.

**Решение:** обе реализации являются кандидатами на включение в router composition, однако эта проверка не доказывает итоговый набор смонтированных routes, поведение при совпадении путей и то, какие пути вызывает frontend. Перед объединением экспортировать фактический FastAPI route table и сравнить его с frontend API callers. Authentication — production-critical boundary; пока не перемещать и не удалять ни одну реализацию.

### 4.2 Регистрация ORM-моделей

- `models/__init__.py` явно импортирует выбранный набор ORM entities.
- `models/user.py` импортирует `Base` из `src.pharmaviyum.database`.
- Корневой Alembic `env.py` импортирует models package для заполнения metadata (см. [Архитектурный аудит](./BACKEND_ARCHITECTURE_AUDIT.ru.md)).

**Решение:** сохранить единый явный механизм регистрации моделей и добавить тест набора metadata tables до переноса ORM-файлов в capability packages. Проверить каждый model module, а не только exports в `models/__init__.py`.

### 4.3 Цепочка Patient service/repository/port

Проверенные импорты показывают:
- `services/patient.py` зависит от `application.ports.repositories.PatientRepositoryPort`, patient ORM entity, Pydantic patient schemas, feature flags, metrics, cache и event bus.
- `repositories/patient.py` реализует SQLAlchemy persistence и наследуется от `core.repository.BaseRepository`.
- `application/ports/repositories.py` объявляет `PatientRepositoryPort`, но также импортирует ORM entity `Patient`.

**Оценка:** уже есть полезная основа разделения port/adapter, но application port связан с infrastructure ORM type. Service также напрямую обращается к cache/event/metrics infrastructure.

**Решение:** установить реальные места создания service и внедрения repository. Вводить application-facing entities/DTOs и capability-owned ports только если это оправдано use cases. SQLAlchemy models должны оставаться в persistence adapter. Не создавать abstraction layers исключительно ради шаблона.

### 4.4 Дублирующиеся generic repository abstractions

- `core/repository.py` определяет `BaseRepository` вокруг SQLAlchemy `AsyncSession`.
- `db/repository.py` определяет отдельный `AsyncRepository` вокруг SQLAlchemy `AsyncSession`.
- `repositories/patient.py` импортирует `BaseRepository` из `core.repository`.

**Решение:** проверить все использования и сравнить поведение (pagination, filtering, transaction ownership, result semantics, typing), прежде чем выбирать одну реализацию или сохранять обе для разных задач.

## 5. Примеры целевого владения

Это примеры целевых путей, а не текущие пути и не обязательство создать каждый каталог.

```text
src/pharmaviyum/
├── main.py
├── bootstrap/
│   ├── app.py
│   ├── lifespan.py
│   └── routers.py
├── modules/
│   ├── identity/
│   │   ├── api/
│   │   ├── application/
│   │   ├── domain/
│   │   └── infrastructure/
│   ├── patients/
│   │   ├── api/
│   │   ├── application/
│   │   ├── domain/
│   │   └── infrastructure/
│   ├── inventory/
│   ├── dispensing/
│   ├── sales/
│   └── ...
├── platform/
│   ├── persistence/
│   ├── cache/
│   ├── messaging/
│   ├── security/
│   ├── observability/
│   └── http/
└── ai/
```

Capability владеет своими use cases и business rules. Platform предоставляет технические механизмы, но не бизнес-политику. API adapters вызывают application use cases; domain code не должен зависеть от FastAPI, SQLAlchemy, Redis clients или provider SDKs.

## 6. Какие доказательства нужны до перемещения файлов

Для каждого кандидата на перенос добавить в машинно-генерируемую или проверенную вручную инвентаризацию:

1. Все importers (включая dynamic imports и string-based plugin registration).
2. Runtime registration sites (router inclusion, dependency injection, event handlers, task registration).
3. Frontend/API consumers и внешне документированные пути.
4. Tests, fixtures, factories и migration references.
5. Environment variables и читаемые configuration keys.
6. Side effects при импорте и startup/shutdown hooks.
7. Persistence model/table identity и Alembic metadata registration.
8. Целевой путь, compatibility shim plan, owner и rollback plan.

Рекомендуемые проверки в окружении проекта:
- Найти imports и symbol references каждого candidate module.
- Построить AST-based import graph и обнаружить cycles.
- Экспортировать фактический FastAPI route table и OpenAPI schema.
- Сравнить frontend generated-client operations с backend routes.
- Запустить unit/integration/API tests и migration graph checks.
- Добавить architecture tests для допустимых направлений зависимостей до переноса.

## 7. Контрольные точки безопасной миграции

Файл можно переносить только после прохождения применимых проверок:

- **G1 — Ownership:** согласован единственный владелец capability/platform.
- **G2 — Consumers:** инвентаризированы статические и динамические consumers.
- **G3 — Compatibility:** public route, schema, token, event и DB contracts не изменены либо версионированы.
- **G4 — Persistence:** нет непреднамеренного table rename/drop или расхождения Alembic history.
- **G5 — Verification:** соответствующие tests, lint, typing и OpenAPI diff проходят.
- **G6 — Operations:** Docker, CI/CD, deployment commands и observability продолжают работать.
- **G7 — Rollback:** изменение можно независимо откатить.

## 8. Ближайшие задачи

1. Экспортировать реально смонтированный API route table; разрешить дублирование auth routes и пересечение путей.
2. Инвентаризировать все импорты обеих repository abstractions.
3. Проследить создание patient service и repository injection; оценить ORM dependency в application port.
4. Построить полные карты consumers для configuration и database imports.
5. Сгенерировать полную CSV/Markdown-инвентаризацию всех 361 файлов с importers и target ownership, а не угадывать назначение по имени файла.
6. Только после этого предложить первое небольшое изменение с перемещением файлов.

**При подготовке этой карты production source files не перемещались и не удалялись.**
