# Инженерная документация Pharmaviyum

[English](README.md) · **Русский**

Это главный навигационный индекс инженерной документации Pharmaviyum ERP. Здесь собраны ссылки по продукту, аптечным процессам, архитектуре, Mortarium AI, разработке и эксплуатации. Переключение языка находится выше: английский и русский индексы организованы одинаково, но каждый показывает документы на своём языке. Если перевод отсутствует, это указано явно.

Правила владения документацией, доказательности, границ окружений и синхронизации переводов описаны в [Политике документации](./DOCUMENTATION_GOVERNANCE.md).

## Быстрый маршрут по задаче

Выберите маршрут по своей задаче. Разделы ниже остаются полным каталогом и ведут к каноническим документам.

| Если вам нужно… | Рекомендуемый порядок чтения |
|---|---|
| Подключиться к проекту | [Обзор репозитория](../README.ru.md) → [Настройка окружения](./guides/ENVIRONMENT_SETUP.ru.md) → [Разработка и тестирование](./guides/DEVELOPMENT_AND_TESTING.ru.md) → [Руководство по тестированию](./guides/TESTING.ru.md) |
| Понять аптечную предметную область | [Экосистема продуктов](./PRODUCT_ECOSYSTEM_OVERVIEW.ru.md) → [Аптечный процесс](./workflows/pharmacy-workflow.ru.md) → [Трассировка процессов](./workflows/PHARMACY_WORKFLOW_TRACEABILITY.ru.md) |
| Разобраться в архитектуре | [Системный контекст](./architecture/system-context.ru.md) → [Архитектурное видение](./architecture/pharmaviyum-architecture.ru.md) → [Индекс ADR](./adr/README.ru.md) → [Дорожная карта архитектурной готовности](./architecture/architecture-readiness-roadmap.ru.md) |
| Изменять backend или frontend | [Инженерный справочник](./ENGINEERING_HANDBOOK.ru.md) → [Технологический стек](./technology-stack.ru.md) → [Стандарты frontend-разработки](./development/FRONTEND_ENGINEERING_STANDARDS.md) → [Руководство по тестированию](./guides/TESTING.ru.md) |
| Работать с Mortarium AI | [Документация Mortarium AI](./ai/README.ru.md) → [Проектирование AI/LLM-системы](./ai/AI_LLM_SYSTEM_DESIGN.ru.md) → [Изоляция сессий пациента](./ai/patient-session-isolation.ru.md) → [Оценка RAG](./ai/ragas-pharmaceutical-evaluation.ru.md) |
| Развёртывать или эксплуатировать систему | [Границы Production/Demo](./deployment/PRODUCTION_DEMO_INFRASTRUCTURE_BASELINE.ru.md) → выберите [Demo](./deployment/FASTAPI_CLOUD.ru.md) или [Production](./devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.ru.md) → [Эксплуатация Production](./operations/PRODUCTION_OPERATIONS_RUNBOOK.ru.md) |

## Как читать статусы и доказательства

- **Код и конфигурация** показывают, что существует в проверяемой ревизии. Тесты и результаты CI для конкретного commit показывают, что именно проверено.
- **ADR** фиксируют архитектурные решения и их статус. Статус Accepted сам по себе не доказывает полную реализацию или готовность к Production.
- **Аудиты, дорожные карты и отчёты о готовности** привязаны к ревизии или дате. Считайте их выводы историческими, пока они не сверены с текущей веткой и runtime.
- **Demo и Production — разные границы доверия и развёртывания.** Инструкции FastAPI Cloud в этом репозитории относятся только к Demo; Production использует утверждённый путь Pharmacy Edge/Ansible.
- Если документ противоречит коду, утверждённой конфигурации окружения или проверенным доказательствам, следуйте [политике документации](./DOCUMENTATION_GOVERNANCE.md), зафиксируйте расхождение и исправьте документ. Не выбирайте трактовку наугад.

## Продукт и аптечные процессы

