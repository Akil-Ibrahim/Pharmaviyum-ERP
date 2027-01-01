# API-контракт VERIDARIUM (предлагаемый)

**Статус:** предлагаемый контракт; не реализован  
**Владелец:** ESSENTYS / VERIDARIUM  
**Базовый API:** `/api/v1/essentys/veridarium`  
**Назначение:** приём проверяемых результатов Development, QA и post-deployment validation, предоставление read-only интерфейса обратной связи.

Контракт определяет границы интеграции. Он не даёт VERIDARIUM права запускать тесты, подключаться к аптечным серверам, выполнять shell-команды или развёртывать релизы.

## 1. Принципы

1. **Доказательства первичны, сводки производны.** Сохраняются идентификаторы источника и нормализованные результаты проверок. Показатели Dashboard вычисляются по сохранённым записям.
2. **Три отдельных процесса.** Development Feedback, QA test runs и installation validations сохраняют отдельные типы ресурсов, метрики, фильтры и политики при общей модели происхождения и доказательств.
3. **Идемпотентный приём.** Производитель передаёт `Idempotency-Key`; повтор того же запроса не создаёт дубликат.
4. **Неизменяемое происхождение.** Запуск привязан к commit/release, digest артефакта, среде, исходному выполнению и версии схемы. Исправления поступают как новая запись/ревизия, а не как незаметное изменение уже оценённого результата.
5. **Нет неявного успеха.** Отсутствующие, устаревшие, некорректные или не поддающиеся оценке обязательные доказательства дают `BLOCKED`.
6. **Минимальные привилегии.** Для приёма используются машинные идентификаторы с узкими scopes. Чтение и review выполняются через identity ESSENTYS с серверной авторизацией.
7. **Никаких произвольных URL или команд.** Evidence задаётся как provider + непрозрачный идентификатор артефакта. Сервер разрешает ссылки через настроенные интеграции и не загружает URL, присланные клиентом.
8. **Секреты не передаются.** Производители обязаны удалять credentials, tokens, данные пациентов и чувствительные аптечные данные до отправки. API проверяет размер и схему, но не может гарантировать смысловую очистку.

## 2. Модель ресурсов

### Общие идентификаторы

- `run_id` — UUID записи выполнения, созданный VERIDARIUM.
- `source_system` — стабильное имя производителя, например `github-actions`, `gitlab-ci`, `essentys-ansible`.
- `source_execution_id` — неизменяемый идентификатор выполнения в исходной системе.
- `release_ref` — читаемая версия релиза.
- `commit_sha` — полный SHA коммита, если применимо.
- `artifact_digest` — неизменяемая идентичность артефакта, предпочтительно `sha256:<hex>`.
- `environment` — контролируемое значение: `development`, `staging` или `production`.
- `occurred_at` — время события производителя в RFC 3339 UTC.
- `received_at` — время приёма, назначаемое сервером; клиент не может его задавать.

### Результат отдельной проверки

Каждая проверка содержит:
- `check_id` — стабильный идентификатор в наборе тестов или профиле.
- `name` — короткое понятное название.
- `status` — `passed`, `failed`, `skipped` или `error`.
- `required` — обязательна ли проверка согласно политике.
- `duration_ms` — необязательная длительность, неотрицательное число.
- `message` — короткая диагностическая информация без секретов, с ограничением длины.
- `evidence_refs` — необязательный список непрозрачных ссылок на артефакты.

Статус отдельной проверки не является общим вердиктом качества. Его рассчитывает policy evaluator.

### Ссылка на доказательство

- `provider` — идентификатор настроенной интеграции (например, `github-actions` или `approved-object-store`).
- `artifact_id` — непрозрачный идентификатор/путь внутри provider, не произвольный URL.
- `media_type` — необязательный MIME type.
- `sha256` — необязательная контрольная сумма.
- `label` — короткое название для отображения.

API не принимает credentials, signed URLs, произвольные URL или бинарные файлы в теле этих запросов. При открытии evidence проверяется доступ пользователя к исходному provider.

## 3. Endpoints приёма результатов

### 3.1 Отправка Development Feedback

`POST /development-feedback`

