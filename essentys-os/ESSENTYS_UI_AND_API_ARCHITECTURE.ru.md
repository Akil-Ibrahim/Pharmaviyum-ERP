# Архитектура UI и Management API ESSENTYS

- **Статус:** предлагаемое архитектурное решение; реализация не заявляется.
- **Область:** операторский интерфейс управления ESSENTYS и его API.
- **Репозиторий:** монорепозиторий Pharmaviyum-ERP.
- **Связанные документы:** [Архитектура управляющего слоя](MANAGEMENT_LAYER_ARCHITECTURE.ru.md), [Архитектура ESSENTYS](ARCHITECTURE.ru.md).

## 1. Решение

Развивать ESSENTYS как самостоятельный пользовательский продукт внутри существующего репозитория и прикладной платформы Pharmaviyum. Переиспользовать существующие frontend-основы React, TypeScript, Vite, TanStack и shadcn/ui, а backend реализовать как ограниченный модуль существующего FastAPI-приложения.

На начальном этапе не вводить Django, второе FastAPI-приложение, вторую базу данных, вторую ORM/систему миграций или новый движок автоматизации.

Fork Full Stack FastAPI Template использовать как reference implementation и источник инженерных паттернов, но не копировать целиком в репозиторий ERP.

## 2. Проверенные наблюдения по репозиторию

В текущем репозитории обнаружены:

- Точка входа FastAPI: `src/pharmaviyum/main.py`.
- Версионирование API и агрегация роутеров: `src/pharmaviyum/api/v1/`.
- SQLAlchemy-модели и существующая инфраструктура миграций Alembic.
- Модели аптек и пользователей, включая `Pharmacy`, `User` и `PharmacyMembership`.
- Существующий реестр `PharmacyEdgeNode` в `src/pharmaviyum/models/sync.py`: область аптечной привязки, уникальная идентичность узла, отображаемое имя, hash учётных данных, состояние активности/отзыва и `last_seen_at`.
- Существующие endpoints регистрации и отзыва Edge-узлов под `/api/v1/sync/edge-nodes`; сейчас они защищены `CurrentSuperuser`. Приём Edge-событий обновляет `last_seen_at` после аутентификации узла.
- Зависимости аутентификации в `src/pharmaviyum/modules/auth/`, включая `CurrentUser`, `CurrentSuperuser` и механизмы проверки членства в аптеке.
- Модель журнала аудита `src/pharmaviyum/models/audit_log.py`.
- Frontend React 19 / TypeScript / Vite в `frontend/shadcn-admin/`, с TanStack Router, TanStack Query, UI-компонентами shadcn-типа, таблицами, графиками и browser tests.

Существующая `PharmacyEdgeNode` — реальная модель регистрации узлов; её необходимо оценить и переиспользовать для инвентаризации Pharmacy Edge. Не создавать дублирующую универсальную таблицу узлов, пока не установлено, что ESSENTYS нужны возможности, которых в этой модели нет. Сейчас её смысл ограничен зарегистрированной установкой Pharmacy Edge; нельзя автоматически считать её полным реестром всех Debian-серверов, рабочих станций или произвольных инфраструктурных хостов.

Текущая среда Alembic импортирует `src.pharmaviyum.models` и использует каноническую `Base.metadata`. Новые ORM-модели должны регистрироваться через существующий metadata path и следовать действующему процессу миграций.
- Зависимости аутентификации в `src/pharmaviyum/modules/auth/`, включая `CurrentUser`, `CurrentSuperuser` и механизмы проверки членства в аптеке.
- Модель журнала аудита `src/pharmaviyum/models/audit_log.py`.
- Frontend React 19 / TypeScript / Vite в `frontend/shadcn-admin/`, с TanStack Router, TanStack Query, UI-компонентами shadcn-типа, таблицами, графиками и browser tests.

Текущий frontend package содержит зависимость Clerk. Это не доказывает, что Clerk настроен или утверждён как провайдер идентификации ESSENTYS. Не включать второй провайдер идентификации путём копирования настроек шаблона.

