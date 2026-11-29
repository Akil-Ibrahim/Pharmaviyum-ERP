# Матрица приёмки выполнения VERIDARIUM

- **Статус:** инженерный acceptance contract; Run API и изолированный execution service пока не реализованы.
- **Родительский продукт:** Pharmaviyum ERP.
- **Платформа:** VERIDARIUM — Engineering the Flow of Quality.
- **Связанная архитектура:** [Run API и Evidence](./VERIDARIUM_RUN_API_ARCHITECTURE.ru.md).

## 1. Назначение и правило выпуска

Матрица переводит предлагаемую архитектуру VERIDARIUM в проверяемые release gates. Этап считается завершённым только после прохождения позитивных и негативных тестов, сохранения evidence и review результатов. Работающий UI, успешный LangGraph plan, HTTP 202 или зелёный CI сами по себе не доказывают, что browser test действительно выполнялся или прошёл.

Первый релиз ограничен изолированными non-production окружениями и synthetic data. Production-аптеки, записи пациентов, рецепты, продажи, изменение остатков, live POS и клинические данные запрещены.

## 2. Текущее состояние и целевое состояние

| Возможность | Текущая основа репозитория | Что требуется до заявления о готовности |
|---|---|---|
| Scenario contracts | Существуют строгие Pydantic-контракты сценариев и browser steps | Версионируемый server-owned scenario registry |
| Planning | Существует side-effect-free LangGraph validation/planning | Сохранённый plan snapshot и policy version |
| Verdict | Существует детерминированное вычисление результата | Валидация runner output и сохранённый verdict |
| Browser execution | Playwright E2E запускается в CI | Отдельный disposable runner и server-side dispatch |
| Run API/history | Не реализованы | Authenticated API и постоянные PostgreSQL run/attempt/step records |
| Queue/recovery | Отдельные VERIDARIUM queue/worker не реализованы | Transactional outbox, leases, retries, cancellation и recovery |
| Evidence registry | Есть CI artifacts; постоянного VERIDARIUM evidence registry нет | Private object storage, metadata, hash, redaction и retention |
| QA authorization | Отдельный project QA RBAC не реализован | Server-side project permissions; временный bootstrap только через superuser |
| Human review | Не реализован как постоянный workflow | Append-only review decisions отдельно от test verdict |
| Observability | Полного telemetry path для run service нет | Bounded OpenTelemetry traces, metrics, redacted logs и audit events |

## 3. Release gates

### Gate 0 — Контракты и threat model

- Зафиксировать API schemas, lifecycle states, семантику verdict, версионирование сценариев и классы окружений.
- Определить project ownership, actor identity, permissions и временную границу bootstrap через CurrentSuperuser.
- Проанализировать SSRF, DNS rebinding, redirects, cross-project access, утечку artifacts, компрометацию worker, replay и исчерпание ресурсов.
- Определить synthetic fixtures и запрещённые классы данных.

**Приёмка:** reviewed contracts и threat model; тесты для неизвестных project, scenario, environment, origin и permission; все неизвестные policy inputs приводят к fail-closed.

### Gate 1 — Persistence и read-only API

- Добавить project, scenario version, environment, run, attempt, step, evidence metadata и review persistence models, migrations и constraints.
- Реализовать authenticated, project-scoped чтение списков, деталей, steps и evidence metadata.
- Авторизовать каждый resource lookup на сервере; не полагаться на sidebar visibility или tenant ID от клиента.

**Приёмка:** cross-project reads возвращают выбранный non-enumerating denial response; угадывание UUID не раскрывает существование ресурса; constraints предотвращают несоответствующие связи run/attempt/evidence; проверены migration upgrade/downgrade.

### Gate 2 — Создание запуска и надёжная dispatch

- Создавать run и outbox event в одной database transaction.
- Обеспечить idempotency в области project/requester с проверкой request fingerprint.
- Выполнять dispatch только после commit; использовать ограниченные retries, leases, heartbeat и dead-letter handling.
- При недоступности broker сохранять queued work, а не сообщать об успешном выполнении.

**Приёмка:** повтор идентичного запроса возвращает тот же logical run; повтор ключа с другим payload возвращает conflict; crash до/после commit не теряет и не дублирует принятый run; просроченный lease становится interrupted/inconclusive, но никогда PASS.

### Gate 3 — Изолированный Playwright runner

- Получать scenario и environment из server-owned records.
- Использовать disposable non-root browser container/process, новый browser context на каждую попытку, read-only base filesystem и ограниченный writable artifact volume.
- Запретить host Docker socket, host filesystem, credentials application database и unrestricted shell/code execution.
- Ограничить egress точным origin allowlist, число actions, duration, CPU, memory и artifact budgets.