**Вызывающая сторона:** разрешённая identity системы контроля версий/CI со scope `veridarium:ingest:development`.

Endpoint принимает техническую обратную связь из существующих repository и CI workflows. Он не принимает исходный код и не запускает сборки, code review или тесты.

Пример запроса:

```json
{
  "schema_version": 1,
  "source_system": "github-actions",
  "source_execution_id": "workflow-run-123456",
  "repository": "Akil-Ibrahim/Pharmaviyum-ERP",
  "pull_request_ref": "pull/123",
  "commit_sha": "0123456789abcdef0123456789abcdef01234567",
  "release_ref": "2.4.0-rc.3",
  "artifact_digest": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "environment": "development",
  "occurred_at": "2027-01-01T10:15:00Z",
  "checks": [
    {
      "check_id": "quality.typecheck",
      "name": "Frontend type check",
      "status": "passed",
      "required": true,
      "message": "Type check completed"
    },
    {
      "check_id": "quality.lint",
      "name": "Lint",
      "status": "failed",
      "required": true,
      "message": "Lint job failed; see source evidence"
    }
  ],
  "evidence_refs": [
    {
      "provider": "github-actions",
      "artifact_id": "runs/123456",
      "label": "CI workflow run"
    }
  ]
}
```

Ответ использует общий конверт `202 Accepted`. Identity производителя должна быть авторизована для передаваемой области repository/project.

### 3.2 Отправка QA test run

`POST /test-runs`

**Вызывающая сторона:** разрешённый CI/CD machine identity со scope `veridarium:ingest:qa`.

Обязательные заголовки:
- `Authorization: Bearer <short-lived-workload-token>`
- `Idempotency-Key: <unique-key>`
- `Content-Type: application/json`

Пример запроса:

```json
{
  "schema_version": 1,
  "source_system": "github-actions",
  "source_execution_id": "workflow-run-123456",
  "suite": "pharmaviyum-regression",
  "release_ref": "2.4.0-rc.3",
  "commit_sha": "0123456789abcdef0123456789abcdef01234567",
  "artifact_digest": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "environment": "staging",
  "occurred_at": "2027-01-01T10:15:00Z",
  "started_at": "2027-01-01T10:10:00Z",
  "finished_at": "2027-01-01T10:15:00Z",
  "executor": "pytest",
  "checks": [
    {
      "check_id": "api.auth.login",
      "name": "Authentication API",
      "status": "passed",
      "required": true,
      "duration_ms": 820,
      "message": "Required assertions passed",
      "evidence_refs": [
        {
          "provider": "github-actions",
          "artifact_id": "artifacts/123456/junit.xml",
          "media_type": "application/xml",
          "label": "JUnit report"
        }
      ]
    }
  ],
  "source_link_ref": {
    "provider": "github-actions",
    "artifact_id": "runs/123456"
  }
}
```

Ответ `202 Accepted`:

```json
{
  "run_id": "6b3b4f1e-7f34-4b7f-8b37-2fdd8e8b8a11",
  "ingestion_status": "accepted",
  "duplicate": false,
  "received_at": "2027-01-01T10:15:03Z"
}
```

Первичный ответ подтверждает только надёжный приём записи, но не вердикт PASS. Оценка политики выполняется отдельно — асинхронно или отдельным детерминированным шагом.

### 3.3 Отправка результатов проверки установки

`POST /installation-validations`

**Вызывающая сторона:** ESSENTYS orchestration / protected validation runner со scope `veridarium:ingest:installation`.

Endpoint сохраняет результаты проверок, уже выполненных разрешённым workflow ESSENTYS/Ansible или защищённым runner. VERIDARIUM не инициирует команды на узлах.

Пример запроса:

