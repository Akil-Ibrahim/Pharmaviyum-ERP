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
- Зависимости аутентификации в `src/pharmaviyum/modules/auth/`, включая `CurrentUser`, `CurrentSuperuser` и механизмы проверки членства в аптеке.
- Модель журнала аудита `src/pharmaviyum/models/audit_log.py`.
- Frontend React 19 / TypeScript / Vite в `frontend/shadcn-admin/`, с TanStack Router, TanStack Query, UI-компонентами shadcn-типа, таблицами, графиками и browser tests.

Текущий frontend package содержит зависимости Clerk и маршруты Clerk. Это не означает, что Clerk утверждён как провайдер идентификации ESSENTYS. Не включать и не настраивать второй провайдер идентификации путём копирования настроек шаблона. До реализации защищённых экранов ESSENTYS адаптер аутентификации UI должен быть согласован с существующим FastAPI authentication/session contract.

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

- `GET /api/v1/essentys/sites`
- `GET /api/v1/essentys/sites/{site_id}/nodes`
- `GET /api/v1/essentys/operations/{operation_id}` — только если уже существует источник данных об операциях; иначе отложить.

Не имитировать состояние узлов. Различать наблюдаемое состояние, время последнего контакта, источник данных и устаревшее/неизвестное состояние. Отсутствие heartbeat не означает исправность.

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