- [Индекс аптечных процессов](./workflows/README.ru.md) — точка входа в спецификации процессов и подтверждения реализации.
- [Обзор экосистемы продуктов](./PRODUCT_ECOSYSTEM_OVERVIEW.ru.md) — роли Pharmaviyum ERP, Mortarium AI, VERIDARIUM и ESSENTYS.
- [Спецификация аптечного процесса](./workflows/pharmacy-workflow.ru.md) — POS, отпуск, склад, закупки, аудит и границы offline-режима.
- [Трассировка реализации аптечных процессов](./workflows/PHARMACY_WORKFLOW_TRACEABILITY.ru.md) — связь бизнес-процессов с моделями, API, UI, тестами и статусом реализации.
- [Аудит POS и лекарственного каталога](./architecture/PHARMACY_POS_CATALOG_AUDIT.ru.md) — текущая архитектура POS, списание запасов и известные ограничения.
- [Бизнес-ценность и KPI](./workflows/PHARMACY_BUSINESS_VALUE_AND_KPIS.ru.md) — бизнес-результаты, определения KPI, методика измерения и границы доказательности.
- [P0.2: доменный контракт отпуска по рецепту](./architecture/P0_2_PRESCRIPTION_DISPENSING_DOMAIN_CONTRACT.ru.md) — предлагаемая связь пациента, рецепта и продажи, транзакционные правила и критерии приёмки.

## Архитектура и технические решения

- [Индекс архитектурной документации](./architecture/README.ru.md) — системная архитектура, доменные границы и записи решений.
- [Архитектурное видение](./architecture/pharmaviyum-architecture.ru.md) — обязанности компонентов, границы доверия, владение данными и направление Central/Edge.
- [Архитектура ESSENTYS](../sinensis-os/ARCHITECTURE.ru.md) — системная платформа аптечных рабочих мест на базе Debian.
- [Системный контекст](./architecture/system-context.ru.md) — участники системы, внешние зависимости и границы контекста.
- [Целевая структура репозитория](./architecture/REPOSITORY_TARGET_STRUCTURE.ru.md) — целевое дерево модульного монолита, границы владения и безопасные этапы миграции.
- [Аудит архитектуры Backend](./architecture/BACKEND_ARCHITECTURE_AUDIT.ru.md) — подтверждённые выводы, границы зависимостей, риски и поэтапный план улучшений.
- [Карта зависимостей Backend](./architecture/BACKEND_DEPENDENCY_MAP.ru.md) — инвентаризация импортов, конфигурации, persistence, транзакций и API-границ.
- [Карта владения файлами Backend](./architecture/BACKEND_FILE_OWNERSHIP_MAP.ru.md) — текущие области Backend, ответственность компонентов, предлагаемые владельцы и контрольные точки безопасного переноса файлов.
- [Контракт событий синхронизации Pharmacy](./architecture/PHARMACY_SYNC_EVENT_CONTRACT_V1.ru.md) — формат событий и правила синхронизации.
- [Индекс архитектурных решений ADR](./adr/README.ru.md) — принятые, предлагаемые и заменённые архитектурные решения.
- [ADR-0009: FastAPI как основной backend](./adr/ADR-0009-fastapi-primary-backend.ru.md) — обоснование выбора backend и постепенного расширения возможностей при сосуществовании и интеграции с действующими ERP-системами.
- [Информационная архитектура Developer Workspace](./architecture/DEVELOPER_WORKSPACE_INFORMATION_ARCHITECTURE.md) — целевая навигация разработчика и границы внутренних инструментов (только английский).

## Mortarium AI, LLM и RAG