```json
{
  "schema_version": 1,
  "source_system": "essentys-ansible",
  "source_execution_id": "operation-01JGF8Q4",
  "pharmacy_id": 42,
  "target_ref": "pharmacy-server-01",
  "profile": "pharmacy-server",
  "profile_revision": "3",
  "release_ref": "2.4.0",
  "commit_sha": "0123456789abcdef0123456789abcdef01234567",
  "artifact_digest": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "playbook_revision": "git:abcdef0123456789",
  "environment": "production",
  "occurred_at": "2027-01-01T11:00:00Z",
  "checks": [
    {
      "check_id": "service.api.active",
      "name": "ERP API service active",
      "status": "passed",
      "required": true,
      "message": "Service manager reports active"
    },
    {
      "check_id": "database.connectivity",
      "name": "Database connectivity",
      "status": "passed",
      "required": true,
      "message": "Approved readiness probe succeeded"
    },
    {
      "check_id": "database.migrations",
      "name": "Database migrations",
      "status": "passed",
      "required": true,
      "message": "Expected migration revision is present"
    }
  ],
  "evidence_refs": [
    {
      "provider": "essentys-operations",
      "artifact_id": "operations/operation-01JGF8Q4/validation.json",
      "media_type": "application/json",
      "label": "Sanitized validation report"
    }
  ]
}
```

Ответ использует тот же конверт `202 Accepted`, что и QA ingestion.

Область аптек/целевых узлов должна определяться по аутентифицированной операции ESSENTYS или сверяться с её авторитетной записью. Нельзя доверять переданным клиентом `pharmacy_id` или `target_ref` без проверки авторизации и области доступа.

### 3.4 Идемпотентность и конфликты

- Тот же аутентифицированный producer + тот же idempotency key + то же каноническое тело запроса: вернуть исходный `run_id` и `duplicate: true`.
- Тот же ключ с другим содержимым: `409 Conflict`.
- Повторное использование source execution ID с другой неизменяемой идентичностью релиза/артефакта: `409 Conflict`, пока не определён отдельный протокол ревизий.
- Ошибки валидации: `422 Unprocessable Entity`.
- Отсутствующий/невалидный workload identity: `401 Unauthorized`.
- Валидный identity без нужного ingestion scope или target scope: `403 Forbidden`.
- Временная ошибка хранилища или зависимости: `503 Service Unavailable`; producer повторяет запрос с тем же idempotency key и ограниченным backoff.

## 4. Read endpoints для Dashboard

Все read endpoints требуют аутентифицированного пользователя ESSENTYS и серверной проверки прав.

### 4.1 Overview

`GET /overview?from=<RFC3339>&to=<RFC3339>&pharmacy_id=<id>`

Возвращает отдельные агрегаты Development, QA и Installation; результаты разных процессов нельзя объединять в один процент успешности.

```json
{
  "period": {
    "from": "2027-01-01T00:00:00Z",
    "to": "2027-01-02T00:00:00Z"
  },
  "development": {\n    "total": 18,\n    "pass": 15,\n    "fail": 2,\n    "blocked": 1\n  },\n  "qa": {
    "total": 24,
    "pass": 20,
    "fail": 2,
    "blocked": 2
  },
  "installation": {
    "total": 8,
    "pass": 6,
    "fail": 1,
    "blocked": 1
  },
  "attention_required": 3
}
```

Числа приведены для примера. API рассчитывает их по сохранённым записям с учётом разрешённой пользователю области доступа.

### 4.2 Список Development Feedback\n\n`GET /development-feedback?status=FAIL&repository=Akil-Ibrahim/Pharmaviyum-ERP&limit=50&cursor=<opaque>`\n\nВозвращает записи в пределах прав пользователя: repository, PR/commit/build context, результаты проверок, рассчитанный вердикт, исходное выполнение и ссылки на доказательства.\n\n### 4.4 Детали Development Feedback\n\n`GET /development-feedback/{feedback_id}`\n\nВозвращает неизменяемый исходный контекст, нормализованные результаты проверок, применимую версию политики, рассчитанный вердикт и ссылки на доказательства с проверкой доступа.\n\n### 4.3 Список QA runs

`GET /test-runs?status=FAIL&release_ref=2.4.0-rc.3&limit=50&cursor=<opaque>`

Возвращает список с cursor pagination: стабильные идентификаторы, исходное выполнение, release/commit/artifact identity, среда, рассчитанный вердикт и временные метки. Максимальный размер страницы — 100.

### 4.5 Детали QA run

`GET /test-runs/{run_id}`

Возвращает нормализованные проверки, версию политики и вердикт, а также evidence references с контролем доступа. Не возвращать неограниченные логи или бинарные артефакты прямо в ответе.

