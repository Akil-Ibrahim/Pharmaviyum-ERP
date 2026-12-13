# Runbook релиза Demo в FastAPI Cloud

## Область действия

FastAPI Cloud размещает только публичную Demo Pharmaviyum. GitHub Actions выполняет CI; push в `main` автоматически запускает `.github/workflows/deploy-fastapi-cloud.yml` для изолированного приложения Demo. Дополнительно существует строго ограниченный pre-merge путь: он допускает deployment точного head SHA только для pull request из этого же репозитория с веткой `feat/agentic-testing-demo`, после перевода PR в состояние ready for review. Workflow не принимает Draft PR, запускается для событий `ready_for_review` и `synchronize`, проверяет настроенные CI/Ansible/frontend E2E/environment-guard gates именно для head SHA и направляет deployment только в `demo-pharmaviyum-erp`. Произвольные ветки и PR из fork не допускаются. `workflow_dispatch` доступен только из `main` для явно запрошенного ручного Demo deployment. Production использует тот же технологический стек приложения и развёртывается на аптечном сервере через Ansible. Исходный код Production-реализации и release artifacts закрыты по NDA и создаются контролируемым Production release pipeline. Публичные Ansible playbooks определяют deployment automation; реальные Production inventory, per-site secrets, host access и approvals остаются под контролем оператора и не хранятся в Git.

Этот runbook описывает workflow Demo и не утверждает, что deployment уже завершился успешно или что Production readiness подтверждена.

## Предварительные условия развёртывания Demo

- Создано отдельное приложение Demo в FastAPI Cloud и связано с этим репозиторием.
- В защищённом GitHub Actions environment demo-pharmaviyum-erp настроены FASTAPI_CLOUD_DEMO_TOKEN и FASTAPI_CLOUD_DEMO_APP_ID.
- DEMO_DATABASE_URL указывает только на изолированную Demo БД.
- Переменные приложения Demo настроены согласно [руководству FastAPI Cloud Demo](../deployment/FASTAPI_CLOUD.ru.md).
- Для Demo отдельно provisioned PostgreSQL с pgvector и managed Redis.
- В Demo используются только синтетические данные.

## Процесс релиза Demo

1. Создайте pull request в `main`. Обычные PR CI и review применяются ко всем изменениям.
2. **Необязательный pre-merge Demo deployment:** допускается только для PR из этого же репозитория с head branch строго `feat/agentic-testing-demo`. Переведите PR из Draft в ready for review; workflow запускается при `ready_for_review` и последующих `synchronize`, проверяет настроенные CI, Ansible, frontend E2E и environment-guard gates для точного head SHA и развёртывает только в `demo-pharmaviyum-erp`. Другие ветки и PR из fork не допускаются.
3. Выполняйте merge только после прохождения обязательных PR-проверок и review.
4. После merge контролируйте автоматически запускаемый Demo deployment из `main`; это отдельный rollout, который проверяет revision `main`. Используйте `workflow_dispatch` из `main` только для явно запрошенного ручного Demo deployment с утверждённым change reference.
5. Пройдите approval Demo environment, если он настроен.
6. Проверьте deployment status и logs.
7. Проверьте `/version`, `/health`, `/ready`, негативный сценарий авторизации, frontend routes и защиту POS.

Отправка deployment-команды не означает успешный rollout. Workflow должен подтвердить точный commit SHA и staging runtime profile, используемый Demo.

## Безопасность Demo БД

Публичный workflow deployment Demo выполняет read-only проверку совместимости схемы и не запускает Alembic migrations. Изменение схемы Demo требует отдельной утверждённой операции, backup/restore evidence и post-migration validation. Никогда не используйте Production credentials или данные в Demo.

## Ограничения runtime, которые необходимо учитывать

- Native FastAPI Cloud deployment автоматически не устанавливает исполняемый файл Tesseract и OCR language packs из Dockerfile.
- Celery/background jobs требуют отдельного worker process и не запускаются web deployment workflow.
- PostgreSQL/pgvector и Redis-compatible infrastructure provisioned отдельно от web application.
- Перед каждым релизом Demo сверяйте имена environment variables с активными application settings.

## Граница Production deployment

Этот runbook и его GitHub Actions workflow относятся только к публичной Demo; они не развёртывают, не мигрируют и не администрируют Production. Релизы Production-приложения выполняются через проверенные Ansible playbooks этого репозитория. Реальные Production inventory, host access, per-site credentials, approvals миграций и разрешения на выполнение операций на конкретных площадках остаются закрытыми и под контролем оператора. См. [план Ansible rollout Pharmacy Edge](../devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.ru.md) и [руководство Ansible](../devops/ANSIBLE_PHARMACY_EDGE_GUIDE.ru.md).
