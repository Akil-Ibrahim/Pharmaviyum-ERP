# Pharmaviyum — аптечная ERP-система

<p align="center">
  <img src="assets/pharmaviyum.png" alt="Pharmaviyum Pharmacy ERP" width="100%">
</p>

![Python](https://img.shields.io/badge/Python-3.15.0-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-0.168.0-009688)
![React](https://img.shields.io/badge/React-19.3.1-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6)
![Vite](https://img.shields.io/badge/Vite-8.x-646CFF)

[English](README.md) · [Русский](README.ru.md)

Pharmaviyum — специализированная ERP-платформа для аптек с интегрированными CRM-возможностями, объединяющая POS, отпуск лекарственных средств, управление запасами, закупки, справочник товаров и основные аптечные процессы.

## Экосистема продуктов

- **Pharmaviyum ERP** — основная платформа для управления аптечными операциями.
- **Mortarium AI** — интегрированные AI-возможности для фармацевтов и аптечных процессов. Система помогает принимать решения, но не разрешает отпуск лекарств и не заменяет профессиональную оценку специалиста.
- **VERIDARIUM** — отдельная платформа Quality Engineering и Agentic Testing для проверки качества ПО, включая Pharmaviyum и его AI-сценарии.
- **ESSENTYS** — корпоративная платформа рабочих мест Pharmaviyum для аптечной инфраструктуры на базе Debian. Её целевые возможности включают стандартизацию, развёртывание, конфигурирование, защиту и управление жизненным циклом рабочих мест. Текущие bootstrap Debian/QEMU и профиль рабочего места остаются экспериментальными и требуют валидации; общая автоматизация Ansible является целевым механизмом применения и поддержки конфигурации. Совместимость с Windows — обязательная цель; Android предназначен для мобильных POS и терминалов, другие Linux-дистрибутивы поддерживаются выборочно для серверных и терминальных сред. См. [архитектуру](essentys-os/ARCHITECTURE.ru.md).

Границы и взаимосвязи продуктов описаны в [обзоре экосистемы](docs/PRODUCT_ECOSYSTEM_OVERVIEW.ru.md).

## С чего начать

- **Хотите запустить Pharmaviyum на своём компьютере?** Перейдите к разделу [Быстрый запуск](#быстрый-запуск).
- **Хотите разобраться в устройстве системы?** Начните с раздела [Архитектура в общих чертах](#архитектура-в-общих-чертах) и [описания архитектуры](docs/architecture/pharmaviyum-architecture.ru.md).
- **Хотите внести изменения в код?** Используйте [руководство по разработке и тестированию](docs/guides/DEVELOPMENT_AND_TESTING.md) и [Инженерный справочник](docs/ENGINEERING_HANDBOOK.ru.md).
- **Хотите развернуть или сопровождать систему?** Следуйте [инструкции по развёртыванию Demo](docs/deployment/FASTAPI_CLOUD.ru.md) или [инструкции по эксплуатации Production](docs/operations/PRODUCTION_OPERATIONS_RUNBOOK.ru.md). Это разные среды с отдельными процедурами.

## Основные возможности

- Аптечные процессы: пациенты, рецепты, отпуск, POS и аудит операций.
- Управление запасами: товары, серии, FEFO, контроль сроков годности и движения остатков.
- Закупки: поставщики, заказы, приёмка товаров и пополнение запасов.
- Направление Pharmacy Edge: локальная работа аптечной площадки и контролируемая синхронизация с Central; автономность зависит от конкретного процесса и политики.
- Mortarium AI: RAG, ответы с опорой на источники и контролируемая интеграция инструментов.

Степень готовности возможностей различается. Документация отделяет реализованное поведение от предлагаемой архитектуры и целей валидации. Описание функции само по себе не является доказательством её production readiness.

## Архитектура в общих чертах

```text
React + TypeScript + Vite
          |
          v
      FastAPI API
          |
   +------+------+----------------+
   |             |                |
   v             v                v
PostgreSQL    Redis          Mortarium AI
 + pgvector   / state        LangGraph / RAG
   |
   v
Фоновые обработчики
```

Точка входа backend-приложения: `src.pharmaviyum.main:app`. Архитектурная документация описывает ответственность компонентов, границы доверия, владение данными и модель Central/Edge.

- [Архитектурное видение](docs/architecture/pharmaviyum-architecture.ru.md)
- [Руководство по структуре репозитория](docs/architecture/repository-structure.ru.md)
- [Технологический стек и глоссарий](docs/technology-stack.ru.md)
- [Стратегия FastAPI (ADR-0009)](docs/adr/ADR-0009-fastapi-primary-backend.ru.md)

## Стратегия backend

FastAPI — основа API-first backend Pharmaviyum ERP и контролируемой интеграции Mortarium AI. Модернизация выполняется постепенно: Pharmaviyum расширяет собственные возможности и сосуществует с действующей средой Скарб/1С через интеграции, явное владение данными, синхронизацию и сверку. Подробности: [ADR-0009](docs/adr/ADR-0009-fastapi-primary-backend.ru.md).

## Быстрый запуск

Docker Compose предназначен только для локальной разработки. Это не Production-развёртывание.

### Требования

- Git
- Docker Engine и Docker Compose v2
- Для нативной разработки: CPython 3.15.0, [uv](https://docs.astral.sh/uv/) и [Bun](https://bun.sh/)

### Запуск локального стека

```bash
git clone https://github.com/Akil-Ibrahim/Pharmaviyum-ERP.git
cd Pharmaviyum-ERP
cp .env.example .env
docker compose up --build -d
docker compose ps
```

Перед запуском проверьте `.env`. Используйте только локальные сервисы разработки и синтетические данные. Запрещено подключать Compose к базам данных, Redis, credentials или данным пациентов из Demo и Production.

Локальные адреса:

- API-документация: http://localhost:8000/docs
- OpenAPI schema: http://localhost:8000/openapi.json
- Mailpit: http://localhost:8025
- Jaeger: http://localhost:16686

Полезные команды:

```bash
docker compose logs -f api
docker compose down
```

Команда `docker compose down` сохраняет именованные volumes. Используйте `docker compose down -v` только если намеренно удаляете локальные постоянные данные.

## Нативная разработка

Полный перечень переменных окружения и инструкции по устранению неполадок приведены в [руководстве по настройке окружения](docs/guides/ENVIRONMENT_SETUP.md).

Backend:

```bash
uv sync --frozen
uv run alembic upgrade head
uv run uvicorn src.pharmaviyum.main:app --reload --port 8000
```

Frontend:

```bash
cd frontend/shadcn-admin
bun install --frozen-lockfile
bun run dev
```

Запускайте миграции только против предназначенной для этого локальной или тестовой базы данных. Не копируйте Production credentials в среду разработки.

## Проверки качества

Backend:

```bash
uv run ruff check .
uv run black --check .
uv run isort --check-only .
uv run mypy --explicit-package-bases src
uv run pytest
```

Frontend:

```bash
cd frontend/shadcn-admin
bun run lint
bun run test
bun run test:e2e
bun run build
```

Область тестирования, CI gates и процедуры оценки описаны в [справочнике по разработке и тестированию](docs/guides/DEVELOPMENT_AND_TESTING.md) и [руководстве по тестированию](docs/guides/TESTING.md). Зависимости для RAG evaluation изолированы в Python dependency group `eval` и не входят в production runtime.

## Инженерный жизненный цикл и доказательства релиза

Для нетривиальных изменений следуйте [Инженерному справочнику](docs/ENGINEERING_HANDBOOK.ru.md): определите область изменений и инварианты, выберите минимальное безопасное решение, обновите связанную документацию и проверьте доказательства для точного commit.

```text
Изменение / Pull Request
        |
        v
Обязательные CI gates
(static analysis, architecture contracts, tests,
security и применимые AI / frontend checks)
        |
        v
Review и merge в main
        |
        v
Gated workflow FastAPI Cloud Demo
        |
        v
Проверка после релиза
(version, health, критические процессы, telemetry)
```

Production использует отдельный путь релиза: утверждённую процедуру Pharmacy Edge / Ansible и inventory под контролем оператора. Успешный CI подтверждает только прохождение настроенных проверок для конкретной ревизии. Пропущенные проверки, реальное развёртывание, приёмка площадки и Production readiness оцениваются отдельно.

См. [Инженерный справочник](docs/ENGINEERING_HANDBOOK.ru.md), [runbook развёртывания Demo](docs/deployment/FASTAPI_CLOUD.ru.md), [runbook эксплуатации Production](docs/operations/PRODUCTION_OPERATIONS_RUNBOOK.ru.md) и [Release runbook](docs/operations/RELEASE_RUNBOOK.md).

## Demo и развёртывание

- **Публичная Demo:** https://pharmaviyum-erp.fastapicloud.dev
- **Статус Demo:** https://pharmaviyum-erp.fastapicloud.dev/system-status

Доступ к Demo не публикуется в репозитории. Запросите временную авторизованную учётную запись у владельца проекта. Demo должна использовать только синтетические данные. Не вводите реальные данные пациентов, рецептов, клиентов или конфиденциальную информацию аптеки.

**Разделение окружений:**
- FastAPI Cloud используется только для публичной Demo.
- Production-релизы приложения используют подход развёртывания через Ansible на сервере аптеки.
- Локальный Compose, CI, Demo и Production — отдельные окружения. Не переносите между ними credentials и данные.

Подробнее: [руководство FastAPI Cloud Demo](docs/deployment/FASTAPI_CLOUD.md), [Production operations runbook](docs/operations/PRODUCTION_OPERATIONS_RUNBOOK.md) и [Release runbook](docs/operations/RELEASE_RUNBOOK.md). Публичная документация не содержит Production host inventory, credentials площадок и разрешений на выполнение операций.

## Документация

[Индекс документации](docs/README.ru.md) — основная точка входа в подробную инженерную документацию.

| Тема | Документация |
|---|---|
| Инженерные стандарты и жизненный цикл изменений | [Инженерный справочник](docs/ENGINEERING_HANDBOOK.ru.md) |
| Архитектура и границы репозитория | [Архитектурная документация](docs/architecture/) |
| Аптечные процессы и доменные правила | [Спецификации процессов](docs/workflows/) |
| AI, RAG и Mortarium | [Документация AI](docs/ai/) |
| Окружение и разработка | [Настройка окружения](docs/guides/ENVIRONMENT_SETUP.md) · [Разработка и тестирование](docs/guides/DEVELOPMENT_AND_TESTING.ru.md) |
| Безопасность | [Документация по безопасности](docs/security/) |
| Эксплуатация и релизы | [Операционная документация](docs/operations/) |

## Статус проекта и безопасность данных

Pharmaviyum находится в активной разработке. Публичный репозиторий и Demo предназначены для технической оценки и демонстрации; они не доказывают, что каждая описанная возможность готова к Production или соответствует требованиям конкретной юрисдикции.

В средах разработки и Demo используйте только синтетические данные. Защищайте секреты, сведения о пациентах и операционные credentials. Сообщайте об уязвимостях владельцу проекта приватным способом; не публикуйте детали эксплуатируемых уязвимостей в открытых Issues.

## Интеллектуальная собственность

© 2026 Pharmaviyum. Все права защищены.

Репозиторий открыт для просмотра в целях технической оценки. Право на воспроизведение, распространение, модификацию или коммерческое использование материалов не предоставляется, если иное прямо не указано в отдельной лицензии или письменном разрешении. Production-реализация и конфиденциальные материалы регулируются отдельными соглашениями, включая применимые обязательства о неразглашении.