- [Навигация по документации Mortarium AI](./ai/README.ru.md) — маршруты по архитектуре, запросам, RAG, MCP, изоляции пациента и оценке качества.
- [Проектирование системы Mortarium AI](./ai/AI_LLM_SYSTEM_DESIGN.ru.md) — жизненный цикл, Agent Harness, LangGraph, RAG, MCP, безопасность, оценка и наблюдаемость.
- [Архитектура Mortarium AI и глоссарий](./ai/MORTARIUM_AI_ARCHITECTURE.ru.md) — термины и связи компонентов AI-стека.
- [Архитектура AI](./ai_architecture.ru.md) — заметки о текущей реализации.
- [Архитектура LangGraph RAG](./ai/langgraph-rag-architecture.ru.md) — узлы графа, состояние, retrieval, ограниченное выполнение и persistence.
- [Аудит архитектуры RAG](./rag_architecture_audit.ru.md) — датированные выводы, пробелы и приоритеты исправлений.
- [Инструменты Mortarium для аптечных операций](./ai/mortarium-pharmacy-operations.ru.md) — доступные инструменты и ограничения безопасности.
- [Изоляция состояния сессии пациента](./ai/patient-session-isolation.ru.md) — требования к изоляции сессий, памяти и checkpoints.
- [Фармацевтическая оценка RAG](./ai/ragas-pharmaceutical-evaluation.ru.md) — offline-оценка и специализированные метрики.
- [Выявление галлюцинаций и red-team](./ai/hallucination-detection-and-red-team.ru.md) — groundedness, adversarial-тестирование и безопасный отказ.
- [Pipeline чанкинга](./ai/chunking-pipeline.ru.md) — текущая реализация разбиения документов и целевая архитектура.
- [Стандарт инженерии LLM](./llm_engineering_standards.ru.md) — управление контекстом, token budgets, маршрутизация моделей, cache, memory и MCP.
- [Демо QwenCloud](./ai/QWENCLOUD_DEMO.ru.md) — конфигурация demo-провайдера и ограничения квот.

## Разработка и инженерные стандарты

- [Инженерный справочник](./ENGINEERING_HANDBOOK.ru.md) — жизненный цикл изменений, инварианты, проверки, безопасность и релизная дисциплина.
- [Политика документации](./DOCUMENTATION_GOVERNANCE.md) — канонические документы, доказательность и правила переводов (только английский).
- [Стек технологий и глоссарий](./technology-stack.ru.md) — роли технологий, версии и политика зависимостей.
- [Рекомендации для AI coding agents](./internal/PHARMAVIYUM_AI_GUIDELINES.md) — правила coding agents и инварианты безопасности (только английский).
- [Разработка и тестирование](./guides/DEVELOPMENT_AND_TESTING.ru.md) — рабочий процесс разработчика и проверки качества.
- [Руководство по тестированию](./guides/TESTING.ru.md) — структура тестов, маркеры и CI gates.
- [Дополнение к аудиту frontend UI/UX](./development/FRONTEND_UI_UX_AUDIT_FOLLOWUP.ru.md) — актуальные выводы по application shell, Dashboard, POS, accessibility и responsive UI.
- [Library Skills и инструменты FastAPI для AI-агентов](./development/library-skills.ru.md) — повторно используемые skills и инструменты разработки.
- [Руководство GitHub Codespaces](./guides/CODESPACES_GUIDE.ru.md) — настройка среды Codespaces.

## Развёртывание и эксплуатация

- [Архитектура Production и Demo](./deployment/PRODUCTION_DEMO_INFRASTRUCTURE_BASELINE.ru.md) — границы хостинга, сервисы данных и изоляция окружений.
- [Развёртывание Demo в FastAPI Cloud](./deployment/FASTAPI_CLOUD.ru.md) — размещение Demo и ограничения runtime.
- [Регламент эксплуатации Production](./operations/PRODUCTION_OPERATIONS_RUNBOOK.ru.md) — health checks, эксплуатационные проверки и восстановление.
- [Production Engineering](./operations/PRODUCTION_ENGINEERING.ru.md) — инженерные практики Production.
- [Регламент реагирования на инциденты](./operations/INCIDENT_RUNBOOK.ru.md) — triage и обработка инцидентов.
- [Регламент релиза](./operations/RELEASE_RUNBOOK.ru.md) — контролируемый выпуск и rollback.
- [Матрица offline-возможностей Pharmacy Edge](./devops/PHARMACY_OFFLINE_CAPABILITY_MATRIX.ru.md) — поддерживаемые, ограниченные, online-only и заблокированные процессы.
- [Dispatcher Outbox Pharmacy Edge](./devops/PHARMACY_EDGE_OUTBOX_DISPATCHER.ru.md) — доставка событий и поведение повторных попыток.
- [План внедрения Pharmacy Edge с Ansible](./devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.ru.md) и [руководство Ansible](./devops/ANSIBLE_PHARMACY_EDGE_GUIDE.ru.md) — подготовка и контролируемое внедрение.
- [Контракт аппаратных профилей Ansible](./devops/ANSIBLE_HARDWARE_PROFILE_CONTRACT.ru.md) и [подбор Production hardware](./devops/PRODUCTION_HARDWARE_SIZING.ru.md) — профили оборудования и допущения sizing.
- [Трассировка инженерных требований](./devops/ENGINEERING_REQUIREMENTS_TRACEABILITY.ru.md) — связь требований с ADR, реализацией, тестами и runtime evidence.
- [Инженерная дорожная карта](./devops/ENGINEERING_ROADMAP.ru.md) — направления работ, этапы и критерии завершения.
- [Индекс DevOps](./devops/README.ru.md) — надёжность, capacity, наблюдаемость и recovery.
- [OpenTelemetry](./observability/opentelemetry.ru.md) — tracing и границы конфиденциальности.
- [Протокол WebSocket](./websocket-protocol.ru.md) — контракт протокола и ограничения текущего scaffold.

