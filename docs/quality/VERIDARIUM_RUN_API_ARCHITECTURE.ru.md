# Архитектура Run API и Evidence для VERIDARIUM

- **Статус:** предлагаемая архитектура; ещё не реализована.
- **Область:** первый безопасный backend-инкремент Developer Workspace.
- **Родительский продукт:** Pharmaviyum ERP. VERIDARIUM остаётся отдельной инженерной платформой; её сервис не должен изменять бизнес-записи аптечной системы.

## 1. Текущая основа

В ветке уже есть:

- строгие Pydantic-контракты `AgenticTestScenario` и `BrowserTestStep`;
- `validate_scenario_target`, требующий явный allowlist origins;
- side-effect-free LangGraph graph для проверки сценария и построения ограниченного декларативного плана;
- `AgenticTestRunResult` и `StepExecutionResult` с детерминированным вычислением verdict;
- Playwright E2E adapter во frontend test suite; отчёты, screenshots и traces прикрепляются к CI.

Пока **нет** FastAPI Run API для VERIDARIUM, постоянной модели запусков в БД, отдельного queue worker для browser runs, постоянного реестра evidence и server-to-runner execution bridge. Существующие object storage и queue patterns для RAG ingestion можно использовать как технические ориентиры, но они не означают, что QA-сервисы уже существуют.

## 2. Архитектурные принципы

1. **Identity и scope определяет сервер.** Actor, доступ к проекту, test environment, allowlist origins, квоты и execution policy поступают из доверенных серверных записей и конфигурации, а не из JSON запроса или вывода LLM.
2. **План — не выполнение.** LangGraph planning остаётся детерминированным и не производит побочных эффектов. План не доказывает, что действие в браузере произошло, и не может выставить PASS.
3. **Runner — источник browser observations.** Только изолированный Playwright runner сообщает наблюдения браузера. Только проверенный результат runner может заполнить детерминированный result contract.
4. **Fail closed.** Неизвестный проект, environment, origin, версия сценария, evidence reference или permission означает отказ; нельзя незаметно переключаться на Production или расширять tenant scope.
5. **Evidence неизменяемы.** Сохраняются метаданные и hash артефакта; retries создают новые attempt records и не перезаписывают исходную попытку.
6. **Без аптечных данных.** Первые запуски используют synthetic fixtures и выделенные тестовые аккаунты. Данные пациентов, рецептов, продаж, склада и клинические данные запрещены.
7. **Решение о релизе остаётся за человеком.** AI summaries и proposed findings носят рекомендательный характер. Они не могут одобрить релиз, отменить failed assertion или изменить детерминированный verdict.

## 3. Предлагаемая граница сервиса

```text
Developer Workspace
       |
       v
FastAPI Run API ---- AuthN + временное ограничение admin-only
       |             проверка project / environment policy
       v
PostgreSQL transaction
  TestRun + RunAttempt + OutboxEvent
       |
       v
Outbox dispatcher -> отдельная QA queue
       |
       v
Isolated Run Worker
  scenario registry -> LangGraph validate/plan
       -> Playwright runner в изолированном browser container
       -> evidence collector -> object storage
       |
       v
PostgreSQL result + artifact metadata
       |
       v
Run API -> Developer Workspace -> Human Review
```

Первую реализацию следует строить на существующих в репозитории соглашениях FastAPI, SQLAlchemy/Alembic, PostgreSQL, Redis/Celery и S3-compatible storage там, где они подходят. Нельзя наследовать широкие полномочия pharmacy ingestion worker или смешивать QA jobs с Mortarium AI ingestion tasks без отдельной queue policy.

## 4. Контракт API (предложение)

Prefix: `/api/v1/veridarium`.

| Метод | Путь | Назначение |
|---|---|---|
| POST | `/runs` | Создать запуск по зарегистрированному сценарию/версии и разрешённому project/environment |
| GET | `/runs/{run_id}` | Получить статус и сводку |
| GET | `/runs` | Список запусков в разрешённой области project/environment |
| POST | `/runs/{run_id}/cancel` | Запросить cooperative cancellation |
| GET | `/runs/{run_id}/steps` | Получить результаты попыток и шагов по порядку |
| GET | `/runs/{run_id}/evidence` | Список разрешённых метаданных evidence |
| GET | `/runs/{run_id}/evidence/{evidence_id}` | Получить короткоживущую download URL после авторизации |