В backend сейчас присутствуют пересекающиеся семейства authentication routes:
- `/api/v1/auth/token` и `/api/v1/auth/me` используют `src/pharmaviyum/core/oauth2.py` и `API_SECRET_KEY`; общая dependency `CurrentUser` также проверяет access tokens этим decoder.
- Modular auth router подключается под `/api/v1` и предоставляет `/api/v1/auth/login/access-token`, refresh и logout. Его token helpers в `src/pharmaviyum/core/security.py` используют `SECRET_KEY` и `ALGORITHM`.

Это разные пути выпуска токенов; они могут быть несовместимы, если signing configuration различается. До реализации ESSENTYS login/session adapter необходимо проверить настроенные secrets и algorithms в каждом окружении, добавить compatibility test, доказывающий, какой issuer принимается `CurrentUser`, и определить один канонический login/refresh flow. Для начального read-only ESSENTYS API переиспользовать существующие dependencies `CurrentUser`/`CurrentSuperuser` и не вводить новый формат токенов. Не менять молча существующую ERP-аутентификацию в рамках работ ESSENTYS.

В репозитории также существует отдельный `frontend/package.json`. До добавления новой точки входа ESSENTYS необходимо подтвердить, какой frontend является владельцем текущей сборки и deployment packaging. Не создавать третью frontend toolchain.

## 3. Решение по frontend

Использовать существующее приложение `frontend/shadcn-admin/` как начальную UI-основу после подтверждения его текущей роли в сборке и развёртывании.

- React + TypeScript + Vite.
- TanStack Router для маршрутизации.
- TanStack Query для server state, инвалидации кеша и опроса состояния операций.
- Существующие shadcn/ui-компоненты и Tailwind.
- Lucide и имеющиеся библиотеки таблиц/графиков там, где они подходят.
- Генерируемый API-клиент на основе FastAPI OpenAPI; не поддерживать вручную дублирующие типы запросов и ответов.

ESSENTYS должен иметь отдельную продуктовую оболочку и namespace маршрутов. Общие компоненты дизайн-системы можно переиспользовать, но экраны ESSENTYS, разрешения и доступ к данным должны быть отделены от аптечных бизнес-процессов.

В UI запрещено размещать Ansible credentials, SSH keys, Vault passwords, registry credentials или пароли баз данных.

## 4. Решение по backend

Добавить ESSENTYS router/module в существующее FastAPI-приложение, следуя текущим соглашениям версионирования API и dependency injection. Предлагаемый namespace: `/api/v1/essentys`.

Разделить обязанности:

- **API/router:** HTTP-контракт, authentication dependencies, валидация и response models.
- **Application services:** use cases с проверкой прав и orchestration contracts.
- **Repositories:** persistence и запросы с ограничением области доступа.
- **Schemas:** Pydantic request/response models.
- **Integration adapters:** будущие клиенты защищённого runner и API VERIDARIUM.

Обработчики маршрутов не должны выполнять SSH, shell-команды, принимать произвольные playbook paths или формировать произвольный Ansible inventory.

## 5. Идентификация, tenant scope и авторизация

Переиспользовать существующую каноническую идентичность пользователя и authentication dependencies. Не создавать вторую таблицу пользователей или отдельную систему входа.

Важное различие: членство в аптеке не означает право администрировать инфраструктуру. Пользователь ERP, имеющий доступ к бизнес-данным аптеки, не получает автоматически права регистрировать узлы, просматривать инфраструктурные credentials или развёртывать ПО.

До реализации любой операции ESSENTYS с изменением состояния необходимо:

1. Определить явные ESSENTYS capabilities и соответствие ролей разрешениям.
2. Определить site/node scope и проверять его на сервере при каждом запросе.
3. Разделить read-only доступ к inventory, deployment, approval и cancellation permissions.
4. Требовать усиленную аутентификацию и явное подтверждение для операций, влияющих на Production.
5. Добавить negative tests на межсайтовый доступ, повышение привилегий и неутверждённое развёртывание.

Не использовать глобальный флаг superuser как единственную политику авторизации Production deployment. Сохранить существующую модель членства в аптеке для границ аптечных tenant, добавляя только минимальную инфраструктурную модель разрешений, обоснованную проверенными требованиями.

