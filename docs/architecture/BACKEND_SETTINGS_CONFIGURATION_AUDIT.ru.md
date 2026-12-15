# Аудит конфигурации Backend Settings

**Статус:** аудит исходного кода; фактические значения runtime-конфигурации не проверялись.  
**Проверенная ревизия:** `e9ccee474dea0ade1c042ec73a472188513933fb`  
**Дата проверки:** 2026-12-15  
**Область:** `src/pharmaviyum/config.py`, `core/config.py`, `shared/core/config.py`, `ai/config.py`, инициализация shared-core package, обнаруженные потребители и каноническая настройка database/session.

## Краткий вывод

В Backend существуют четыре независимо создаваемых контекста Pydantic Settings:

| Корень настроек | Обработка переменных окружения | Основная обнаруженная ответственность |
|---|---|---|
| `src.pharmaviyum.config.settings` | `.env`; без учёта регистра; неизвестные поля игнорируются | Канонический SQLAlchemy engine, legacy-аутентификация, Redis client, часть middleware и scripts |
| `src.pharmaviyum.core.config.settings` | `.env`; с учётом регистра; неизвестные поля игнорируются | Модульная аутентификация/security, email-конфигурация, отдельные core- и AI/RAG-компоненты |
| `src.pharmaviyum.shared.core.config.settings` | `.env`; с учётом регистра; неизвестные поля игнорируются | Объект настроек shared-core, который eagerly создаётся через `shared/core/__init__.py` как побочный эффект импорта пакета; прямых чтений его полей в проверенных потребителях не обнаружено |
| `src.pharmaviyum.ai.config.settings` | `.env`; без учёта регистра; неизвестные поля игнорируются | Конфигурация жизненного цикла FastAPI и AI provider, RAG, MCP и telemetry |

Это не псевдонимы одного объекта. Каждый модуль настроек при импорте создаёт собственный `Settings()` или `AISettings()`. Кроме того, импорт `src.pharmaviyum.shared.core.*` сначала выполняет `shared/core/__init__.py`, который импортирует и экспортирует `shared.core.config.settings` до загрузки запрошенного submodule. Поэтому один процесс может одновременно содержать разные значения environment, secret, database URL, Redis URL, CORS и сроков действия токенов.

**Не объединяйте эти настройки механическим рефакторингом.** Сначала зафиксируйте контракт окружения, карту потребителей каждого поля и тесты, сохраняющие поведение аутентификации, БД и AI.

## Обнаруженная runtime-схема

### База данных

- `src/pharmaviyum/database.py` создаёт общий async SQLAlchemy engine из корневого settings: `DATABASE_URL`, `DEBUG`, `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_TIMEOUT` и `DB_POOL_RECYCLE`.
- `src/pharmaviyum/core/database.py` и `src/pharmaviyum/db/session.py` экспортируют совместимые ссылки на тот же engine/session factory. Они не создают engine из `core.config.settings`.
- Корневые настройки нормализуют PostgreSQL URL для asyncpg, преобразуют `sslmode` в `ssl` и удаляют `channel_binding`.
- `src/pharmaviyum/shared/core/config.py` и `src/pharmaviyum/shared/core/__init__.py`
- `src/pharmaviyum/ai/config.py` определяет отдельный `PgVectorSettings.database_url` с приоритетом alias `PGVECTOR_DATABASE_URL`, затем `DATABASE_URL`. AI dependency container использует его для LangGraph checkpointer, тогда как vector store получает общий DB session factory приложения.

Таким образом, в AI runtime существуют два пути конфигурации подключения к БД: общий engine приложения и DSN checkpointer. Они могут намеренно указывать на одну БД, но текущие defaults и правила alias не гарантируют этого.

### Аутентификация и параметры токенов

