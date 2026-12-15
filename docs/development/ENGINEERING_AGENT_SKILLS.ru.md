# Инженерные Skills для AI-агентов — Pharmaviyum

[English](ENGINEERING_AGENT_SKILLS.md) · [Русский](ENGINEERING_AGENT_SKILLS.ru.md)

## Назначение

Документ описывает собственную библиотеку agent skills проекта для backend, архитектуры, качества, безопасности и Mortarium AI. Она дополняет, но не заменяет инструкции репозитория, Инженерный справочник, ADR, доменные контракты, тесты и CI.

Цель — небольшой, составной набор специализированных скиллов, которые последовательно применяют инженерные ограничения Pharmaviyum. Это не большая коллекция универсальных промптов и не механизм предоставления агентам дополнительных операционных разрешений.

## Авторитетные точки входа

- [Корневые инструкции для агентов](../../AGENTS.md) — общие правила безопасности, разработки и контроля качества.
- [Индекс Skills](../../.agents/skills/README.md) — навигация по собственным и управляемым скиллам.
- [Инженерный справочник](../ENGINEERING_HANDBOOK.ru.md) — жизненный цикл изменений, архитектурные и data-инварианты, проверка и выпуск.
- [Карта зависимостей Backend](../architecture/BACKEND_DEPENDENCY_MAP.ru.md) — целевая статическая инвентаризация импортов backend, владения database/session, контрактов UoW, API-границ и migration paths.
- [Backend Engineering skill](../../.agents/skills/pharmaviyum-backend-engineering/SKILL.md).
- [Database Engineering skill](../../.agents/skills/pharmaviyum-database-engineering/SKILL.md) — жизненный цикл сессий, владение транзакциями, эволюция схемы и операции с БД.
- [Mortarium AI Engineering skill](../../.agents/skills/pharmaviyum-ai-engineering/SKILL.md).
- [Руководство по Frontend Agent Skills](./FRONTEND_AGENT_SKILLS.md) — frontend-интеграции и ограничения.
- [Внутренние AI engineering guidelines](../internal/PHARMAVIYUM_AI_GUIDELINES.md) — требования безопасности и архитектуры для AI coding agents.

## Собственные скиллы проекта

| Скилл | Область | Когда применять |
|---|---|---|
| [Backend Engineering](../../.agents/skills/pharmaviyum-backend-engineering/SKILL.md) | Python, FastAPI, Pydantic, SQLAlchemy, PostgreSQL, Alembic, Redis, Celery и аптечная доменная логика | Изменение backend, API, persistence или production readiness |
| [Database Engineering](../../.agents/skills/pharmaviyum-database-engineering/SKILL.md) | Async-сессии, владение транзакциями, PostgreSQL schema design, Alembic migrations, connection pools и фоновые задачи с БД | Изменение транзакций, persistence, миграций, запросов, пула или надёжности БД |
| [AI Engineering — Mortarium](../../.agents/skills/pharmaviyum-ai-engineering/SKILL.md) | LangGraph, LLM, RAG, memory/checkpoints, MCP tools, evaluation, privacy и observability | Изменение AI/RAG/agent-поведения или архитектуры |
| [Codebase Design](../../.agents/skills/pharmaviyum-codebase-design/SKILL.md) | Глубина модулей, интерфейсы, seams, adapters, владение и направление зависимостей | Существенный рефакторинг или архитектурное решение |
| [Test-Driven Development](../../.agents/skills/pharmaviyum-tdd/SKILL.md) | Red-green-refactor, содержательные тесты, публичные seams и регрессионное покрытие доменных/защитных правил | Реализация функции или исправление ошибки |
| [Code Review](../../.agents/skills/pharmaviyum-code-review/SKILL.md) | Две независимые оси review: стандарты репозитория и соответствие спецификации | Review ветки/PR или оценка перед merge |
| [Diagnosing Bugs](../../.agents/skills/pharmaviyum-diagnosing-bugs/SKILL.md) | Воспроизводимый цикл, минимизация сценария, проверяемые гипотезы и регрессионный тест | Сложная, нестабильная ошибка или проблема производительности |

Frontend Engineering и Library Skills документируются отдельно и доступны через [индекс скиллов](../../.agents/skills/README.md).

## Рекомендуемый рабочий процесс

1. **Понять изменение.** Прочитать корневые инструкции, определить доменного владельца, риск, API/data-контракты и связанные ADR.
2. **Спроектировать seam.** Использовать Codebase Design, если затрагиваются владение, интерфейс, глубина модуля, направление зависимостей или тестируемость.
3. **Реализовывать вертикальными срезами.** Применять TDD по одному поведению за раз; не создавать заранее большой объём спекулятивного кода и тестов.
4. **Диагностировать по доказательствам.** При сложной ошибке сначала создать воспроизводимый сценарий, способный показать конкретный сбой, а уже затем формировать гипотезы.
5. **Проводить независимое review.** Отдельно проверить Standards и Specification на зафиксированном diff и точном head SHA.
6. **Проверить и задокументировать.** Выполнить релевантные проверки репозитория, сообщить точные результаты, обновить каноническую английскую документацию и поддерживаемый русский перевод.