## 6. Данные и аудит

Переиспользовать существующие PostgreSQL, SQLAlchemy и Alembic. Не добавлять SQLModel рядом с SQLAlchemy.

До создания таблиц ESSENTYS проверить регистрацию metadata, владение моделями и соглашения миграций. Предлагаемые сущности managed sites, nodes, deployment requests, operations и operation events создавать только если существующая каноническая модель не представляет нужную концепцию.

Существующая модель audit log — возможная точка интеграции, но её схему, retention и гарантии целостности необходимо проверить, прежде чем считать её достаточной для аудита инфраструктурных изменений. Записи deployment должны содержать actor, разрешённую область, approval/change reference, неизменяемые версии релиза и playbook, execution identity, timestamps и итог. Секреты записывать запрещено.

## 7. Начальная область API

Первая поставка — read-only, без побочных эффектов для инфраструктуры:

- `GET /api/v1/essentys/sites` — возвращает доступные пользователю записи `Pharmacy` как аптечные площадки ESSENTYS; отдельная сущность Site на этом этапе не создаётся.
- `GET /api/v1/essentys/sites/{pharmacy_id}/nodes` — читает записи `PharmacyEdgeNode`, ограниченные указанной аптекой.

Контракт ответа должен явно называть источник и тип узла. `last_seen_at` — время последнего принятого Edge-события, а не доказательство текущего состояния ОС, доступности сервера или исправности ERP. При отсутствии данных состояние должно быть `unknown`; при превышении согласованного порога свежести — `stale`. Не вычислять `healthy` только из факта регистрации или активности учётной записи.

Текущие endpoints регистрации и отзыва Edge-узлов не заменять и не дублировать. Их использование в ESSENTYS UI требует отдельного permission contract; сейчас они защищены глобальным `CurrentSuperuser`. Существующее членство в аптеке само по себе не даёт права администрировать инфраструктуру.

До появления отдельной модели ESSENTYS capabilities безопасный первый доступ к инфраструктурному inventory следует ограничить явно назначенными администраторами. Нельзя молча трактовать `PharmacyMembership` или `is_superuser` как полноценную будущую RBAC-модель ESSENTYS. Отдельно спроектировать capability-based authorization и site scope до расширения круга операторов.

Операции и deployment status не включать в read-only API, пока нет авторитетного источника этих данных.

Первый изменяющий состояние контракт — deployment requests — относится к следующему этапу. Его нельзя публиковать до реализации авторизации, неизменяемой семантики запроса, idempotency, аудита, защищённого runner и критериев lab acceptance.

## 8. Последовательность реализации и критерии выхода

1. **UI shell и read-only API:** проверки доступа на уровне маршрутов, тесты scoped queries, обработка stale/unknown status, отсутствие побочных эффектов.
2. **Жизненный цикл inventory:** модель доверенной регистрации узлов, identity и revocation, тесты site-scoped authorization.
3. **Deployment request и audit:** неизменяемая ссылка на релиз, idempotency, контракт подтверждения и проверка аудита.
4. **Защищённое Ansible execution:** изолированный runner, credentials с минимальными правами, allowlisted playbooks/inventory, очистка логов от секретов, readiness и recovery evidence.
5. **Интеграция VERIDARIUM:** версионированный API-контракт, ограничение non-production целей, независимый verdict и ссылки на evidence.
6. **Production controls:** staged rollout, явное подтверждение человеком, rollback/recovery drills и эксплуатационное утверждение.

Каждый этап требует целевых backend, API authorization, frontend и integration tests. Это архитектурное решение не предусматривает Production execution.

## 9. Явно исключено из объёма

- Django или второй backend framework.
- Полное копирование Full Stack FastAPI Template.
- Дублирующий identity provider или модель пользователей.
- SQLModel рядом с существующим SQLAlchemy.
- Прямой SSH или произвольный shell из web/API процесса.
- Инфраструктурные секреты в браузере.
- Deployment action в первом read-only этапе.
- Утверждение, что ESSENTYS UI, inventory API, runner bridge или сервисная интеграция VERIDARIUM уже реализованы.