- Legacy routes в `api/v1/auth.py` и `core/oauth2.py` используют корневые настройки (`JWT_ALGORITHM`, legacy-поля токенов и совместимость с root secret).
- Модульные routes в `modules/auth/routes/login.py` и `core/security/__init__.py` используют `core.config.settings` (`ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `SECRET_KEY`).
- Root defaults: access token — 1 440 минут, refresh token — 30 дней. Core defaults: 60 минут и 7 дней.
- У этих путей отличаются payload и правила проверки токенов. Считайте их отдельными security-контрактами, пока не согласованы владение routes и фактические клиенты.

Нельзя считать эти defaults фактическими значениями Production: переменные окружения могут независимо переопределять их.

### Конфигурация приложения и AI

- `main.py` импортирует `ai.config.settings` и использует его для environment-зависимого показа docs, CORS, поведения startup при ошибке, logging и static files.
- `ai.dependencies`, monitoring, OpenTelemetry и RAG ingestion используют AI settings для выбора provider, credentials, маршрутизации моделей, vector dimensions, RAG-параметров и telemetry.
- Core settings используются модульной аутентификацией/security, email delivery, отдельными rate-limit компонентами, AI API/session memory/RAG, Celery и другими core-сервисами.
- Root settings также используются каноническим DB engine, Redis client, legacy auth, WebSocket auth, частью middleware и operational scripts.
- Health/version endpoint явно импортирует root, core и AI roots и возвращает три отдельных представления environment/debug; shared-core settings создаётся отдельно как побочный эффект package initialization. Это подтверждает, что корни не объединены; это не доказывает совпадение их значений.

## Существенные различия defaults в исходном коде

| Параметр | Root settings | Core settings | AI settings |
|---|---|---|---|
| Чувствительность к регистру | Нет | Да | Нет |
| Поле окружения | `ENVIRONMENT`, string | `ENVIRONMENT`, enum | `environment`, literal |
| DB URL | Default для локального Docker | Default localhost; не используется canonical engine alias | Вложенный PgVector DSN, default localhost |
| DB pool | 5 / overflow 5 / timeout 30s / recycle 1800s | 20 / overflow 10 / recycle 3600s; не используется canonical engine alias | Нет application pool |
| Redis URL | `redis://redis:6379/0` | `redis://localhost:6379/0` | Вложенный AI Redis default `redis://localhost:6379/0` |
| JWT algorithm | `JWT_ALGORITHM` | `ALGORITHM` | Не является основной auth authority |
| Access token | 1 440 минут | 60 минут | — |
| Refresh token | 30 дней | 7 дней | — |
| CORS | `ALLOWED_ORIGINS` | `CORS_ORIGINS` | `cors_origins` |

Это defaults исходного кода, а не отчёт о переменных окружения или фактическом Production runtime.

## Настройки shared-core: создание как побочный эффект импорта

- `src/pharmaviyum/shared/core/__init__.py` импортирует и экспортирует `.config.settings` до импорта shared database facade и других членов пакета.
- Python выполняет initializer пакета до загрузки запрошенного submodule. Поэтому импорт `src.pharmaviyum.shared.core.database` также создаёт `shared.core.config.Settings()`.
- Это побочный эффект импорта, а не доказательство того, что значения shared settings являются authoritative. Прямых чтений полей этого объекта в проверенных потребителях не обнаружено.
- Не удаляйте `shared/core/config.py`, пока package initialization и возможные compatibility imports не будут целенаправленно перенесены и протестированы.

## Риски и пробелы проверки

1. **Разделённый источник environment.** Startup приложения читает AI environment, модульная аутентификация — core environment, legacy аутентификация — root environment. Несовпадение может привести к разному поведению безопасности и эксплуатации в одном процессе.
2. **Разделённые JWT-контракты.** Legacy и modular auth используют разные имена настроек, defaults и семантику токенов. Миграция должна проверить все клиенты, routes, refresh-процесс и непрерывность signing key.
3. **Разделённые database DSN.** Engine приложения использует root DSN; AI checkpointer может использовать вложенный PgVector DSN. Необходимо проверить целевую БД и TLS policy для каждого окружения.
4. **Различная чувствительность к регистру.** Core и shared-core settings чувствительны к регистру, root и AI — нет. Нужно проверить фактическое написание env-переменных и приоритет источников.
5. **Дублирующиеся Redis defaults.** Root, core и AI settings описывают разные локальные endpoints Redis. Основной Redis client сейчас читает root object; вложенные AI Redis settings — отдельная конфигурационная поверхность.
6. **Создание при импорте.** Settings создаются при импорте модулей. Тесты, меняющие env после импорта, могут увидеть уже созданные объекты, clients или engines. Для проверки приоритетов безопаснее изолированные subprocess-тесты или явная инъекция настроек.
7. **Побочный эффект импорта shared-core.** Импорт submodule shared-core выполняет initializer пакета и создаёт shared settings object; его validation может завершиться ошибкой ещё на этапе импорта.
8. **Значения deployed окружения не проверялись.** Этот аудит намеренно не читает секреты, значения переменных окружения и конфигурацию FastAPI Cloud.

## Рекомендуемая последовательность исправлений

1. **Инвентаризация:** составить карту каждого поля: потребитель, runtime-путь, env aliases, default и классификация секретности.
2. **Наблюдаемость:** добавить безопасную диагностику источника/наличия настройки и нормализованных несекретных значений без логирования credentials, DSN и данных пациентов.
3. **Contract tests:** проверить приоритет env aliases, регистр, валидацию, нормализацию URL, требования к secret и ожидаемое совпадение общих параметров в изолированных процессах.
4. **Выбор authority:** определить единый источник настроек приложения/runtime, единый источник database connection и явные вложенные AI provider settings. Доменные настройки можно группировать, но cross-cutting инфраструктурные параметры не должны дублироваться.
5. **Постепенная миграция:** добавить compatibility exports/adapters, переносить по одной группе потребителей и сохранять старые env aliases на документированный период deprecation.
6. **Отдельная проверка auth:** до удаления любого auth-пути проверить legacy и modular login, access-token verification, refresh rotation, logout/revocation, password recovery и непрерывность signing key.
7. **Runtime-проверка:** сначала проверить Demo, затем Production только утверждённой процедурой релиза. Code default не является доказательством deployed-конфигурации.

## Что этот аудит не утверждает

- Он не утверждает, что какой-либо deployed secret, database URL, Redis URL или environment value неверен.
- Он не разрешает объединение settings или переписывание аутентификации.
- Он не подтверждает готовность Production или полноту покрытия конфигурации.
- Изменений runtime-кода приложения в рамках аудита нет.

## Проверенные источники

- `src/pharmaviyum/config.py`
- `src/pharmaviyum/core/config.py`
- `src/pharmaviyum/shared/core/config.py` and `src/pharmaviyum/shared/core/__init__.py`
- `src/pharmaviyum/ai/config.py`
- `src/pharmaviyum/database.py`, `core/database.py`, `db/session.py`
- `src/pharmaviyum/main.py`, `api/v1/endpoints/health.py`
- `modules/auth/routes/login.py`, `core/security.py`, `core/security/__init__.py`, `api/v1/auth.py`, `core/oauth2.py`
- `ai/dependencies.py`, `ai/mortarium_rag/ingestion/celery_app.py`, `observability/opentelemetry.py`
- Результаты GitHub code search по импортам трёх явно используемых корней settings; shared-core package initialization проверен отдельно

Повторяйте аудит после изменений конфигурации, аутентификации, БД или deployment.
