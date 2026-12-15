# Карта потребителей и контрактов Backend Settings

**Статус:** карта по исходному коду; deployed-значения и секреты не проверялись.  
**Проверенная ревизия:** `cea1c81136ed689a0758c37ef0413a2904267c36`  
**Дата:** 2026-12-15  
**Связанный аудит:** [Аудит конфигурации Backend Settings](./BACKEND_SETTINGS_CONFIGURATION_AUDIT.ru.md)

## Назначение

Предыдущий аудит выявил четыре независимо создаваемых корня настроек, включая объект shared-core settings, который создаётся как побочный эффект импорта. Этот документ показывает важнейших runtime-потребителей и фиксирует конкретные конфликты контрактов, которые необходимо устранить до унификации.

Результаты GitHub code search помогают инвентаризации, но не доказывают, что найдены все динамические обращения и косвенные импорты. Пути ниже проверены в исходном коде, но не являются автоматически построенным исчерпывающим dependency graph.

## Карта runtime-потребителей

| Область | Используемый корень настроек | Runtime-потребители | Следствие для контракта |
|---|---|---|---|
| Настройки и logging shared-core | Shared `shared.core.config.settings` | `shared/core/__init__.py`; `shared/core/logging.py::setup_logging` | `shared.core.logging` читает `settings.LOG_LEVEL` и настраивает root logger при импорте модуля. Это активный потребитель настроек и побочный эффект импорта. |
| SQLAlchemy engine приложения | Root `config.settings` | `database.py`; compatibility exports в `core/database.py` и `db/session.py` | Общий engine управляется root DB URL и pool-параметрами. Core DB defaults его не настраивают. |
| Общий Redis client | Root `config.settings` | `redis_client.py` | Root Redis URL, max connections и socket timeouts настраивают клиент приложения. |
| Redis health probe | Core `core.config.settings` | `core/health.py::check_redis` | При разных effective values probe может проверять другой Redis endpoint, чем общий клиент приложения. |
| Celery ingestion broker/backend | Core `core.config.settings` | `ai/mortarium_rag/ingestion/celery_app.py` | Worker broker может использовать другой Redis endpoint. |
| LangGraph checkpointer | AI `ai.config.settings.pgvector.database_url` | `ai/dependencies.py` | Отдельный DSN с приоритетом alias `PGVECTOR_DATABASE_URL`, затем `DATABASE_URL`. |
| Legacy HTTP JWT | Root `config.settings` | `core/oauth2.py`, `api/v1/auth.py` | Использует `API_SECRET_KEY` и `JWT_ALGORITHM`; срок токена задаётся legacy-полями. |
| Modular auth JWT | Core `core.config.settings` | `core/security.py`, `core/security/__init__.py`, modular auth routes | Использует `SECRET_KEY` и `ALGORITHM`; отдельные сроки access/refresh и claims типа токена. |
| WebSocket JWT | Root `config.settings` | `api/websocket/auth.py` | Использует root `API_SECRET_KEY`, но жёстко задаёт `HS256`, а не читает `JWT_ALGORITHM`. |
| Environment/CORS/lifecycle FastAPI | AI `ai.config.settings` | `main.py` | Environment и CORS приложения независимы от root/core environment fields. |
| Core environment/logging/metrics | Core `core.config.settings` | `core/logging.py`, `core/metrics.py`, `core/health.py`, `core/lifecycle.py` | Эксплуатационные метаданные могут отличаться от environment приложения. |
| CORS middleware helper | Root `config.settings` | `middleware/cors.py` | Существует второй CORS-контракт; нужно подтвердить, подключён ли helper в каноническом пути запуска приложения. |
| AI provider/RAG/MCP/telemetry | AI `ai.config.settings` | `ai/dependencies.py`, `api/v1/monitoring.py`, `observability/opentelemetry.py`, RAG tasks | Вложенные provider settings являются доменными настройками; не следует превращать их в плоский общий settings. |
| Email, object storage, POS integration, Celery retry | Core `core.config.settings` | `core/email_config.py`, `storage/object_storage.py`, `core/health.py`, Celery app | Это integration settings уровня core; необходимо сохранить их validation и TLS constraints. |

## Подтверждённые конфликты контрактов

### 1. Приоритет secret aliases может разделить JWT signing keys

Root settings выбирает:

`API_SECRET_KEY or SECRET_KEY`

и записывает выбранное значение обратно в оба атрибута.

Core settings сначала выбирает `SECRET_KEY` и копирует `API_SECRET_KEY` только если `SECRET_KEY` отсутствует.

Поэтому, если в окружении заданы обе переменные с разными значениями:

- Legacy JWT signing/verification использует выбранный root `API_SECRET_KEY`.
- Modular JWT signing/verification использует core `SECRET_KEY`.

Таким образом, один процесс может использовать два signing keys, хотя оба settings-класса поддерживают совместимость имён переменных. Это детерминированный конфликт приоритета в исходном коде, а не доказательство того, что текущий deployment содержит разные значения.

**Требуемый контракт:** одна canonical secret variable и одно явное правило compatibility precedence, закреплённое тестами до миграции. Ни при каких условиях не логировать значения.

### 2. Redis client, health checks и workers могут обращаться к разным endpoints

