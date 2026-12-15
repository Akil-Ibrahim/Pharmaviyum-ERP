# ADR-0009: Долговременная и идемпотентная загрузка документов Mortarium

- **Статус:** Предложено (Proposed)
- **Дата:** 2026-12-15
- **Ответственные:** Backend Pharmaviyum и Mortarium AI
- **Область:** задания загрузки документов Mortarium, жизненный цикл исходных объектов, диспетчеризация Celery и сохранение в pgvector

## Контекст

Текущий API сначала авторизует аптеку, затем для файлов загружает содержимое в Object Storage, создаёт состояние задания в Redis и отдельно отправляет Celery-задачу. Загрузка по URL также создаёт Redis-состояние до отправки задачи. Активный worker загружает, предварительно обрабатывает, разбивает и векторизует документ, сохраняет chunks, удаляет исходный объект (для object-backed загрузки) и только после этого записывает статус `completed` в Redis.

Проверка исходников подтвердила следующие свойства:

- Redis — единственное хранилище статусов заданий, используемое текущим API; TTL tracker по умолчанию равен 24 часам.
- PostgreSQL хранит RAG chunks в управляемой Alembic таблице `document_chunks`; текущее ограничение уникальности — `(document_id, chunk_index)`.
- Схемы `Document` и `Chunk` по умолчанию генерируют UUID. Повторная обработка того же логического источника может получить новый document ID и обойти ограничение уникальности chunks.
- `PgVectorStore.upsert()` самостоятельно открывает сессию и выполняет `commit()`. Сейчас он не может участвовать в одной транзакции с обновлением долговременной записи задания.
- Celery dispatch выполняется отдельно от создания Redis job. Сбой процесса между этими действиями может оставить задание или исходный объект без обработки.
- Ошибка записи финального статуса в Redis после сохранения векторов может вызвать повтор Celery, хотя долговременная запись уже успешна. Удаление исходника до фиксации долговременного результата лишает worker возможности восстановления.
- Endpoint статуса ищет Redis key по job ID; целевая архитектура должна сохранять принадлежность задания аптеке и проверять её при чтении.

Это выводы по исходному коду, а не утверждение о произошедшем инциденте в Production.

## Решение

Принять PostgreSQL как авторитетное хранилище намерения загрузки, жизненного цикла и итогового результата. Redis использовать как восстанавливаемую краткоживущую проекцию прогресса. Для надёжной диспетчеризации применять transactional outbox, а для безопасного повтора — стабильные идентификаторы в рамках аптеки.

Этот ADR фиксирует целевой контракт и сам по себе не разрешает немедленно менять runtime или схему БД.

### 1. Долговременная запись задания

Добавить управляемую Alembic таблицу `ingestion_jobs`, принадлежащую application boundary Mortarium ingestion. Минимальный состав:

- `id`: UUID primary key, генерируемый сервером;
- `pharmacy_id`: обязательная область аптеки; наличие ID в payload не считается доказательством авторизации;
- `idempotency_key`: идентификатор запроса, уникальный внутри аптеки;
- `source_kind`: загруженный объект или удалённый URL;
- `source_locator`: приватный object key или безопасно редактированный URL; credentials и секреты query string не сохраняются;
- `source_sha256`: fingerprint содержимого, когда доступны байты; он не заменяет request idempotency key;
- `document_id`: стабильный UUID логической версии документа, выделяемый один раз;
- `status`, `stage`, `attempt_count`, `last_error_code`;
- `created_at`, `updated_at`, `started_at`, `completed_at`;
- ограниченные operational metadata без PHI и исходного клинического содержимого.

Ограничения и индексы:

- unique `(pharmacy_id, idempotency_key)`;
- индексы `(pharmacy_id, created_at)` и `(status, updated_at)` для scoped listing и recovery;
- FK или эквивалентные ограничения владения — только если существующая схема аптек поддерживает стабильную связь без зависимости от optional/legacy моделей.

Hash содержимого не заменяет идемпотентность запроса: два намеренных импорта одинаковых байтов могут быть разными версиями документа. Политика content deduplication должна быть отдельной.

### 2. Долговременная state machine

Использовать документированный и валидируемый граф переходов. Кандидатные состояния:

`accepted → queued → processing → persisted → completed`

с ветвями `retryable_failed` и `terminal_failed`; `cancelled` добавлять только при наличии реализованной семантики отмены.