Create request должен содержать только идентификаторы и ограниченные параметры:

- `project_id`;
- `scenario_id` и неизменяемую `scenario_version`;
- `environment_id`;
- необязательный `requested_ref` (проверенный commit или build reference);
- необязательный `idempotency_key`.

Не принимать от клиента `target_url`, произвольные browser steps, shell commands, JavaScript, credentials, raw storage keys или пользовательские allowlists. Сервер сам разрешает зарегистрированный сценарий и environment policy. Существующая scenario schema — внутренний валидируемый контракт, а не публичный unrestricted execution DSL.

### Поведение API

- Create: `202 Accepted` с `run_id`, текущим lifecycle state и status URL.
- Неверный сценарий/environment: `422` или policy-specific `409`; задание не ставится в очередь.
- Нет аутентификации: `401`; недостаточно прав или cross-project доступ: `403` (либо единая non-enumerating политика `404`).
- Повторный idempotency key с тем же request fingerprint возвращает исходный run; тот же ключ с другим fingerprint — `409`.
- Если очередь недоступна, durable queued/outbox record сохраняется для повторной отправки; API не сообщает, что выполнение началось, если это не подтверждено.

## 5. Авторизация и tenancy

### Текущее ограничение

Текущая модель `User` содержит `is_superuser`; `User.role` — вычисляемое вспомогательное свойство, а не сохранённое назначение роли. `PharmacyMembership` подтверждает членство в аптеке, но не содержит QA-роли или action permissions. Текущая общая role dependency поддерживает только `admin`.

### Безопасное внедрение

- **Фаза 1:** требовать canonical active user и временно ограничить создание/отмену и административный доступ к запускам через `CurrentSuperuser`. Это временный bootstrap restriction, а не финальная QA RBAC-модель.
- **До расширения доступа:** добавить сохраняемое членство в проектах и action permissions, например `veridarium.run.create`, `veridarium.run.read`, `veridarium.run.cancel`, `veridarium.evidence.read`, `veridarium.review.write`. Роли должны быть наборами permissions, а не жёстко заданными UI labels.
- Проверять project и environment authorization при каждом запросе и повторно в worker перед выполнением. Нельзя доверять user, pharmacy, project owner или tenant ID от клиента.
- Ограничивать каждый запрос runs, attempts и artifacts разрешённым project. Членство в аптеке не означает доступ к инженерным проектам.
- Superuser access должен быть явным и аудируемым; он не должен незаметно обходить project isolation в обычных запросах.
- Sidebar frontend отвечает только за отображение. Скрытие Developer navigation не является механизмом авторизации.

## 6. Модель хранения (предложение)

Использовать UUID identifiers и UTC timezone-aware timestamps. Поля для выборок хранить реляционно; JSON использовать только для версионированных и ограниченных snapshots.

### `veridarium_projects`
Идентификатор проекта, owning organization/tenant (если применимо), отображаемые метаданные, lifecycle state и timestamps. Доступ к проекту задаётся отдельной связью membership/permissions.

### `veridarium_scenarios`
Стабильный scenario ID, project ID, неизменяемая версия, title, schema version, декларативный документ сценария, expected outcome, enabled flag, created-by и timestamps. Опубликованные версии неизменяемы; изменение создаёт новую версию.

### `veridarium_environments`
Project ID, environment name, класс environment (`local`, `isolated_demo`, `staging`), enabled flag, server-managed base origin, origin allowlist, runner profile, secret references и execution limits. Никаких plaintext credentials в scenario JSON или API responses. Production не входит в допустимые классы первого сервиса.

### `veridarium_runs`
UUID, project ID, scenario/version, environment ID, requested commit/build reference, requester user ID, idempotency key + request fingerprint, lifecycle state, final verdict, queue/task reference, created/started/finished/cancelled timestamps, policy snapshot version и bounded failure code.

