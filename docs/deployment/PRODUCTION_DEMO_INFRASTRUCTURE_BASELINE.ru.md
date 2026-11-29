## Граница инфраструктуры Production и Demo

Это каноническая политика развёртывания Pharmaviyum. Она разделяет публичную демонстрационную среду и Production-развёртывание на аптечном сервере. Описанная целевая конфигурация не является доказательством завершённого deployment.

| Область | Публичная Demo | Production |
|---|---|---|
| Размещение приложения | FastAPI Cloud | Аптечный сервер / Pharmacy Edge; конфигурация и развёртывание через Ansible |
| Выпуск приложения | Автоматически после CI на `main`; дополнительно разрешённый PR `feat/agentic-testing-demo` может развернуть точный head commit в Demo после выхода из Draft и успешного PR CI | Проверенный immutable image/release, развёртываемый утверждённой процедурой Ansible |
| Runtime приложения | FastAPI API и React frontend | Тот же технологический стек приложения, упакованный для runtime аптечного сервера |
| Сервисы данных | Отдельная изолированная Demo PostgreSQL и необходимые Demo cache/worker services | Локальные PostgreSQL и cache/worker services на аптечном сервере согласно утверждённому Compose/Ansible profile |
| Секреты | Только Demo-переменные FastAPI Cloud и secrets защищённого GitHub Environment | Per-site credentials из Ansible Vault или утверждённого secret manager; никогда не хранить в Git |
| Данные | Только синтетические демонстрационные данные | Операционные данные аптеки под соответствующими мерами безопасности, приватности, резервирования и хранения |
| AI profile | Demo-профиль QwenCloud, если настроен | Локальный Ollama — документированная цель; требуются проверка оборудования и приёмка модели |

## Правила deployment и изоляции

- FastAPI Cloud используется исключительно для публичной Demo. Ни одно Production-приложение, БД, миграция или release workflow не должны быть направлены на FastAPI Cloud.
- Предварительный Demo deployment до merge ограничен pull request `feat/agentic-testing-demo` в этом же репозитории. Он запускается только после выхода PR из Draft (и при последующих обновлениях), ожидает core CI и все обязательные Ansible, frontend E2E и environment-guard workflows именно для head SHA PR и использует только GitHub Environment `demo-pharmaviyum-erp`. PR из fork исключены.
- После проверенного слияния изменения в `main` обычный deployment из `main` запускается повторно и проверяет SHA развёрнутого `main`. Это второй Demo rollout, а не Production deployment.
- Demo deployment выполняет только read-only проверку совместимости схемы. Alembic migrations остаются отдельной ручной, явно одобряемой операцией; несовпадение схемы блокирует deployment, а не запускает миграции автоматически.
- Production-приложение развёртывается на аптечном сервере через Ansible. GitHub Actions может проверять код, собирать и публиковать immutable artifacts и тестировать Ansible, но не должен незаметно подключаться по SSH к действующему аптечному серверу или развёртывать там релиз.
- Demo и Production обязаны иметь отдельные экземпляры БД, credentials, cache endpoints/namespaces, signing keys, API credentials и runtime-конфигурацию. Demo никогда не подключается к Production аптечному серверу или Production data store.
- В Demo допускаются только синтетические данные. Запрещено помещать туда реальные сведения о пациентах, рецептах, клиентах, аптечных транзакциях или конфиденциальную бизнес-информацию.
- Аптечный сервер является локальной операционной границей своей аптеки. POS, inventory и другие разрешённые детерминированные процессы не должны зависеть от FastAPI Cloud или WAN для завершения локальных транзакций.
- Ansible отвечает за конфигурацию инфраструктуры и оркестрацию релизов; он не реализует аптечную бизнес-логику и не синхронизирует бизнес-транзакции.
- Production secrets и реальные inventory/host details должны оставаться в защищённых operator-controlled inventory и secret-management системах. Публичные примеры должны содержать placeholders.
- Нельзя объявлять Production rollout завершённым только потому, что существуют playbooks, inventories или CI checks. Отдельно фиксируются результаты lab/pilot, readiness, backup/restore, rollback и приёмки площадки.
- Не используйте выведенную из эксплуатации инфраструктуру Render как действующую зависимость.