- Переходы выполняются условными SQL updates или блокировкой строки, чтобы устаревший worker не перезаписывал состояние новой попытки.
- Захват задания worker увеличивает счётчик попыток и фиксирует lease/heartbeat либо эквивалентный маркер восстановления зависшего worker.
- Повтор допускается только из состояния, инварианты которого гарантируют безопасность.
- Задание не считается `completed` только потому, что embeddings созданы или обновление Redis прошло успешно.
- Ошибки сохраняются как ограниченные и очищенные коды/сообщения; credentials, patient content, prompts и raw provider payloads запрещены.

Точные lease duration, retry classification и terminal-state policy нужно выбрать после измерения timeout worker и provider.

### 3. Transactional outbox для dispatch

Создавать запись `ingestion_outbox` в той же PostgreSQL-транзакции, что и принятое задание. Dispatcher публикует pending outbox events в Celery и отмечает доставку по стабильному event ID.

- Outbox гарантирует долговременное намерение dispatch, но не exactly-once доставку в broker.
- Доставка Celery остаётся at-least-once; идемпотентность worker обязательна.
- Если dispatcher упал после публикации, но до отметки delivered, событие может быть опубликовано повторно. Стабильный job ID и протокол захвата worker должны сделать повтор безопасным.
- Для файлов сначала записать объект, затем транзакционно создать job и outbox event. При сбое DB-транзакции выполнить ограниченную попытку очистки orphan object и сохранить возможность операционной сверки.
- Нельзя удерживать DB-транзакцию во время загрузки/скачивания больших объектов, вызова embedding provider или ожидания Celery.

### 4. Стабильная идентичность документа и chunks

Выделить `document_id` один раз и сохранить в job до dispatch. Все повторы одного логического задания используют тот же ID.

ID chunks также должен оставаться стабильным между повторами: либо детерминированно вычисляться из `document_id` и chunk index/version, либо сохраняться в manifest до записи. Выбранный способ должен исключать коллизии и иметь тесты. Текущее ограничение `(document_id, chunk_index)` сохраняется, пока отдельный review миграции не докажет его недостаточность.

Новая намеренная версия документа получает новый стабильный `document_id`; повтор той же версии — нет.

### 5. Атомарное сохранение векторов и завершение задания

Изменить persistence boundary vector store так, чтобы application use case мог передавать собственный `AsyncSession`/transaction. Нижнеуровневый adapter не должен скрыто владеть commit.

Целевая единица commit:

1. upsert всех chunks со стабильной идентичностью документа;
2. фиксация состояния документа/версии как persisted или active согласно утверждённой модели версионирования;
3. перевод долговременного job в `completed`;
4. один commit.

Если активацию версии нельзя безопасно включить в эту транзакцию, нужен явный staged activation protocol с восстановимой предыдущей активной версией и reconciliation. Нельзя необратимо архивировать прежнюю активную версию до готовности замены.

Обновление Redis projection выполняется после долговременного commit и является best-effort. Недоступность Redis не должна превращать успешно сохранённое задание в повторную обработку. Reconciler должен уметь восстановить Redis status из PostgreSQL.

### 6. Жизненный цикл исходного объекта

Исходный объект является входом для восстановления и должен сохраняться, пока долговременное задание не достигло terminal state и политика хранения не разрешает удаление.

- Нельзя удалять источник только на основании commit векторов, если job completion/version activation ещё не зафиксированы долговременно.
- Удаление источника должно быть отдельным идемпотентным cleanup-действием с долговременной отметкой (например, `source_cleanup_pending` / `source_deleted_at`).
- Сбой cleanup не должен отменять завершённую загрузку.
- Retention и deletion должны учитывать класс аптечного документа и пациентские данные; нельзя предполагать единую политику для всех источников.

### 7. Авторизация tenant и чтение статусов

API отвечает за проверку членства в аптеке до создания задания. Worker проверяет pharmacy scope из долговременной записи и namespace object key; поля task payload сами по себе не являются авторизацией.

Status/list queries должны быть ограничены аптекой для обычных пользователей. Глобальная видимость допустима только в явно авторизованных superuser-операциях. Случайный или угаданный UUID задания не должен раскрывать метаданные другой аптеки.

### 8. Redis projection

