# Целевая структура репозитория

**Статус:** предлагаемая целевая структура; пути приложения не перемещались.  
**Проверенная ветка:** `docs/simplify-documentation-index-2026-12-15`  
**Английская версия:** [Repository Target Structure](./REPOSITORY_TARGET_STRUCTURE.md)  
**Текущая инвентаризация:** [Структура репозитория](./repository-structure.ru.md) · [Карта зависимостей Backend](./BACKEND_DEPENDENCY_MAP.ru.md)

## 1. Архитектурное решение

Для Backend предлагается **модульный монолит, организованный по бизнес-возможностям (business capabilities)**. Сохраняем одно React frontend-приложение. Локальную разработку, FastAPI Cloud Demo, Pharmacy Edge Production и мониторинг держим отдельными топологиями развёртывания.

Это эволюционная целевая модель, а не команда массово переместить файлы. В проверенном дереве находятся 355 Python-файлов в `src/pharmaviyum/`, 351 frontend-файл, 132 тестовых файла, 42 корневых скрипта, 206 файлов документации и конфигурационные/deployment entry points в корне. Массовое перемещение до анализа импортов и ссылок создаст лишний риск.

Не создаём универсальные свалки `common/`, `helpers/`, `misc/`, `utils2/`. Каталог должен отражать устойчивую техническую ответственность или бизнес-возможность. Пустой scaffolding не создаём.

## 2. Целевое дерево верхнего уровня

Стандартные entry points инструментов и хостинга остаются в корне: многие инструменты ожидают именно эти пути.

```text
Pharmaviyum-ERP/
├── .agents/                 # Skills и инструкции AI-агентов
├── .devcontainer/           # Воспроизводимая среда разработки
├── .github/                 # CI, security automation, workflows
├── .husky/                  # Git hooks
├── .pi/                     # Конфигурация Pi, пока поддерживается
├── .qwen/                   # Конфигурация Qwen, пока поддерживается
├── alembic/                 # Неизменяемая история миграций БД
│   └── versions/
├── ansible/                 # Provisioning и эксплуатация Pharmacy Edge
│   ├── inventory/
│   ├── playbooks/
│   ├── roles/
│   └── tests/
├── artifacts/               # Только небольшие целевые fixtures
├── assets/                  # Статические ресурсы продукта и документации
├── deploy/                  # Deployment-specific assets
├── docker/                  # Container assets, monitoring, DB init
├── docs/                    # Каноническая продуктовая и инженерная документация
│   ├── adr/ architecture/ development/ deployment/
│   ├── devops/ guides/ operations/ security/ workflows/
├── frontend/
│   └── shadcn-admin/         # Единственное React/TypeScript/Vite приложение
├── nginx/                   # Отдельно, пока конфигурация поддерживается независимо
├── scripts/                 # Тонкие developer/ops entry points
├── src/
│   └── pharmaviyum/          # Единственный Python application package
├── tests/                   # Unit, integration, API, architecture, E2E
├── .env.example
├── .env.prod.example
├── AGENTS.md
├── Dockerfile
├── Makefile
├── README.md / README.ru.md
├── alembic.ini
├── docker-compose*.yml
├── pyproject.toml
├── pytest.ini
└── uv.lock
```

Это карта владения, а не требование создать все каталоги. Сохраняем раздельными `ansible/`, `docker/`, `deploy/`, `alembic/`, `docs/`, `frontend/`, `src/` и `tests/`: у них разные lifecycle, security, build и release responsibilities.

## 3. Целевая структура Backend: модульный монолит

### 3.1. Целевое дерево пакета

```text
src/pharmaviyum/
├── main.py                       # ASGI composition root
├── bootstrap/                    # Только startup wiring
│   ├── app.py
│   ├── lifespan.py
│   └── container.py
├── modules/                      # Бизнес-возможности / bounded contexts
│   ├── identity/                 # Credentials, authentication, sessions
│   ├── tenancy/                  # Pharmacy membership, tenant scope, RBAC
│   ├── patients/                 # Patient records и PHI workflows
│   ├── catalog/                  # Справочные данные лекарств и устройств
│   ├── inventory/                # Stock, batches, FEFO, movement ledger
│   ├── procurement/              # Поставщики, заказы, приёмка
│   ├── dispensing/               # Проверка рецепта и отпуск
│   ├── sales/                    # POS, платежи, возвраты
│   ├── audit/                    # Audit contracts и запросы
│   ├── synchronization/          # Central/Edge inbox, outbox, replication
│   └── reporting/                # Read models и отчётность
├── platform/                     # Технические возможности без pharmacy policy
│   ├── config/ database/ cache/ messaging/
│   ├── storage/ security/ observability/
│   ├── health/ integrations/
├── ai/                           # Bounded subsystem Mortarium AI
│   ├── api/ application/ domain/ infrastructure/ evaluation/
├── shared/                       # Минимальные примитивы с низкой связностью
│   ├── kernel/                   # IDs, clocks, result/error primitives
│   └── contracts/                # Межмодульные event/API contracts
└── __init__.py
```