### 4.6 Список installation validations

`GET /installation-validations?pharmacy_id=42&target_ref=pharmacy-server-01&status=BLOCKED&limit=50&cursor=<opaque>`

Возвращает только записи в пределах разрешённой пользователю области аптек/объектов.

### 4.7 Детали installation validation

`GET /installation-validations/{validation_id}`

Возвращает ссылку на deployment operation, целевой профиль/ревизию, идентичность релиза/артефакта, ревизию playbook, результаты отдельных проверок, рассчитанный вердикт и evidence references. Не раскрывать host credentials, raw secrets, private keys или неограниченные сведения об инфраструктуре.

### 4.8 Вердикт качества релиза

`GET /release-verdicts/{release_ref}?artifact_digest=sha256:<hex>&environment=staging`

Возвращает последний применимый вердикт для точного релиза, digest артефакта, среды и версии политики. Вердикт для одного digest или environment нельзя повторно использовать для другого.

## 5. Семантика вердиктов

Evaluator возвращает одно из значений:

- `PASS` — все обязательные проверки имеют валидные и актуальные результаты, соответствующие применимой версионируемой политике.
- `FAIL` — как минимум одна обязательная проверка завершилась с результатом, нарушающим политику.
- `BLOCKED` — обязательные доказательства отсутствуют, устарели, некорректны, не аутентифицированы или не могут быть оценены.
- `WAIVED` — уполномоченный человек утвердил ограниченное по области, обоснованное и временное исключение. Исходный FAIL/BLOCKED сохраняется, исключение показывается отдельно; исходные проверки нельзя переписывать как успешные.

Рекомендуемый приоритет отображения общего результата: `FAIL` > `BLOCKED` > `WAIVED` > `PASS`; метаданные исключения всегда видимы. Версия политики и время оценки обязательны.

## 6. Требования безопасности и эксплуатации

- Использовать короткоживущую workload identity (OIDC federation из CI, если поддерживается, либо управляемые service credentials с ротацией); не хранить долгоживущие общие токены в репозитории.
- Разделить scopes Development, QA и Installation ingestion. Ограничить Installation ingestion сервисной identity ESSENTYS и разрешённой областью целевых узлов; Development ingestion — разрешёнными repository/project identities.
- Ограничить размер запросов, валидировать схемы, применять rate limits и ограничения длины строк/массивов.
- Проверять права и область pharmacy/site/environment на каждом чтении и записи. Фильтрация frontend не является контролем доступа.
- Удалять секреты до ingestion; санитизировать отображаемый Markdown/HTML и вывод логов.
- Не загружать произвольные evidence URL (защита от SSRF); разрешать непрозрачные provider references через allowlisted integrations.
- Записывать producer identity, correlation ID запроса, хэш idempotency key, source execution ID, версию политики и оценку вердикта в audit. Не записывать bearer tokens или raw secrets.
- Применять сроки хранения и удаления с учётом аудита, аптечных данных и применимых правовых требований.
- Для чувствительных operational responses возвращать `Cache-Control: no-store`.

## 7. Последовательность реализации

1. Добавить Pydantic request/response schemas и contract tests; пока без записи в БД.
2. Добавить persistence models и Alembic migration для Development Feedback, QA runs, installation validations и check outcomes, evidence references и idempotency records.
3. Реализовать scoped machine authentication и идемпотентный ingestion.
4. Реализовать read-only Dashboard endpoints с проверкой прав.
5. Добавить детерминированную оценку политик и тесты воспроизводимости.
6. Подключить один CI workflow, затем post-deployment validation ESSENTYS/Ansible.
7. Создать UI после стабилизации API-контрактов и тестов авторизации.

## 8. Что явно не входит

- Прямой SSH или выполнение shell-команд.
- Endpoint развёртывания в VERIDARIUM.
- Credentials или секреты в payload тестовых запусков.
- Загрузка произвольных URL артефактов.
- Вердикты, сгенерированные AI.
- Обязательная установка VERIDARIUM на аптечные узлы.
- Вторая база данных или замена существующей CI/test management системы без документированной необходимости.