- `redis_client.py` создаёт общий pool приложения из root `REDIS_URL`.
- `core/health.py::check_redis` создаёт отдельный probe client из core `REDIS_URL`.
- `core/ai/mortarium_rag/ingestion/celery_app.py` настраивает Celery broker и backend из core `REDIS_URL`.

Root default: `redis://redis:6379/0`; core default: `redis://localhost:6379/0`.

Если effective values различаются, успешный readiness probe не обязательно доказывает работоспособность общего Redis client приложения или Celery broker. Health endpoint может проверять другой сервис или Redis database.

**Требуемый контракт:** один canonical Redis endpoint для app, health probe и worker broker, если только отдельная топология не предусмотрена явно. При разных endpoints health checks должны отдельно идентифицировать и проверять каждую зависимость.

### 3. WebSocket token algorithm не согласован с legacy JWT setting

Legacy HTTP JWT использует `JWT_ALGORITHM`. WebSocket token validation жёстко задаёт `HS256`.

Если настроенный legacy algorithm изменится, HTTP и WebSocket validation могут разойтись. Это несогласованность code paths; не меняйте её без проверки уже выданных токенов и клиентов.

**Требуемый контракт:** централизовать token verification policy либо явно описать отдельный WebSocket token contract и покрыть его тестами.

### 4. AI checkpointer и database приложения используют разные правила DSN

Engine приложения использует root `DATABASE_URL` и asyncpg normalization. LangGraph checkpointer использует `PgVectorSettings.database_url`, где aliases имеют приоритет `PGVECTOR_DATABASE_URL`, затем `DATABASE_URL`, а нормализация предназначена для psycopg/libpq.

Разделение может быть намеренным, поскольку checkpointer использует другой драйвер, но целевая БД и владение схемой должны быть определены. Нельзя считать, что fallback на `DATABASE_URL` гарантирует одинаковые effective endpoints, если задан `PGVECTOR_DATABASE_URL`.

**Требуемый контракт:** явно документировать, используют ли checkpointer и application data одну БД, и независимо валидировать оба DSN, не раскрывая credentials.

## Дополнительные технические замечания

- `shared/core/__init__.py` eagerly импортирует shared settings object и `shared.core.logging`. Logging-модуль читает `settings.LOG_LEVEL` и вызывает `setup_logging()` при импорте, настраивая root logger процесса. Поэтому импорт shared-core submodule может иметь побочный эффект в виде конфигурации logging.
- `core/database.py` экспортирует общий engine/session factory из `database.py`; core `DB_POOL_SIZE`, `DB_MAX_OVERFLOW` и `DB_POOL_RECYCLE` не настраивают этот engine.
- `main.py` использует AI settings для environment/CORS/lifecycle приложения, а `/version` показывает core и root environment/debug как отдельные значения. Это доказательство нескольких authorities, а не гарантия, что эти поля безопасно раскрывать бессрочно.
- Root CORS middleware и AI app CORS configuration — разные поверхности. Перед удалением любой из них необходимо проверить, какая реально подключена.
- AI settings содержит вложенные provider-specific настройки. API keys должны оставаться в формате `SecretStr`; нельзя сериализовать settings objects в логи или diagnostics.
- Settings и некоторые infrastructure objects создаются при импорте. Тесты, меняющие environment variables после импорта, могут давать ложное представление, если не изолировать процесс или не перезагрузить модули.

## План тестирования до унификации

1. Создавать root и core settings в изолированных subprocess с разными sentinel values для `SECRET_KEY` и `API_SECRET_KEY`; проверять ожидаемый canonical precedence, не выводя значения.
2. Проверить case-sensitivity и alias precedence root/core/AI с точным написанием environment variables.
3. Проверить, что app Redis, health probe и Celery broker используют один предусмотренный endpoint либо явно смоделировать разные endpoints.
4. Проверить WebSocket и HTTP JWT verification на одном настроенном algorithm и согласованном token contract.
5. Независимо проверить application engine и LangGraph checkpointer DSN normalization, включая SSL query parameters и особенности драйверов.
6. Добавить безопасную диагностику конфигурации: только environment name, source/presence flags и несекретные нормализованные параметры. Не раскрывать пароли, полные DSN, API keys, JWT secrets или данные пациентов.
7. Запустить тесты в CI, затем проверить Demo read-only health checks до рассмотрения любого Production release.

## Проверенные исходники

- `src/pharmaviyum/config.py`
- `src/pharmaviyum/core/config.py`
- `src/pharmaviyum/ai/config.py`
- `src/pharmaviyum/database.py`, `src/pharmaviyum/core/database.py`, `src/pharmaviyum/db/session.py`
- `src/pharmaviyum/redis_client.py`, `src/pharmaviyum/core/health.py`
- `src/pharmaviyum/ai/mortarium_rag/ingestion/celery_app.py`, `src/pharmaviyum/ai/dependencies.py`
- `src/pharmaviyum/core/oauth2.py`, `src/pharmaviyum/core/security.py`, `src/pharmaviyum/core/security/__init__.py`
- `src/pharmaviyum/api/websocket/auth.py`, `src/pharmaviyum/main.py`, `src/pharmaviyum/api/v1/endpoints/health.py`

Это снимок исходного кода, а не описание live environment. Перед изменениями реализации перепроверьте его на целевом commit.