Это **цель**, а не текущее состояние. Нельзя одной операцией переносить существующие `api/`, `models/`, `schemas/`, `services/`, `repositories/`, `db/`, `core/`, `config.py` или `database.py`.

### 3.2. Контракт внутренней структуры модуля

Модуль вводит только те слои, которые ему действительно нужны:

```text
modules/<capability>/
├── api/              # FastAPI routers, transport DTOs, dependencies
├── application/      # Use cases, orchestration, ports, transaction boundary
├── domain/           # Entities, value objects, invariants, policies
└── infrastructure/   # ORM mappings, persistence и provider adapters
```

- `domain` не импортирует FastAPI, SQLAlchemy, Redis, provider SDK и infrastructure других модулей.
- `application` владеет orchestration use cases и ports; зависит от собственного domain и стабильных shared contracts.
- `infrastructure` реализует ports и владеет persistence/provider details.
- `api` — transport adapter: проверяет входные данные, вызывает use case и преобразует результат/ошибку в HTTP.
- Слои без обоснованного содержимого не создаются; пустых папок быть не должно.
- Межмодульное взаимодействие использует явный application contract или опубликованное событие, а не ORM models или внутренние repositories другого модуля.
- Направление зависимостей — внутрь: API/infrastructure → application → domain. Циклические импорты запрещены.

### 3.3. Владение бизнес-возможностями

| Возможность | Владеет | Не владеет |
|---|---|---|
| Identity | Credentials, auth lifecycle, sessions | Аптечными остатками или клинической политикой |
| Tenancy | Pharmacy membership, tenant resolution, RBAC | Реализацией password hashing |
| Patients | Patient records, PHI access workflow | Общей механикой login/session |
| Catalog | Справочной идентичностью и provenance | Фактическими аптечными остатками |
| Inventory | Stock ledger, batches, reservations, FEFO | POS payment settlement |
| Procurement | Suppliers, purchase orders, receiving | Разрешением на отпуск |
| Dispensing | Prescription validation и dispense record | Внутренними деталями inventory persistence |
| Sales | Checkout, payments, returns, sale lifecycle | Владением справочным каталогом |
| Audit | Audit contracts, integrity, query access | Принятием всех бизнес-решений |
| Synchronization | Inbox/outbox, idempotency, replication | Повторной реализацией domain invariants |
| Mortarium AI | Retrieval, agent orchestration, providers, evaluation | Авторитетной записью ERP без утверждённых application commands |

До переноса кода границы нужно сверить с реальными models, migrations, APIs и workflows.

## 4. Целевая структура Frontend

Manifest и lockfile остаются рядом с единственным приложением:

```text
frontend/shadcn-admin/
├── public/
├── src/
│   ├── app/             # Shell, providers, route composition
│   ├── routes/          # Композиция маршрутов
│   ├── features/        # UI inventory, POS, patients, catalog
│   ├── entities/        # Повторно используемые domain-facing UI representations
│   ├── shared/
│   │   ├── api/         # Generated API client и transport
│   │   ├── components/  # Design system и primitives
│   │   ├── hooks/ lib/ types/
│   └── styles/
├── tests/
├── package.json
├── bun.lock
└── vite.config.ts
```

Перед принятием taxonomy нужно изучить точное текущее дерево frontend. Сохраняем соглашения shadcn-admin и не переписываем UI в рамках уборки папок. Для generated API client документируем источник schema и команду генерации.

## 5. Целевая структура тестов

```text
tests/
├── unit/
│   ├── modules/<capability>/
│   └── platform/
├── integration/
│   ├── modules/<capability>/
│   ├── database/
│   └── messaging/
├── api/<capability>/
├── architecture/       # Import rules и layering constraints
├── security/           # Auth, tenant isolation, PHI, authorization
├── e2e/                # Сквозные пользовательские workflows
├── load/
├── factories/
└── conftest.py
```