## Политика версий и проверки

Версии приложения и сервисов должны быть зафиксированы в dependency lockfiles, container definitions и Ansible variables соответствующего deployment profile. Версии PostgreSQL, pgvector, Redis/Valkey, Python, Docker Engine и Compose необходимо сверять с фактическим runtime, прежде чем указывать их как развёрнутые. Целевая совместимость не равна наблюдаемой версии сервера. **Текущий пробел Ansible:** Compose template аптечного сервера пока использует изменяемые image tags `pgvector/pgvector:pg16` и `valkey/valkey:8-alpine`; до live Production rollout все runtime images необходимо заменить на проверенные immutable digests и зафиксировать точные версии.

**Дополнительный пробел воспроизводимости сборки:** `Dockerfile` приложения всё ещё использует base images по изменяемым tags (`python:3.15.0-slim` и `oven/bun:1.4.4`), а не по immutable image digests. Кроме того, `pip`, `setuptools` и `wheel` обновляются без точных pins, а OS packages устанавливаются из изменяемого состояния apt repository. Финальный GHCR application image развёртывается по digest, поэтому опубликованный artifact неизменяем; это не делает будущую повторную сборку побайтно воспроизводимой. До заявления о hermetic/reproducible builds необходимо зафиксировать проверенные base-image digests, версии build tools и источники/версии OS packages, а также сохранять SBOM/provenance. CI service images и GitHub Actions references следует проверять по той же supply-chain pinning policy. CI сейчас запускает integration tests на `redis:8.8.4-alpine`, тогда как Production pharmacy-server Compose profile использует `valkey/valkey:8-alpine`. Совместимость Redis protocol ожидается, но сама по себе не подтверждает работу именно целевого Valkey runtime; до приёмки Production площадки добавьте Valkey integration job или зафиксируйте утверждённый compatibility test.

Смена major-версии PostgreSQL требует утверждённого плана backup, проверки совместимости, миграции, тестового восстановления, maintenance window и rollback. Нельзя подключать существующий data volume к другой major-версии PostgreSQL.

См. [руководство Demo FastAPI Cloud](FASTAPI_CLOUD.ru.md), [план Ansible rollout Pharmacy Edge](../devops/PHARMACY_EDGE_ANSIBLE_ROLLOUT.ru.md), [руководство Ansible](../devops/ANSIBLE_PHARMACY_EDGE_GUIDE.ru.md) и [Production operations runbook](../operations/PRODUCTION_OPERATIONS_RUNBOOK.ru.md).

## Подтверждённый Demo release — 2026-11-29

Изменения VERIDARIUM Developer Workspace и вложенной QA-навигации слиты через [PR #455](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/pull/455). Merge commit: `a9c8dd020f141643337496057f3637cf5466f7d7`; проверенный head commit PR: `bf4e949cfa9c503245d669627ea24858032795b6`. На момент проверки merge commit являлся текущим tip ветки `main`.

Post-merge Demo deployment успешно завершился в [GitHub Actions run #46204239684](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/actions/runs/46204239684). Workflow подтвердил активацию нового runtime и успешное прохождение read-only smoke checks: liveness `/health`, проверки исходного commit/runtime и Demo-конфигурации через `/version`, readiness `/ready` (PostgreSQL, Redis и AI initialized), SPA entrypoints для `/settings/appearance` и `/system-status`, обработка неверных credentials (HTTP 401) и защита POS search без авторизации (HTTP 401). Smoke run не создавал и не изменял Demo users, sales, inventory или catalog data.

**Граница приёмки:** это подтверждение успешного Demo deployment, а не Production. Проверка authentication покрывает только negative path с неверными credentials; она не доказывает успешный вход с действующей учётной записью и не закрывает ранее наблюдавшуюся ошибку Admin Sign In HTTP 500. Проверка входа с валидной учётной записью и walkthrough авторизованной Developer/QA-навигации остаются открытыми. Production deployment и rollout на аптечные серверы не выполнялись.
