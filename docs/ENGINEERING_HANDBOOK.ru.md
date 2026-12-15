# Инженерный справочник

**Аудитория:** разработчики, reviewers, технические лиды и операторы, работающие с публичным репозиторием Pharmaviyum.  
**Статус:** стандарт разработки и review; документ не является подтверждением Production readiness.  
**Канонический язык:** английский. Русская версия обновляется в том же изменении.

Этот справочник задаёт краткий маршрут от изменения в репозитории до безопасного review, тестирования и эксплуатации релиза. Он служит точкой входа, а не копией подробных runbook. Для каждой операции следуйте соответствующей канонической процедуре.

## 1. Границы системы

- **Публичный репозиторий:** демонстрационная реализация, инженерные контракты, переиспользуемая автоматизация и синтетические примеры.
- **Публичная Demo:** размещена по адресу [pharmaviyum-erp.fastapicloud.dev](https://pharmaviyum-erp.fastapicloud.dev), изолирована от Production и использует только синтетические данные.
- **Production:** отдельно контролируемое развёртывание на аптечном сервере через проверяемый Ansible automation contract. Реальные inventory, доступ к хостам, site credentials, approvals и конфиденциальная реализация не публикуются.
- **Границы продуктов:** Pharmaviyum ERP — платформа аптечных операций; Mortarium AI — встроенная AI-возможность; VERIDARIUM — платформа Quality Engineering для проверки программного обеспечения и AI-сценариев.

В этом репозитории FastAPI Cloud является хостингом Demo. Не описывайте его как Production-платформу. Наличие публичных Ansible playbooks не доказывает, что Production-сайт уже развёрнут.

## 2. Иерархия источников истины

При конфликте документации используйте источник более высокого уровня и фиксируйте неразрешённую неоднозначность:

1. **Исполняемые факты репозитория:** исходный код, manifests и lockfiles зависимостей, миграции, Docker/Compose, deployment automation и CI workflows.
2. **Утверждённая конфигурация окружения:** изолированная Demo-конфигурация или отдельно утверждённая Production-конфигурация. Не выводите Production secrets/settings из Demo.
3. **Доказательства конкретной ревизии:** CI, отчёты тестов, image digests, runtime `/version`, health/readiness, smoke tests, restore drills и site acceptance.
4. **Принятые архитектурные контракты:** ADR, domain contracts, API/event schemas и security invariants. Принятие ADR не доказывает реализацию.
5. **Канонические требования:** workflow specifications, assumptions по sizing, SLO definitions и traceability matrices.
6. **Runbooks и guides:** процедуры должны соответствовать источникам более высокого уровня.
7. **README и презентационные материалы:** краткие обзоры ссылаются на канонические источники и не создают конкурирующую техническую спецификацию.

Если доказательств недостаточно, указывайте **unknown**, **not verified** или **planned**. Не превращайте предположение в факт простым повторением в нескольких документах.

## 3. Жизненный цикл изменения

Каждое нетривиальное изменение должно проходить следующие этапы:

1. **Определить задачу.** Указать пользовательский/бизнес-результат, затронутый домен, риск, окружение и явные non-goals.
2. **Найти владельца.** Определить модуль, API-контракт, модель данных, миграцию, тесты, runbook и связанный ADR. Не обходить domain services междоменными записями.
3. **Зафиксировать инварианты.** Описать требования к авторизации, tenant scope, patient context, целостности склада/финансов, идемпотентности, аудиту и приватности.
4. **Выбрать минимально безопасное решение.** Сохранять границу modular monolith, пока измеренные причины не оправдывают выделение сервисов.
5. **Реализовать и проверить.** Добавлять negative, failure-path и regression tests, а не только happy path. Использовать синтетические данные.
6. **Обновить документацию в том же изменении.** Обновить канонический документ и EN/RU-компаньон, если он существует, а также индексы и ссылки.
7. **Проверить доказательства.** Указать точный commit SHA, команды и проверки, результаты, пропущенные проверки и нерешённые риски.
8. **Выпустить через правильное окружение.** Push в `main` автоматически запускает gated workflow FastAPI Cloud Demo; `workflow_dispatch` — дополнительный ручной способ запуска. Production — отдельно утверждённые Pharmacy Edge/Ansible-процедуры и inventory под контролем оператора.
9. **Проверить после релиза.** Проверить идентичность версии, health/readiness, границы авторизации, критические процессы, telemetry и готовность rollback.

## 4. Архитектурные и data-инварианты

Ниже перечислены ограничения для review, а не утверждение, что каждая целевая возможность уже завершена:

- **Сначала modular monolith:** сохранять доменные границы внутри FastAPI-приложения; не вводить микросервисы без доказанной необходимости.
- **PostgreSQL — durable source of truth:** Redis может ускорять операции и координировать работу, но не должен быть единственной записью продажи, движения товара или другой устойчивой бизнес-транзакции.
- **Авторизация выполняется на сервере:** pharmacy/tenant scope определяется из аутентифицированного членства; переданный клиентом tenant ID сам по себе не является авторизацией.
- **Patient scope задаётся явно:** patient-scoped state, memory и checkpoints не должны пересекаться между пациентами или с областью no-patient.
- **Складской учёт должен быть аудируемым:** изменения остатков требуют устойчивой бизнес-операции с атрибуцией и стратегии reconciliation; нельзя обходить inventory domain contract.
- **Асинхронная обработка должна быть replay-safe:** где применимо, использовать durable event/outbox contracts, idempotency, versioning, ограниченные retries и обработку poison messages.
- **AI ограничен и проверяем:** сохранять retrieval provenance, проверять citations, ограничивать инструменты и разрешения, тестировать prompt-injection boundaries; профессиональные решения остаются за квалифицированными специалистами.
- **Приватность распространяется на telemetry:** logs, traces, prompts, retrieved content, exports, test fixtures и support workflows должны соответствовать классификации данных и правилам редактирования.

Перед изменением инварианта обновите или предложите соответствующий ADR и добавьте тесты, которые выявят регрессию.

## 5. Стандарт верификации

Локально запускайте наиболее релевантные проверки, затем используйте обязательный CI как полный merge gate.

| Уровень доказательства | Что подтверждает | Чего не подтверждает |
|---|---|---|
| Static analysis / type checks | Выбранные свойства исходного кода соответствуют настроенным правилам | Runtime correctness или бизнес-поведение |
| Unit tests | Изолированная логика соответствует проверенным примерам | Интеграцию с реальными зависимостями |
| Integration tests | Выбранные компоненты работают совместно с тестовыми зависимостями | Полный пользовательский процесс или production topology |
| End-to-end tests | Проверенный пользовательский сценарий работает в тестовом окружении | Production capacity, поведение live providers или recovery |
| CI для точного SHA | Настроенные jobs прошли на данной ревизии | Пропущенные jobs, ненастроенные риски или live deployment |
| Deployment smoke test | Выбранные endpoints/workflows отвечают на развёрнутой ревизии | Полную бизнес-приёмку или длительную надёжность |
| Operational verification | Доказательства telemetry, recovery, security и rollback в контролируемом окружении | Другие сайты, версии или непроверенные условия |
| Production acceptance | Утверждённые доказательства для конкретного сайта и релиза | Универсальное regulatory compliance или capacity всего fleet |

Зелёный badge не заменяет результат workflow. Всегда различайте **passed**, **failed**, **skipped**, **not run** и **not applicable**. Привязывайте доказательства к точному commit и окружению.

### Минимальный checklist review

- [ ] Указаны scope, risk, owner и границы rollback/recovery.
- [ ] Авторизация, tenant и patient boundaries обеспечиваются на сервере.
- [ ] Целостность данных, transaction boundaries и idempotency покрыты проверками.
- [ ] Добавлены negative и failure-path tests, где это необходимо.
- [ ] Проверены security и dependency scans; findings не скрываются отключением проверок.
- [ ] Миграции обратно совместимы либо имеют утверждённый migration/rollback plan.
- [ ] Logs, traces и metrics помогают диагностике, не раскрывая секреты и чувствительные данные.
- [ ] Обновлены документация, индексы, ссылки и переводы.
- [ ] CI относится к точному PR head SHA; skipped jobs явно указаны.
- [ ] Demo и Production release paths не смешиваются.

## 6. Безопасность и чувствительные данные

- Никогда не коммитьте credentials, tokens, connection strings, private host inventory, recovery codes или реальные данные пациентов/клиентов.
- Любой раскрытый credential считается скомпрометированным: отзовите или смените его, проверьте scope и историю доступа, оцените Git history, forks, caches и artifacts. Удаление значения из последнего файла не является отзывом.
- Demo accounts должны быть временными, индивидуальными и least-privileged. Данные Demo должны быть синтетическими.
- Не используйте реальные данные пациентов в fixtures, screenshots, logs, issue reports или AI evaluation corpora без явно утверждённой юридической и security-процедуры.
- Не заявляйте HIPAA, GDPR или иное regulatory compliance только на основании архитектурных документов или технических контролей. Требуются оценка юрисдикции, ответственные процессы и доказательства.
- Не отключайте security gates ради зелёного pipeline. Устраняйте findings либо фиксируйте явное ограниченное по времени принятие риска уполномоченным владельцем.

## 6.1 Статус merge governance в GitHub

Read-only проверка действующего repository ruleset от **2026-12-14** подтвердила, что активный `protect-main` (ID `27642567`) распространяется на default branch и требует pull request, разрешения review threads, защиты от удаления и non-fast-forward updates. В текущей конфигурации по-прежнему установлены `required_approving_review_count: 0`, `required_status_checks: []` и `require_code_owner_review: false`; strict freshness для status checks включён, но обязательных contexts нет. Bypass actors не настроены. Следовательно, на момент этой проверки ruleset **не обеспечивает обязательный успешный CI и независимое approval**. Это датированное наблюдение, а не гарантия будущей конфигурации; перед использованием повторите проверку. Исправление остаётся открытым в [Issue #488](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/issues/488).

Следовательно, успешный CI и независимый review остаются обязательными инженерными release criteria, но пока не обеспечиваются наблюдавшейся конфигурацией branch ruleset. Разрыв отслеживается в [Issue #488](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/issues/488). Не заявляйте, что branch защищена обязательными CI/approval, пока effective ruleset не будет изменён и проверен тестовым PR. Сам ruleset — operator-controlled настройка репозитория; эта работа с документацией его не изменяет.

См. [Documentation Governance](./DOCUMENTATION_GOVERNANCE.md), [PHI Read Surface Inventory](./security/PHI_READ_SURFACE_INVENTORY.md), [уведомление безопасности зависимости orjson](./security/ORJSON_SECURITY_ADVISORY.ru.md) и [Production Operations Runbook](./operations/PRODUCTION_OPERATIONS_RUNBOOK.md).

## 7. Release paths по окружениям

### Публичная Demo

1. Выполняйте merge только после успешных обязательных проверок и review.
2. Push в `main` автоматически запускает `.github/workflows/deploy-fastapi-cloud.yml` после прохождения CI, environment и runtime gates workflow. Используйте `workflow_dispatch` из `main` только при необходимости явно запрошенного ручного запуска.
3. Используйте только защищённое окружение `demo-pharmaviyum-erp` и Demo-specific credentials/resources.
4. Убедитесь, что deployed `/version` соответствует ожидаемому SHA и Demo runtime profile.
5. Проверьте `/health`, `/ready`, frontend routes, negative auth paths и защищённые workflows.
6. Изучите logs и зафиксируйте результат. Workflow не применяет Alembic migrations и не запускает отдельные Celery workers.

Каноническая процедура: [FastAPI Cloud Demo deployment](./deployment/FASTAPI_CLOUD.md) и [Demo release runbook](./operations/RELEASE_RUNBOOK.md).

### Pharmacy Edge / Production

Production использует отдельно утверждённые процедуры аптечного сервера и inventory под контролем оператора. Публичная документация и Ansible playbooks описывают automation contract, но не дают разрешения на выполнение изменений на действующем сайте.

Перед Production release необходимы точная утверждённая source revision и immutable artifact identity, site-specific change approval, schema compatibility, отдельные migration credentials, подтверждённый backup/restore, smoke tests, telemetry и явный rollback plan. Никогда не используйте Demo secrets и не запускайте Demo workflow для Production.

Канонические процедуры: [Pharmacy Edge Ansible rollout](./devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.md), [Production Operations Runbook](./operations/PRODUCTION_OPERATIONS_RUNBOOK.md) и [Production/Demo infrastructure baseline](./deployment/PRODUCTION_DEMO_INFRASTRUCTURE_BASELINE.md).

## 8. Operational readiness и incident response

Функция не становится operationally complete только потому, что её код объединён. Готовность зависит от применимых требований:

- семантика health и readiness;
- структурированные privacy-safe logs и distributed traces;
- service-level indicators и service-level objectives;
- владельцы alerts и пути эскалации;
- backup retention и успешные изолированные restore drills;
- процедуры migrations, rollback и data reconciliation;
- поведение при отказе dependency/provider и graceful degradation;
- operator runbooks и incident/change records.

При инциденте приоритетны безопасность и целостность данных: определите окружение и deployed SHA, оцените воздействие, сохраните отредактированные доказательства, остановите небезопасную обработку, примените утверждённую mitigation, проверьте устойчивое бизнес-состояние и зафиксируйте follow-up actions. Не импровизируйте с destructive операциями над БД, Redis, checkpoints или данными пациентов.

Канонические процедуры: [Incident Runbook](./operations/INCIDENT_RUNBOOK.md), [Production Operations Runbook](./operations/PRODUCTION_OPERATIONS_RUNBOOK.md) и [Release Runbook](./operations/RELEASE_RUNBOOK.md).

## 9. Поддержка документации
- Используйте [шаблон инженерного документа](./templates/ENGINEERING_DOCUMENT_TEMPLATE.ru.md) для новых спецификаций, аудитов и руководств; удаляйте неприменимые разделы и сохраняйте различия между статусами и доказательствами.

- Поддерживайте одну каноническую процедуру для каждого operational workflow; ссылайтесь на неё вместо копирования.
- Помечайте каждую возможность как implemented, proposed, planned, historical или not verified.
- В operational records указывайте окружение, revision/date, owner, preconditions, verification и recovery boundary.
- Обновляйте английскую и русскую версии в одном изменении; перевод должен сохранять scope, caveats и maturity labels.
- Проверяйте локальные ссылки и команды относительно целевой ветки.
- Неизменяемые исторические доказательства датируйте; добавляйте новую запись вместо переписывания истории.
- Пересматривайте этот справочник при существенном изменении release topology, архитектурных границ или инженерных gates.

## 10. Канонические ссылки

- [Индекс документации](./README.ru.md)
- [Архитектурное видение](./architecture/pharmaviyum-architecture.ru.md)
- [Architecture Readiness Roadmap](./architecture/architecture-readiness-roadmap.ru.md)
- [Индекс ADR](./adr/README.ru.md)
- [Разработка и тестирование](./guides/DEVELOPMENT_AND_TESTING.ru.md)
- [Руководство по тестированию](./guides/TESTING.ru.md)
- [Engineering Requirements Traceability](./devops/ENGINEERING_REQUIREMENTS_TRACEABILITY.ru.md)
- [Стек технологий и глоссарий](./technology-stack.ru.md)