### `veridarium_run_attempts`
UUID, run ID, номер попытки, runner image/version, worker lease, start/finish timestamps, attempt state, retry reason и bounded execution metadata. Unique constraint по (run_id, attempt_number). Предыдущие попытки не перезаписываются.

### `veridarium_run_steps`
Run attempt ID, step index, action, status, duration, bounded observed summary, normalized error code и evidence references. Unique constraint по (attempt_id, step_index). Не сохранять полное содержимое страниц, cookies, authorization headers, request bodies или произвольные DOM dumps.

### `veridarium_evidence`
UUID, project ID, ссылки на run/attempt/step, artifact type, server-generated object key, content type, byte size, SHA-256, capture time, retention deadline, redaction state и uploader/worker identity. Object keys — внутренняя деталь, а не путь, который задаёт клиент.

### `veridarium_reviews`
Ссылка на run/finding, reviewer identity, decision, reason code, ограниченный comment и created timestamp. Reviews — append-only events; исправления оформляются новым событием.

Все foreign keys и query paths должны сохранять project ownership. Для связанных runs/evidence использовать restrictive deletion; lifecycle deletion — отдельная retention-операция с audit trail.

## 7. Lifecycle запуска и verdict

Orchestration lifecycle нужно отделять от существующей схемы финального verdict.

```text
queued -> validating -> planned -> running -> collecting_evidence -> terminal
terminal = passed | failed | blocked | inconclusive | cancelled
```

- `blocked`: policy, environment, dependency или safety gate не позволил начать/продолжить выполнение.
- `failed`: хотя бы один выполненный детерминированный assertion завершился ошибкой.
- `inconclusive`: ошибка не доказана, но обязательный шаг пропущен или evidence неполны.
- `passed`: каждый обязательный шаг выполнен и прошёл с достаточными доказательствами.
- `cancelled`: отмена принята, runner безопасно остановлен; это не PASS.

Существующий `derive_run_status` остаётся источником финального test verdict. Каждый lifecycle transition должен валидироваться и записываться; terminal runs нельзя незаметно открывать повторно. Retry создаёт новый `RunAttempt` внутри того же logical run только при разрешении retry policy. Первоначальные ошибки и flaky behavior сохраняются.

## 8. Очередь, идемпотентность и восстановление

- Создавать `TestRun` и outbox event в одной PostgreSQL transaction.
- Outbox dispatcher отправляет события в отдельную QA queue; использовать leases, ограниченные попытки, exponential backoff и dead-letter handling.
- Worker атомарно захватывает attempt, повторно проверяет project/environment policy, затем запускает выполнение.
- Использовать lease/heartbeat и worker timeout. Просроченный lease означает interrupted attempt, а не PASS.
- Cancellation — cooperative: сигнал worker, остановка изолированного browser process после ограниченного grace period и сохранение фактического terminal state.
- Идемпотентность обеспечивается на уровне БД уникальной областью, например (project_id, requester_id, idempotency_key), с проверкой request fingerprint.
- Не отправлять задачу в очередь до commit транзакции. Broker outage не должен терять принятый run.

## 9. Изоляция Playwright и execution policy

Worker запускает disposable browser container/process со следующими ограничениями:

- без host Docker socket, host filesystem mounts и credentials к application database;
- исходящий network traffic разрешён только к точному configured test origin и необходимым test dependencies;
- DNS/IP validation и повторная проверка redirects для защиты от SSRF, private-network access и origin escape;
- non-root execution, read-only base filesystem, ограниченный writable temp/artifact volume, CPU/memory/time limits;
- новый browser context на каждую попытку; никаких общих cookies, local storage, browser profile или credentials;
- только synthetic fixtures; без Production, patient, prescription, pharmacy transaction или live POS write access;
- небольшой action registry; без arbitrary code, shell, browser extensions, downloads и cross-origin navigation;
- ограничения на число шагов, общую длительность, retries, объём сетевого capture и размер artifacts.

Одного configured origin недостаточно: DNS/IP нужно разрешать и проверять при соединении, блокировать loopback/private/link-local/metadata endpoints, кроме узко контролируемого local test profile, и перепроверять redirects. Нельзя создавать универсальный URL-fetch proxy.

## 10. Evidence и storage