Не перемещать тесты до инвентаризации pytest node IDs, CI selectors, markers, fixtures, coverage paths и tooling. Перемещение пути может сломать CI даже без нарушения импортов.

## 6. Политика корневых файлов

В корне остаются стандартные tool configs (`pyproject.toml`, `uv.lock`, `pytest.ini`, `alembic.ini`), developer entry points (`README*`, `AGENTS.md`, `Makefile`), hosting/build entry points (`Dockerfile`, `docker-compose*.yml`) и общие repository policies (`LICENSE`, `.gitignore`, editor/linter config). Не перемещайте их в универсальную папку `config/`.

## 7. Таксономия скриптов

В проверенном дереве — 42 корневых скрипта. Сначала инвентаризировать каждого caller, окружение, побочные эффекты и lifecycle. Затем вводить категории — только если в категории несколько поддерживаемых скриптов:

- `scripts/dev/` — локальная разработка;
- `scripts/db/` — migration, backup, restore, seed;
- `scripts/catalog/` — импорт/обслуживание справочных каталогов;
- `scripts/ai/` — RAG evaluation/index maintenance;
- `scripts/quality/` — CI/pre-commit checks;
- `scripts/ops/` — эксплуатационные утилиты.

Скрипты остаются тонкими entry points; повторно используемая Python-логика находится в тестируемых packages. Разрушающие операции требуют явного подтверждения и безопасных defaults.

## 8. План миграции и контрольные точки

### Этап 0 — инвентаризация, без изменения путей
1. Зафиксировать base commit и состояние working tree.
2. Построить полный AST import graph и классифицировать dynamic imports.
3. Инвентаризировать ссылки на scripts, configs, Docker/Compose assets, workflows и docs.
4. Экспортировать FastAPI route table и OpenAPI snapshot.
5. Сопоставить ORM models и Alembic revisions с бизнес-возможностями.
6. Зафиксировать pytest node IDs, CI commands, coverage settings и frontend build paths.

**Контрольная точка:** для каждого кандидата известны владелец, потребители, риск и команда проверки.

### Этап 1 — закрепить границы без перемещения
Добавить architecture tests для направлений зависимостей; правила владения новыми модулями; запрет новых cross-module imports ORM/infrastructure; утвердить ADR для canonical settings/session dependency; зафиксировать auth и критические pharmacy route/API contracts.

**Контрольная точка:** проверки проходят на текущей структуре с явными исключениями.

### Этап 2 — миграция одного vertical slice
Выбрать ограниченную low-risk возможность (лучше read-only catalog query до inventory, dispensing, POS или PHI workflows). Переносить по одному use case/adapter; сохранять публичное API; избегать изменений schema; добавить unit/integration/API/architecture tests; обновить все ссылки и packaging в одном PR; при необходимости оставить compatibility shims на период deprecation.

**Контрольная точка:** нужный CI проходит; route/OpenAPI snapshots не меняются без согласования; data migration имеет отдельный план.

### Этап 3 — консолидация platform packages
Переносить settings, database/session, cache, messaging, observability и provider clients только после consumer maps. Бизнес-правила не должны попадать в `platform/`.

### Этап 4 — удаление compatibility code
Удалять старые модули только после нулевых static/dynamic references, успешного CI, проверки Docker/FastAPI Cloud/Ansible paths, обработки deprecation notes и документирования rollback.

## 9. Запрещённые короткие пути

- Массовое переименование пакетов `src/pharmaviyum`.
- Глобальный search/replace import paths без AST-aware validation.
- Переименование database tables или Alembic revisions в рамках уборки директорий.
- Одновременный рефакторинг auth, tenant authorization, PHI, dispensing и POS.
- Перемещение deployment assets до аудита всех hosting/Ansible references.
- Удаление кода как «неиспользуемого» только из-за отсутствия результата GitHub code search.
- Создание универсальных пакетов `common`, `helpers`, `misc`, `utils2`.

## 10. Критерии приёмки

Структура готова к реализации только когда: для текущих путей известны владельцы и решения; import/dynamic-import inventories воспроизводимы; API/OpenAPI и frontend route contracts зафиксированы; models/tables/migrations сопоставлены с capabilities; CI/Docker/FastAPI Cloud/Compose/Ansible references покрыты проверками; architecture tests контролируют границы; каждая миграция мала, обратима и тестируется отдельно.

**Статус:** целевая структура задокументирована. Пути source, frontend, tests, migrations, deployment и root configuration не перемещались и не удалялись.
