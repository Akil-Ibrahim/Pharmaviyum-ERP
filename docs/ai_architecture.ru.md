# Pharmaviyum ERP — архитектура AI

## Назначение

Документ описывает архитектуру AI, фактически реализованную в `src/pharmaviyum/ai` и доступную через приложение FastAPI.

Слой AI является частью основного backend и развёртывается вместе со стеком приложения.

## Архитектура во время выполнения

```text
Клиент / Frontend
       |
       v
FastAPI API (`src/pharmaviyum`)
       |
       +--> Аутентификация + контекст tenant
       |
       +--> AI API (`/api/v1/ai/...`)
               |
               +--> Agent Harness
               |      +--> маршрутизация моделей / LLM
               |      +--> память диалога
               |      +--> защитные механизмы (guardrails)
               |      +--> кеш
               |
               +--> RAG-граф
               |      +--> преобразование запроса
               |      +--> tenant-safe поиск
               |      +--> оценка документов
               |      +--> контекстное сжатие
               |      +--> генерация с цитированием источников
               |
               +--> уровень инструментов MCP
               |
               +--> наблюдаемость / метрики
               |
               +--> PostgreSQL + pgvector
               +--> Redis
               +--> Ollama / настроенный LLM-провайдер
```

## RAG

Текущая реализация RAG находится в `src/pharmaviyum/ai/mortarium_rag/`.

### Гарантии поиска

- Поиск ограничивается контекстом аутентифицированной аптеки/tenant.
- Страна и язык передаются в контексте запроса.
- Перед генерацией найденные документы рассматриваются как недоверенный ввод.
- Стабильные идентификаторы источников имеют формат `src-{chunk_uuid}`.
- `RAGResponse` при необходимости формирует цитаты на основе возвращённых источников.
- Метрики поиска не содержат идентификаторов tenant, пользователя или сессии с высокой кардинальностью.

### Границы доверия в prompt агента и памяти

Политика агента передаётся в отдельном `SystemMessage`. Метаданные аутентифицированного запроса, историческая память Redis, доказательства RAG и результаты инструментов остаются недоверенным содержимым в human/tool-сообщениях; их нельзя интерполировать в сообщение системной политики. Перед последним запросом пользователя агент добавляет отдельное сообщение `untrusted_reference_context`.

Маршрутизация намерений и суммаризация памяти также используют отдельные системные сообщения и сообщения с данными. Управляемые пользователем разделители экранируются до сборки структурированного контекста.

### Pipeline

```text
Запрос
  -> transform_query
  -> retrieve
  -> grade_documents
  -> compress
  -> generate
  -> guardrails
```