**Приёмка:** тесты подтверждают блокировку loopback, private, link-local и cloud metadata destinations; IPv4/IPv6 вариантов; DNS rebinding; redirect/origin escape; неразрешённых ports; arbitrary downloads и незарегистрированных actions. Network policy должна обеспечиваться на уровне runner/container, а не только проверкой строки URL.

### Gate 4 — Детерминированные результаты и evidence

- Валидировать runner messages строгими result contracts.
- Вычислять PASS/FAIL/BLOCKED/INCONCLUSIVE/CANCELLED из детерминированных фактов выполнения и полноты evidence.
- Сохранять immutable attempt records и server-generated evidence keys в private object storage.
- Проверять MIME/type, byte limits, SHA-256, redaction state, retention и авторизованные short-lived downloads.

**Приёмка:** LLM не может выставлять или переопределять verdict; отсутствие обязательного evidence не даёт PASS; retries не перезаписывают прошлые attempts; изменённый artifact не проходит hash verification; неавторизованные пользователи не могут читать metadata или скачивать artifacts; secrets и чувствительные payloads удаляются до сохранения.

### Gate 5 — Human review и Developer Workspace

- Сохранять review как append-only events с reviewer identity, decision и reason.
- Отделить review decisions от детерминированного run verdict.
- Отображать в UI реальные server lifecycle states, историю attempts, полноту evidence и review state.

**Приёмка:** review не меняет run results; каждое решение имеет автора и audit trail; устаревшие или частичные API-данные не отображаются как завершённый PASS.

### Gate 6 — Operational readiness

- Добавить bounded OpenTelemetry spans для API acceptance, queue wait, planning, runner startup, steps, evidence upload и finalization.
- Добавить operational metrics для queue depth/age, run duration, worker saturation, retries, failure classes и artifact bytes.
- Добавить redacted structured logs, retention controls, backup/restore и cancellation/recovery drills.

**Приёмка:** dashboards и alerts не используют patient, pharmacy, user, project, run, raw URL, scenario title или artifact key как high-cardinality metric labels; logs/traces не содержат credentials, cookies, prompts, page HTML или clinical content; resource limits измерены на фактическом runner profile.

## 4. Минимальный adversarial test suite

| Область | Обязательный негативный тест |
|---|---|
| Authentication | Отсутствующий, истёкший, disabled или revoked actor |
| Authorization | Cross-project доступ к run, step, evidence и review |
| Input boundary | Клиент передаёт target URL, произвольные steps, shell, JS, credentials или storage key |
| Idempotency | Один key с изменённым request fingerprint |
| Queue durability | Broker outage, dispatcher crash, duplicate delivery, worker crash и expired lease |
| SSRF | Private/loopback/link-local/metadata IP, IPv6, DNS rebinding и redirect escape |
| Runner isolation | Попытка доступа к host socket, host files, environment secrets или посторонним сервисам |
| Resource control | Слишком много steps, долгий action, слишком большой artifact и исчерпание retries |
| Verdict integrity | LLM предлагает PASS при failed assertion или отсутствующем evidence |
| Evidence security | MIME spoofing, hash mismatch, unauthorized download и secret leakage |
| Privacy | Только synthetic data и redaction чувствительного содержимого |
| Recovery | Cooperative cancellation, принудительная остановка worker и retry без перезаписи attempt |

## 5. Семантика lifecycle

- queued, validating, planned, running и collecting_evidence описывают ход orchestration.
- Terminal verdicts: passed, failed, blocked, inconclusive, cancelled.
- passed требует прохождения каждого обязательного deterministic assertion и evidence requirement.
- failed требует проваленного deterministic assertion.
- blocked означает, что policy или prerequisite не позволили безопасно начать/продолжить выполнение.
- inconclusive означает, что запуск не даёт обоснованного pass/fail заключения.
- cancelled никогда не является успешным verdict.
- Human review может подтвердить или оспорить finding, но не переписывает immutable execution verdict.

## 6. Порядок реализации

1. Зафиксировать schemas, permission boundary, threat model и test fixtures.
2. Реализовать persistence и read-only project-scoped API.
3. Реализовать создание run, transactional outbox и idempotent dispatch.
4. Реализовать изолированный Playwright runner и egress enforcement.
5. Реализовать evidence lifecycle, redaction, hash verification и retention.
6. Реализовать append-only human review и frontend integration.
7. Завершить adversarial, recovery, load и operational acceptance в staging.

Не включать Production execution в первую реализацию. Production-capable profile потребует отдельного threat model, одобренной стратегии безопасного тестирования, явного разрешения аптечной организации, data-protection review и отдельного release decision.

## 7. Что не утверждается

Матрица задаёт целевые критерии приёмки. Она не утверждает, что Run API, durable queue, isolated runner service, evidence registry, QA RBAC или human-review workflow уже существуют. Перед закрытием каждого milestone текущее состояние реализации необходимо повторно сверять с репозиторием.
