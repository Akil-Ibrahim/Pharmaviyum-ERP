# ADR-0001: Стратегия консолидации Backend Settings

- **Статус:** Принято — только стратегия миграции; выбор канонического модуля отложен
- **Дата:** 2026-12-15
- **Связанный аудит:** [Аудит конфигурации Backend Settings](../BACKEND_SETTINGS_CONFIGURATION_AUDIT.ru.md)

## Контекст

Сейчас в Backend существуют четыре независимо создаваемых контекста настроек:

1. src/pharmaviyum/config.py — legacy application, database, Redis и legacy-auth configuration.
2. src/pharmaviyum/core/config.py — modular application/security/email configuration.
3. src/pharmaviyum/shared/core/config.py — shared-core settings, косвенно создаваемые eager initializer shared/core/__init__.py.
4. src/pharmaviyum/ai/config.py — AI provider, RAG, MCP, telemetry и application-lifecycle configuration.

Контексты различаются именами полей, defaults, чувствительностью к регистру env-переменных, правилами validation, нормализацией URL и обработкой secrets. Потребители распределены между legacy и modular auth, каноническим SQLAlchemy engine, FastAPI startup, AI checkpointer и инфраструктурными clients.

Механическое объединение может изменить валидность и срок действия токенов, выбор signing key, адрес БД, TLS-поведение, Redis routing, CORS или условия отказа при startup. Defaults в исходном коде не доказывают фактические deployed values.

## Решение

Принять **поэтапную миграцию с предварительной фиксацией контрактов**. Не объединять четыре settings-класса и не удалять ни один модуль в рамках текущего изменения.

Итоговый канонический модуль application settings пока **не выбирается**. Выбор заблокирован до создания полной карты полей и потребителей и исполняемых compatibility tests. Это исключает выбор модуля только по названию или кажущейся центральной роли, без подтверждения реального runtime ownership.

Целевая архитектура должна сохранять следующие границы:

- Один авторитетный контракт application/runtime settings для сквозных параметров (environment, logging, CORS и identity приложения).
- Один авторитетный контракт подключения к БД приложения и явно документированная политика DSN для AI checkpointer.
- Явные AI-domain settings для provider credentials, model routing, RAG, MCP и AI telemetry.
- Отсутствие независимых копий общих инфраструктурных параметров в legacy, core и shared-core.
- Compatibility adapters/exports на время миграции, с документированными env aliases и периодом deprecation.

## Обязательные условия до выбора канонического модуля

1. Инвентаризировать каждое объявленное поле во всех четырёх контекстах, включая вложенные AI settings.
2. Зафиксировать каждого потребителя и определить, читает ли он значение напрямую, передаёт его компоненту или только вызывает создание settings object.
3. Зафиксировать имена env-переменных, aliases и приоритеты, .env behavior, case sensitivity, defaults, validators и классификацию секретности.
4. Разрешить конфликты источников ENVIRONMENT, DATABASE_URL, Redis, CORS и JWT settings.
5. Добавить тесты в изолированных процессах для env parsing, alias precedence, validation и URL normalization.
6. Добавить auth compatibility tests для legacy и modular login, token signing/verification, сроков access/refresh, refresh rotation, logout/revocation и password recovery.
7. Проверить, что application engine и AI checkpointer подключаются к нужной БД и используют правильную TLS policy в каждом deployment environment, не раскрывая credentials.
8. Сверить план миграции с Demo до любого Production rollout.

## Последовательность миграции

1. **Инвентаризация:** подготовить матрицу контрактов полей и карту потребителей.
2. **Тестирование:** зафиксировать текущее поведение characterization tests до изменения ownership.
3. **Проектирование:** выбрать канонический модуль и опубликовать обновлённый ADR с явным ownership полей и mapping совместимости.
4. **Adapters:** предоставить legacy-потребителям канонические значения без изменения поведения.
5. **Миграция потребителей:** переносить по одной ограниченной группе; удалять дублирующие чтения только после успешных тестов.
6. **Устранение побочных эффектов импорта:** прекратить eager создание settings в shared/core/__init__.py, сохранив поддерживаемые imports и удалив shared settings object.
7. **Deprecation aliases:** объявить старые env names и сохранять их в течение измеренного периода совместимости.
8. **Удаление legacy-контекстов:** только после проверок потребителей по всему репозиторию, тестов, Demo validation и утверждённого Production release.

## Последствия

### Положительные

- Предотвращает случайные изменения поведения auth и инфраструктуры.
- Делает владение конфигурацией явным и тестируемым.
- Разделяет application-wide settings и AI-domain configuration.
- Позволяет выполнять миграцию безопасными, проверяемыми этапами с точками отката.

### Издержки

- Временно сохраняются compatibility code и несколько settings contexts.
- Матрица полей и characterization tests требуют отдельной инженерной работы.
- Выбор канонического модуля откладывается до получения достаточных доказательств.

## Вне рамок решения

- ADR не разрешает менять secrets или deployed environment variables.
- ADR не утверждает, что текущие Demo или Production values неверны.
- ADR не разрешает redesign аутентификации, миграцию БД или изменения deployment.
- ADR не утверждает, что все потребители настроек уже исчерпывающе обнаружены.

## Когда пересмотреть

После подготовки полной матрицы полей/потребителей и characterization tests. Затем следует дополнить этот ADR или заменить его решением с указанием канонического модуля, ownership полей, aliases и этапов удаления legacy.