Граф требует явно настроенного PostgreSQL-backed checkpointer. **Оба LangGraph checkpoint namespace теперь изолированы по пациенту и псевдонимизированы:** `PharmacistAgent._thread_id()` формирует `agent:v2:<HMAC-SHA256 digest>`, а `LangGraphRAG._thread_id()` — `rag:v2:<HMAC-SHA256 digest>`. Оба digest учитывают pharmacy, authenticated user, patient (включая явную область без пациента) и session. На API-границе synchronous и streaming endpoints после tenant authorization и проверки принадлежности пациента аптеке формируют `mortarium-session:v3:<HMAC-SHA256 digest>`. Реализация влита в `main` через [PR #287](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/pull/287). См. [аудит Mortarium RAG](./rag_architecture_audit.ru.md), [ADR-0003](./adr/ADR-0003-patient-scoped-ai-state.ru.md) и [контракт patient-session isolation](./ai/patient-session-isolation.md).

Пространства имён памяти диалога Agent Harness в Redis используют HMAC-SHA-256 ключи, производные от API-scoped session ID, поэтому наследуют patient boundary. Это псевдонимизирует имена Redis-ключей, но не шифрует payload диалога. Защита транспорта Redis, контроль доступа, шифрование при хранении и retention остаются обязательными инфраструктурными мерами.

Изменение namespace намеренно не возобновляет автоматически старые записи под прежними форматами ключей. Существующие Redis memory и PostgreSQL checkpoint records не переписываются при старте приложения. Memory имеет ограниченный TTL семь дней, но TTL не является полной политикой хранения/удаления PHI. Checkpoint payload может содержать вопросы и найденный клинический контекст; retention, удаление, backup expiry и restore behavior требуют отдельного управления.

**Release gate:** код изоляции объединён в `main`, однако staged end-to-end тест Patient A → Patient B → no patient с повторным использованием одной сессии в streaming и non-streaming режимах, с реальными Redis и PostgreSQL checkpoint persistence, и production activation здесь не подтверждены. Не выполняйте автоматическое удаление legacy checkpoints и не ротируйте `SECRET_KEY` без утверждённого migration/retention/rollback plan.

### Загрузка документов (ingestion)

Загрузка документов, используемая API, реализована в `src/pharmaviyum/ai/mortarium_rag/ingestion` и запускается через Celery worker проекта. API авторизует tenant аптеки до отправки задачи; worker проставляет канонические метаданные tenant/источника до разбиения на чанки и сохранения векторных данных.

Отдельный класс `IngestionOrchestrator` создаётся при инициализации AI-зависимостей, однако в ходе этого аудита не найден вызывающий его API-код. Его прямой метод ingestion явно не проставляет те же метаданные tenant перед fail-closed upsert в vector store. До согласования или удаления неиспользуемого orchestrator каноническим следует считать путь через Celery task.

Не документируйте отдельное Kubernetes-развёртывание ingestion: в репозитории больше нет дерева Kubernetes-манифестов.

## Оценка RAG и аптечного AI

Метрики ранжирования retrieval и offline-синтетический benchmark описаны в [результатах Stage 1 AI RAG](./devops/STAGE_1_AI_RAG_OFFLINE_RESULTS.md). Переиспользуемый evaluator поиска сейчас рассчитывает Recall@K, Precision@K, MRR и nDCG по размеченным ID релевантных чанков. Расширенный контракт оценки находится в [требованиях к инженерному benchmark](./devops/ENGINEERING_BENCHMARK_REQUIREMENTS.md).

Ragas 0.4.3 объявлен в группе зависимостей `eval` в `pyproject.toml`, зафиксирован в `uv.lock` и лениво загружается через `src/pharmaviyum/ai/evaluation/ragas_adapter.py`; это не runtime-зависимость production. CI-задача оценки RAG устанавливает эту группу командой `uv sync --frozen --group eval`, проверяет импорт API collections Ragas и запускает тесты адаптера/unit и golden dataset. Тесты адаптера подменяют классы метрик Ragas, поэтому они проверяют API/контракт, а не измерение с реальной judge-моделью.

Специализированные аптечные проверки — название/дозировка/форма препарата, отрицания, изоляция контекста пациента, подтверждение цитатами и клинические галлюцинации — реализованы как проектные evaluators в `src/pharmaviyum/ai/evaluation/clinical_metrics.py`. Для них нужны размеченные синтетические или деидентифицированные данные, а для проверки поддержки утверждений — независимый judge. Эти пользовательские метрики не являются встроенными метриками Ragas.

Результаты оценки должны указывать версии набора данных, модели, prompt, embedding и индекса, размер выборки и среду выполнения. Нарушения безопасности и изоляции tenant являются самостоятельными блокирующими условиями релиза и не должны усредняться в общий показатель качества. Evaluator поддерживает отдельные оценки retrieval для русского и английского языков, однако текущие значения по умолчанию приложения, RAG и ingestion не включают русский язык; следовательно, поддержка RU и её качество пока не подтверждены. См. текущий [аудит Mortarium](./rag_architecture_audit.md).

## Ограничения runtime

- `PgVectorStore` выполняет векторный поиск и полнотекстовый поиск PostgreSQL с reciprocal-rank fusion. Опциональный `TextEmbeddingsInferenceReranker` внедряется через `AIComponents`, если `RAG_RERANKER_ENABLED=true` и настроен доверенный TEI endpoint. `RAG_RERANK_TOP_N` применяется; при ошибке выполняется fallback к RRF, а patient-scoped поиск обходит удалённый reranking.
- `RAG_RRF_K` и `RAG_ENABLE_CONTEXTUAL_COMPRESSION` передаются из `RAGSettings` через `AIComponents` в активный LangGraph RAG pipeline. Сжатие можно отключить без потери исходного текста и citation ID. `RAG_DEFAULT_LANGUAGES`, `RAG_MAX_CHUNK_TOKENS` и `RAG_CHUNK_OVERLAP` всё ещё требуют проверки связки конфигурации ingestion с runtime. Текущая Celery-задача использует значения задачи с жёстко заданными defaults для размера чанка и overlap.
- Model router использует эвристики длины запроса, ключевых слов и контекста. Это не валидированный классификатор клинического риска. Текущие поля confidence и safety score API — фиксированные эвристики представления, зависящие от предупреждений, а не калиброванные клинические вероятности.

## Agent Harness и память

Agent Harness обеспечивает прикладную оркестрацию вызовов LLM.

Текущие обязанности:

- маршрутизация моделей;
- память диалога;
- защитные механизмы;
- кеширование;
- доступ к инструментам;
- наблюдаемость.

Память диалога поддерживает сжатие сводок/фактов и хранение недавних сообщений. Harness передаёт настроенную основную LLM агента в суммаризацию памяти, вместо создания скрытого второго LLM-клиента.

Память ограничена аутентифицированной API-сессией и поддерживает операции TTL/trim/clear.

## Инструменты MCP

Реализация MCP находится в `src/pharmaviyum/ai/mcp`.

Она предоставляет сервер JSON-RPC 2.0 и реестр инструментов/ресурсов. Авторизация MCP интегрирована с ролями приложения и членством в аптеке.

MCP — внутренний компонент приложения, а не отдельный сервис верхнего уровня развёртывания.

## Поверхность API

AI endpoints реализованы в `src/pharmaviyum/api/v1/ai.py`.

Сейчас API предоставляет запросы и streaming, операции, связанные с ingestion, а также интеграцию AI health/metrics. Точные схемы запросов и ответов следует брать из FastAPI OpenAPI, а не копировать в этот документ.

Локальная документация API:

- Swagger UI: `http://localhost:8000/docs`
- OpenAPI JSON: `http://localhost:8000/openapi.json`
- Метрики: `http://localhost:8000/metrics`

## Наблюдаемость

Слой AI/RAG использует метрики приложения и необязательные интеграции трассировки.

Важные метрики RAG включают общее количество retrieval-операций и задержку поиска. Метки метрик намеренно имеют низкую кардинальность; не добавляйте `session_id`, ID пользователей, аптек и подобные идентификаторы в метки Prometheus. Spans узлов RAG записывают ограниченные количества и результаты, но не prompts и не клинические payload. Наличие instrumentation не доказывает, что OTLP exporter, collector, оповещения и политика хранения активны в каждом deployment.

В репозитории также есть конфигурация Prometheus/Grafana в `docker/`. Границы instrumentation OpenTelemetry, распространение trace context, правила защиты данных и критерии приёмки наблюдаемости описаны в [документации OpenTelemetry](./observability/opentelemetry.md).

## Данные и инфраструктура

Стек разработки Docker Compose по умолчанию сейчас предоставляет:

- PostgreSQL 18 с pgvector 0.8.7;
- Redis 8.8.4;
- Ollama;
- FastAPI API;
- Celery worker для ingestion;
- локальные сервисы наблюдаемости, если они настроены.

Это временные среды development/CI. Публичная Demo размещается в FastAPI Cloud и использует собственную изолированную PostgreSQL и необходимые supporting services. Production развёртывается на аптечном сервере через Ansible; сервер аптеки запускает утверждённый стек приложения и локальные сервисы данных в профиле Pharmacy Edge. Не описывайте hosted Neon или отдельно управляемый cloud Redis endpoint как Production data plane. Устаревшая и неполная Compose-конфигурация с PostgreSQL 16/Redis 7 удалена. Production Pharmacy Edge по-прежнему управляется через Ansible; локальный Compose предназначен только для disposable development/CI. См. [границу развёртывания Production/Demo](deployment/PRODUCTION_DEMO_INFRASTRUCTURE_BASELINE.ru.md) и [Ansible rollout Pharmacy Edge](devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.ru.md).

FastAPI Cloud размещает и развёртывает только публичную Demo. Push в `main` автоматически запускает GitHub Actions Demo deployment после настроенных gates; `workflow_dispatch` из `main` является явно запрошенной ручной альтернативой. Строго ограниченный pre-merge путь доступен только для non-Draft pull request `feat/agentic-testing-demo` из этого же repository и после проверок точного head SHA; изолированные БД, кеш и другие необходимые сервисы должны быть подготовлены отдельно. Production использует тот же технологический стек приложения и развёртывается на аптечном сервере через Ansible. Публичные playbooks определяют автоматизацию; live inventory, per-site credentials и approvals остаются под контролем оператора.

В репозитории нет отдельного Kubernetes deployment для AI; Mortarium остаётся прикладным AI-слоем.

## Профили развёртывания LLM

Mortarium использует разные LLM-профили в зависимости от целевой среды.

| Профиль развёртывания | LLM-провайдер | Профиль модели | Статус / граница |
|---|---|---|---|
| Демо FastAPI Cloud | QwenCloud API | `qwen3.8-flash` | Только demo-профиль; действуют ограничения бесплатной квоты и настройки Free quota в консоли провайдера. |
| Ansible / локальная production-среда | Локальный runtime Ollama | `Qwen3.5 9B Q4_K_M` | Целевой профиль; проверка оборудования и production rollout ещё не завершены. |

Это намеренно раздельные профили. Demo-ключ QwenCloud, предположения о квотах и cloud API-конфигурацию нельзя копировать в production Ansible inventories. Целевая локальная production-среда выполняет inference через Ollama; её возможности ограничены CPU/GPU, RAM, диском и concurrency выбранного узла. В долгосрочной целевой архитектуре Central/Edge общий AI runtime может размещаться на Central. Это не описание текущей топологии Production и не означает, что сервис Central уже развёрнут. Текущая цель Production deployment приложения — аптечный сервер. Локальный inference на Edge необязателен и должен быть отдельно утверждён и проверен на конкретном аппаратном профиле. POS и другие детерминированные аптечные транзакции никогда не должны зависеть от доступности Mortarium.

См. [эксплуатацию демо QwenCloud](./ai/QWENCLOUD_DEMO.md) и [развёртывание Pharmacy Edge через Ansible](./devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.md). Описание профиля не является доказательством завершённого live deployment.

## Конфигурация

Для локальной конфигурации используйте `.env.example`, а `.env.prod.example` — как справочник production-конфигурации.

Текущий источник истины для Python-зависимостей: `pyproject.toml` содержит прямые объявления зависимостей, а `uv.lock` — разрешённые версии. CI устанавливает зафиксированное окружение командой `uv sync --frozen`. Не создавайте второй авторитетный список зависимостей или отдельный файл `requirements-ai.txt`.

## Локальный запуск

```bash
cp .env.example .env

docker compose up --build
```

Или запустите API напрямую после установки зависимостей:

```bash
uv sync --frozen
uv run alembic upgrade head
uv run uvicorn src.pharmaviyum.main:app --reload --port 8000
```

## Принципы проектирования

1. Изоляция tenant обеспечивается до поиска и генерации.
2. Вывод LLM не считается источником истины; авторитетными остаются найденные источники и guardrails.
3. Для цитирования источников используются стабильные идентификаторы чанков.
4. В этом репозитории описаны два отдельных пути поставки: канонический workflow релиза публичной Demo в FastAPI Cloud и Ansible playbooks для Production на аптечном сервере. Реальные Production inventory, host access, credentials и approvals выполнения остаются закрытыми и под контролем оператора.
5. Документация описывает реализованное поведение, а не запланированную инфраструктуру.