Содержимое хранить в private S3-compatible object storage, метаданные и связи — в PostgreSQL. Можно использовать существующий object-storage adapter как образец tenant-key validation, но namespace VERIDARIUM должен быть отдельным, например `veridarium/{project_uuid}/{run_uuid}/{attempt_uuid}/{evidence_uuid}`.

- Разрешать только зарегистрированные artifact types: JSON result, screenshot, Playwright trace, sanitized console/network summary.
- Ограничивать размер файла и запуска, проверять MIME/type, SHA-256 и retention policy.
- Перед upload удалять credentials, cookies, authorization headers, query secrets, personal data и чувствительные request/response bodies.
- Не принимать произвольные object keys от browser/client и не возвращать постоянные bucket URLs.
- Отдельно авторизовать metadata lookup и object download; выдавать короткоживущие signed URLs только после проверки project access.
- Записывать hash, byte size, capture time, producer/version и redaction status. Hash подтверждает целостность файла, но не истинность наблюдения и не корректность теста.
- Сохранять evidence для failed и inconclusive runs; cleanup учитывает retention/legal hold и создаёт audit event.

## 11. Observability и приватность

Использовать bounded OpenTelemetry spans для API acceptance, queue wait, planning, runner startup, каждого шага, artifact upload и finalization. Метрики могут включать queue depth, duration, state counts, retry count и artifact bytes. Нельзя использовать user, project, run, pharmacy, patient, raw URL, scenario title или artifact key как Prometheus labels.

Logs и traces не должны содержать secrets, browser storage, authorization headers, patient/clinical content, full prompts, page HTML или raw request payloads. Использовать opaque correlation IDs и ограниченные error codes. В run record фиксировать commit, runner image digest, scenario version, policy version и environment ID.

## 12. Human Review

Human review — отдельная append-only запись решения. Reviewer может подтвердить/отклонить proposed finding, изменить severity с указанием причины или отметить недостаточность evidence. Review не изменяет детерминированный run verdict. Release approval остаётся за пределами агента и подчиняется release controls репозитория.

## 13. Этапы реализации и критерии приёмки

1. **Contract и threat model:** согласовать API schema, владение project/environment, временную модель ролей, SSRF model и классификацию данных.
2. **Persistence:** Alembic migration, project/scenario/environment/run/attempt/step/evidence/review models, constraints и tenant/project isolation tests.
3. **Read-only API:** authenticated scoped list/detail/steps/evidence metadata; проверить cross-project 403/404 и отсутствие enumeration.
4. **Create API + outbox:** идемпотентное создание run и надёжная dispatch; тесты broker outage, duplicate request и worker crash.
5. **Isolated runner:** disposable Playwright worker, строгий network egress, scenario registry, time/size budgets и synthetic fixtures.
6. **Evidence lifecycle:** private upload, hash verification, redaction, authorized short-lived download, retention cleanup и audit.
7. **Frontend integration:** заменить статические статусы реальными API states; отображать attempt history, evidence completeness, blocked/inconclusive states и review decisions.
8. **Operational validation:** security tests, integration tests, CI artifacts, staging smoke test, recovery/cancellation drills и измеренные resource limits.

Release gate: никакого Production execution, реальных аптечных/пациентских данных, публичного arbitrary-run endpoint или неограниченного доступа к artifacts. Operational readiness нельзя заявлять без измеренных доказательств прохождения всех применимых gates.

## 14. Что не утверждается

Этот документ описывает проектное решение, а не подтверждает наличие Run API, QA RBAC, queue worker, постоянного evidence storage, isolated runner service или human-review workflow. Единственная уже реализованная backend-основа, описываемая как существующая, — LangGraph planning и детерминированные result schemas.

## 15. Критерии приёмки выполнения

Последовательность реализации и обязательные позитивные/негативные тесты определены в [Матрице приёмки выполнения VERIDARIUM](./VERIDARIUM_EXECUTION_ACCEPTANCE_MATRIX.ru.md). Каждый gate является блокирующим условием выпуска, а не необязательным checklist. В частности, нельзя подключать API к универсальному browser worker до прохождения проверок project authorization, durable dispatch, runner egress isolation и evidence redaction.