Не каждой задаче нужны все скиллы. Небольшое исправление документации не требует полного архитектурного/TDD/debugging-процесса. Изменения tenant isolation, patient context, inventory, dispensing, финансовых операций, миграций или AI tool authorization требуют соответствующих специализированных правил и усиленных negative/failure-path проверок.

## Связь со скиллами Matt Pocock

В проекте используются отдельные инженерные практики из [mattpocock/skills](https://github.com/mattpocock/skills): проектирование глубоких модулей, явные seams для тестирования, TDD вертикальными срезами, дисциплинированная диагностика и отдельная проверка стандартов и соответствия спецификации.

Мы **не устанавливаем весь upstream-набор автоматически** и не запускаем `setup-matt-pocock-skills` по умолчанию. Этот setup может добавить issue-tracker labels, структуру документов и процессы, которые не являются установленными контрактами Pharmaviyum. Собственные скиллы проекта — самостоятельные адаптации, согласованные с modular monolith, Python 3.15.0, `uv`, pytest, архитектурой Mortarium, аптечными инвариантами и разделением Demo/Production.

Upstream-материалы являются источником рекомендаций, а не авторитетом. Перед копированием или установкой нужно проверить актуальное содержимое, лицензию, зависимости, команды и предположения. Нельзя выполнять shell-команды из стороннего скилла только потому, что они предписаны в скилле.

## Другие рассмотренные upstream-источники

- [suleyman/fullstack-agent-skills — Python FastAPI](https://github.com/suleyman/fullstack-agent-skills/tree/main/skills/python-fastapi) — специализированный reference с лицензией MIT. Полезные идеи: отдельные схемы для операций, authorization-aware queries, дисциплина async I/O, отдельное выполнение миграций и идемпотентные фоновые задачи.
- Скилл **не устанавливается целиком**. Его пример предполагает структуру `app/`, собственные соглашения сериализации API и стек аутентификации/хеширования паролей. Его правило транзакций предписывает commit на уровне service, но его нельзя переносить в Pharmaviyum без трассировки текущего владения сессиями и транзакциями. Read-only проверка исходников подтвердила один canonical async engine/session factory, compatibility exports, несколько dependency wrappers и разные контракты UoW. Последующий целевой code search обнаружил определения UoW, но не production constructors/call sites; для `uow_scope()` был найден только helper definition. Это не исчерпывающее доказательство отсутствия dynamic consumers. Также обнаружены прямые commit в auth CRUD helpers и API workflows. Более точные доказательства, инвентаризация существующих тестов и открытые вопросы зафиксированы в [Карте зависимостей Backend](../architecture/BACKEND_DEPENDENCY_MAP.ru.md) и Database Engineering skill.
- [VoltAgent/awesome-agent-skills](https://github.com/VoltAgent/awesome-agent-skills), [anthropics/skills](https://github.com/anthropics/skills) и [github/awesome-copilot](https://github.com/github/awesome-copilot) рассматриваются как каталоги и источники примеров, а не как зависимости для массовой установки.
- LangGraph, OpenAI Agents SDK, LlamaIndex, DSPy и Arize Phoenix — фреймворки или платформы, а не взаимозаменяемые пакеты SKILL.md. В Mortarium уже существует архитектура на LangGraph; добавление другой платформы orchestration, retrieval, evaluation или observability требует конкретного обоснования, проверки совместимости и принятого ADR.

Эти оценки выборочные и не являются исчерпывающим исследованием репозиториев.

## Приоритет источников и безопасность

Соблюдайте следующий порядок:

1. Корневой и применимый локальный `AGENTS.md`.
2. Принятые ADR, security-инварианты, доменные/API-контракты и канонические инженерные стандарты.
3. Собственные Pharmaviyum Skills.
4. Совместимые сторонние специализированные рекомендации.
5. Общие соглашения модели.

Наличие скилла не разрешает deploy, доступ к Production, деструктивные операции с БД, установку зависимостей, платные вызовы провайдеров или изменение инфраструктуры. Для таких действий требуется явное разрешение на конкретную операцию согласно корневым инструкциям.

## Статус проверки

Документ описывает целевую библиотеку скиллов и рабочий процесс. Наличие файла скилла не доказывает, что агент правильно его применил, что все рекомендации проверены на каждом пути кода или что приложение готово к Production. Фактические команды, тесты, CI и runtime-доказательства необходимо указывать отдельно.