## Quality Engineering: VERIDARIUM

VERIDARIUM — отдельный продукт Quality Engineering и Agentic Testing в экосистеме Pharmaviyum.

- [Описание продукта и инженерной модели VERIDARIUM](./quality/VERIDARIUM.ru.md).
- [Архитектура Run API и Evidence](./quality/VERIDARIUM_RUN_API_ARCHITECTURE.ru.md).
- [Матрица приёмки выполнения](./quality/VERIDARIUM_EXECUTION_ACCEPTANCE_MATRIX.ru.md).
- [Философия бренда](./ai/VERIDARIUM_BRAND_PHILOSOPHY.md) (только английский).

## Системная платформа: ESSENTYS

ESSENTYS — системная платформа на базе Debian для стандартизированных аптечных рабочих мест.

- [Архитектура и жизненный цикл системы](../sinensis-os/ARCHITECTURE.ru.md).
- [Среда разработки VM и Web Desktop](../sinensis-os/web-desktop/README.md).

## Безопасность, справочники и обучение

- [Уведомление безопасности ORJSON](./security/ORJSON_SECURITY_ADVISORY.ru.md) и [запись о миграции](./security/ORJSON_MIGRATION.md) — история mitigation, оставшиеся assurance-задачи и жизненный цикл временного fork.
- [Источники международного каталога лекарств и медицинских изделий](./catalog/INTERNATIONAL_CATALOG_SOURCES.ru.md).
- [ADR-0008: международный справочник лекарств и медицинских изделий](./adr/ADR-0008-international-medicine-and-device-reference-catalog.ru.md).
- [Программа Senior Python/AI](./interview/SENIOR_PYTHON_AI_CURRICULUM.ru.md) и [индекс материалов для интервью](./interview/README.md) (английский).

## Карта документации

| Каталог | Назначение |
|---|---|
| `architecture/` | Системный контекст, границы компонентов и архитектура репозитория |
| `adr/` | Долгосрочные архитектурные решения и их жизненный цикл |
| `ai/` | Mortarium, LangGraph, RAG, оценка и проектирование AI-систем |
| `workflows/` | Аптечные процессы и доменные правила |
| `guides/` | Настройка окружения, разработка и тестирование |
| `development/` | Frontend engineering и инструменты AI-агентов |
| `operations/` | Эксплуатация Production, инциденты и релизы |
| `deployment/` | Инструкции по развёртыванию в разных окружениях |
| `devops/` | Roadmap, benchmarks и Pharmacy Edge |
| `observability/` | Телеметрия и защита конфиденциальности |
| `quality/` | Документация продукта VERIDARIUM |
| `security/` | Уведомления безопасности и жизненный цикл зависимостей |

## Принципы документации

- Описывайте подтверждённое поведение репозитория; различайте статусы **реализовано**, **предлагается**, **запланировано** и **не проверено**.
- Для каждой темы поддерживайте один канонический документ; вместо копирования инструкций ссылайтесь на него.
- Архитектурные решения храните в `adr/`, эксплуатационные процедуры — в `operations/`, инструкции разработчика — в `guides/`, планы — в `devops/`.
- При изменении команд, путей, API или архитектурных инвариантов обновляйте документ-владелец в том же изменении.
- Не добавляйте credentials, реальные данные пациентов/клиентов, секреты провайдеров и неотредактированные логи.
- Используйте синтетические примеры. Клинические пороги оценки должны проверяться квалифицированными специалистами.
- Каждый Production runbook должен указывать окружение, предусловия, ответственного, способ проверки и границы rollback/recovery.