В Redis можно хранить текущую стадию, процент, краткоживущие счётчики и данные для polling. PostgreSQL остаётся источником истины для job identity, переходов, попыток, владения, dispatch intent и terminal outcome.

- Redis keys производятся от долговременных job IDs.
- Записи projection идемпотентны и восстанавливаемы.
- Истечение TTL или полная потеря Redis не должны терять задания или запускать повтор уже завершённой записи векторов.
- Batch counters должны восстанавливаться из долговременных результатов дочерних заданий, а не только из Redis Lua counters.

## Рассмотренные альтернативы

1. **Оставить Redis единственным хранилищем заданий.** Отклонено: TTL/eviction/outage могут удалить намерение и итог; Redis не может атомарно фиксироваться с PostgreSQL chunks.
2. **Добавить только `ingestion_jobs`, сохранив прямой Celery dispatch.** Недостаточно: сбой между DB commit и публикацией в broker оставит принятое задание без исполнения. Outbox закрывает этот разрыв.
3. **Использовать Celery result backend как долговременный ledger.** Отклонено: состояние выполнения задачи не является доменным, pharmacy-scoped источником истины и не охватывает атомарно vector writes/version activation.
4. **Использовать только content hash как idempotency key.** Отклонено: одинаковые байты могут быть намеренно импортированы как разные версии, а URL может не иметь стабильного content hash в момент принятия запроса.

## Безопасность и данные

- Каждое задание, исходный объект, chunk и чтение статуса остаются привязаны к авторизованной аптеке.
- Не добавлять patient identifiers или PHI в Redis keys, metric labels, Celery task names, outbox payloads или logs.
- Хранить только минимальные source locator и operational metadata, необходимые для восстановления.
- Для URL ingestion необходимо отдельно проверить существующие SSRF controls; ADR не разрешает произвольные исходящие HTTP-запросы.
- До Production rollout определить retention, deletion, backup и restore для job rows, source objects и связанных chunks.

## План миграции и rollout

1. Добавить contract tests и failure-injection tests без изменения runtime.
2. Добавить additive PostgreSQL schema/model для job и outbox; временно сохранить текущие Redis reads/writes.
3. Реализовать durable job creation и outbox dispatch за feature flag или staged compatibility boundary между route и worker.
4. Переработать transaction ownership vector store и передачу стабильных identity.
5. Добавить durable source cleanup state, Redis projection/reconciliation и pharmacy-scoped status reads.
6. Выполнять backfill только там, где исторические Redis jobs и source objects можно безопасно сопоставить; не придумывать отсутствующие ownership или outcomes.
7. Включать по окружениям с контролируемым rollout; отслеживать duplicate chunks, stale leases, outbox age, retries и cleanup backlog.
8. Удалять Redis-authoritative поведение только после завершения compatibility и recovery verification.

Этот ADR не включает миграцию, refactor worker, Production-действия или удаление данных.

## Обязательная валидация

Добавить детерминированные тесты:

- повторный API-запрос с тем же pharmacy/idempotency key возвращает то же задание;
- одинаковый idempotency key в разных аптеках не конфликтует;
- сбой outbox dispatcher до publish, после publish и до отметки delivered;
- повторная доставка Celery и конкурентный захват worker;
- повтор после chunk persistence сохраняет document/chunk IDs и количество строк;
- upsert chunks и durable job completion фиксируются или откатываются вместе;
- сбой embedding/provider оставляет предыдущую активную версию доступной;
- сбой Redis completion update после DB commit не запускает повтор уже завершённой persistence;
- истечение/очистка Redis и последующее восстановление projection;
- сбой удаления источника не переводит completed job в failed;
- source deletion выполняется только после долговременного terminal outcome;
- status/list API запрещают cross-pharmacy доступ и не раскрывают source metadata;
- некорректный или неавторизованный pharmacy scope в task отклоняется fail-closed.

Затем запустить PostgreSQL integration tests и worker/queue contract tests, после них — соответствующие quality gates репозитория. Успешный unit test сам по себе не доказывает восстановление после сбоя broker, object storage или database.

## Доказательства и ссылки

Исходники, проверенные в feature branch:

- `src/pharmaviyum/api/v1/ingestion.py`
- `src/pharmaviyum/ai/mortarium_rag/ingestion/tasks.py`
- `src/pharmaviyum/ai/mortarium_rag/ingestion/progress.py`
- `src/pharmaviyum/ai/mortarium_rag/vector_store.py`
- `src/pharmaviyum/ai/mortarium_rag/schemas.py`
- `src/pharmaviyum/storage/object_storage.py`
- `alembic/versions/2026_11_21_000002_pgvector_schema.py`
- `src/pharmaviyum/modules/auth/tenant.py`
- `tests/unit/test_celery_broker_recovery.py`
- `tests/integration/test_ingestion_batch_progress.py`
- `tests/unit/ai/test_pgvector_schema_contract.py`

Связанные документы: [Документация Mortarium AI](../ai/README.ru.md), [Pipeline чанкинга](../ai/chunking-pipeline.ru.md), [AI Engineering skill](../../.agents/skills/pharmaviyum-ai-engineering/SKILL.md).

## Уточнение implementation contract — независимые жизненные циклы

Задание, событие публикации в broker и операция очистки исходника — три независимые state machine. Нельзя перегружать одну колонку `status`, чтобы описывать все три процесса:

- **Жизненный цикл задания:** `accepted`, `queued`, `processing`, `retryable_failed`, `completed`, `terminal_failed`. Поле `stage` хранит ограниченный прогресс: `loading`, `preprocessing`, `chunking`, `embedding`, `persisting`. Если запись chunks, активация версии документа и переход задания в `completed` входят в одну PostgreSQL-транзакцию, `persisted` является внутренней вехой транзакции, а не отдельным зафиксированным состоянием задания.
- **Жизненный цикл outbox:** `pending`, `leased`, `published` (и, если это необходимо операционно, `dead_lettered`). Состояние published означает, что broker принял попытку dispatch; оно не означает завершение ingestion job. Используйте lease expiry и стабильный event ID, чтобы сбои dispatcher и повторная публикация оставались восстанавливаемыми.
- **Жизненный цикл очистки источника:** `pending`, `leased`, `deleted`, `retained` (либо другой явно определённый policy outcome). Повтор cleanup не должен переводить завершённое задание обратно в failed. Срок хранения определяет retention policy, а не сам факт успеха Celery task.

### Контракт request idempotency

API должен принимать созданный клиентом высокоэнтропийный idempotency key для каждой логической отправки и ограничивать уникальность парой `(pharmacy_id, idempotency_key)`. Клиентский повтор той же логической отправки обязан использовать прежний ключ. Дополнительно API должен сохранять canonical request fingerprint, включающий идентичность/хэш содержимого источника и параметры, влияющие на обработку (без credentials и секретов):

- одна аптека + тот же ключ + тот же fingerprint → вернуть существующее задание и его текущий статус;
- одна аптека + тот же ключ + другой fingerprint → вернуть `409 Conflict`; нельзя молча менять или повторно использовать первое задание;
- одинаковый ключ в разных аптеках → независимые задания;
- отсутствие ключа → либо отклонить запрос, либо явно документировать, что отправка не защищена от повторов на уровне клиента/сети. Нельзя генерировать новый серверный ключ при каждом повторе и называть это request idempotency.

Для загружаемых файлов рассчитывать SHA-256 во время приёма/streaming, не создавая дополнительную неограниченную копию файла в памяти. Для URL ingestion вычислять fingerprint безопасно нормализованного URL и релевантных параметров, но не сохранять URL credentials, секреты query string или fragments. Content deduplication разных намеренных отправок остаётся отдельной политикой.

### Fencing worker и видимость API

Захват задания worker должен быть условным относительно текущего состояния задания и монотонно возрастающего attempt/fencing token (либо эквивалентного поколения lease). Каждая долговременная запись worker должна подтверждать владение актуальной попыткой; просроченный/stale worker не должен перезаписывать состояние новой попытки. Вызовы provider выполняются вне DB-транзакций, а fencing token повторно проверяется в финальной persistence-транзакции.

Status/list endpoints должны получать pharmacy scope из авторизованного server-side membership, а не из query parameter или task payload. Platform-wide visibility должна быть отдельной, явно авторизованной и аудируемой capability; `CurrentSuperuser` сам по себе не должен неявно означать доступ ко всем аптекам, если это не закреплённая platform policy. Возвращайте только безопасную status projection — без raw source locators, URL, object keys, operational secrets и неограниченных metadata.

Эти уточнения проясняют implementation contracts; они не меняют статус Proposed данного ADR и не разрешают изменения schema/runtime.
