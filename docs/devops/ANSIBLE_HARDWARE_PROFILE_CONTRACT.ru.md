# Контракт аппаратных профилей Ansible

**Статус:** проектный контракт; enforcement аппаратных профилей пока не реализован.  
**Основная политика sizing:** [Production Hardware Sizing](./PRODUCTION_HARDWARE_SIZING.ru.md).  
**Источник требований нагрузки:** [Engineering Benchmark Requirements](./ENGINEERING_BENCHMARK_REQUIREMENTS.ru.md).  
**Базовая модель deployment:** [Pharmacy Edge Ansible Rollout](./PHARMACY_EDGE_ANSIBLE_ROLLOUT.ru.md).

## 1. Назначение

Определить, как Ansible inventory, preflight и deployment roles будут использовать утверждённые аппаратные профили, не придумывая минимальные требования к оборудованию и не ослабляя существующие fleet safety guards.

Это спецификация будущей реализации. Она не утверждает, что текущие playbooks уже собирают аппаратные характеристики, проверяют пороги профилей или запускались на физических аптечных серверах.

## 2. Реестр профилей

Предлагаемая структура версионируемого реестра без секретов:

```text
ansible/
  hardware-profiles/
    profiles.yml
  inventory/
    production/
      hosts.yml
      group_vars/
      host_vars/
```

Реестр содержит идентификатор профиля, deployment role, статус утверждения, ссылку на evidence и перечень обязательных измерений. В нём не должно быть IP-адресов хостов, credentials, данных пациентов или секретов.

Начальные идентификаторы:

| Profile ID | Deployment role | Назначение | Начальный статус |
|---|---|---|---|
| `edge-s-lab` | `edge` | Лабораторная конфигурация одной аптеки | NOT_APPROVED |
| `edge-p-pilot` | `edge` | Пилотная конфигурация одной аптеки | NOT_APPROVED |
| `central-f` | `central` | Центральные сервисы сети до 100 аптек | NOT_APPROVED |
| `ai-m` | `ai` | Инференс Mortarium AI | NOT_APPROVED |
| `qa-v` | `engineering` | Runner-инфраструктура VERIDARIUM | NOT_APPROVED |

Профиль нельзя перевести в APPROVED простым изменением YAML-статуса. Для утверждения требуется benchmark report точной конфигурации hardware/software и evidence согласно политике sizing.

## 3. Контракт inventory

Каждый управляемый хост должен объявлять несекретные metadata:

| Переменная | Значение | Правило |
|---|---|---|
| `deployment_role` | `edge`, `central`, `ai` или `engineering` | Обязательна; должна соответствовать inventory group и playbook |
| `hardware_profile_id` | Идентификатор реестра | Обязателен; точное совпадение с реестром |
| `hardware_profile_revision` | Ревизия профиля | Обязательна для Production |
| `hardware_profile_evidence_ref` | Неизменяемая ссылка на benchmark report/record | Обязательна до Production approval |
| `hardware_profile_status` | Вычисляется из реестра, не из host override | Нельзя позволять хосту самостоятельно утверждать свой профиль |
| `pharmacy_id` / `site_code` | Идентичность аптеки | Обязательны и уникальны только для Edge |
| `storage_data_path` | Путь persistent data | Обязателен для stateful roles |
| `backup_destination_ref` | Несекретная ссылка на защищённое хранилище backup | Обязательна для stateful Production |
| `network_profile_id` | Идентификатор утверждённой network/VPN policy | Обязателен для Production |
| `resource_limits_ref` | Утверждённая политика CPU/RAM/concurrency сервисов | Обязательна для AI и engineering runners; для других ролей — согласно профилю |

Секреты остаются в Ansible Vault или одобренном secret manager. Запрещено хранить пароли, токены, private keys, credentials провайдеров и signed URLs в реестре или обычном inventory.

Пример структуры (не является production host record):

```yaml
all:
  children:
    pharmacy_servers:
      hosts:
        pharmacy-edge-example:
          deployment_role: edge
          hardware_profile_id: edge-p-pilot
          hardware_profile_revision: "0.1"
          pharmacy_id: "<operator-provided-immutable-id>"
          site_code: "<operator-provided-site-code>"
          storage_data_path: /opt/pharmaviyum/data
          network_profile_id: "<approved-network-profile>"
          backup_destination_ref: "<protected-site-backup-reference>"
```

Значения-заполнители намеренно не позволяют выполнить deployment.

## 4. Контракт preflight enforcement

До любого remote connection или изменения хоста должен выполняться controller-side validation:

1. Загрузить реестр профилей из того же commit, что и playbook.
2. Отклонить отсутствующий/неизвестный `hardware_profile_id` и неподдерживаемый `deployment_role`.
3. Отклонить несовпадение роли и профиля (например, Edge с профилем `ai-m`).
4. Запретить Production deployment, если статус профиля не APPROVED.
5. Проверить ревизию профиля и ссылку на evidence.
6. Проверить обязательные inventory metadata для выбранной роли.
7. Проверить уникальность pharmacy/site/Edge identities для Edge и уникальность Central/AI node identities в соответствующих областях.
8. Сохранить architecture ceiling 100, жёсткий active rollout ceiling 10 и staged rollout ceiling (по умолчанию `pilot`: 1; `wave_2`: 3; `wave_3`: 10), immutable image digest, pinned Docker versions, уникальность credentials и all-or-none Edge sync.
9. Работать fail-closed: без localhost fallback, предполагаемого hardware class, default credentials или неявного профиля.
10. Выводить только безопасные metadata; использовать `no_log: true` для задач, которые могут обращаться к credentials.

Preflight проверяет весь intended inventory и выбранную часть deployment. Параметр `--limit` не должен обходить проверки уникальности по полному inventory или active rollout guard.

## 5. Remote hardware attestation

После controller-side checks и до deployment сервисов read-only inspection хоста должна собирать минимум:

- производителя/модель CPU, logical и physical core counts;
- общий и доступный объём RAM;
- модель block devices, ёмкость, filesystem, mount point и свободное место на путях приложения/БД/backup;
- тип storage и измеренные I/O latency/IOPS, если это поддерживает утверждённая процедура;
- NIC, скорость линка и фактическую сетевую доступность/latency до разрешённых endpoints;
- OS distribution/version, kernel, Docker Engine и Compose plugin versions;
- наличие/телеметрию UPS, если этого требует профиль площадки.

Нельзя приравнивать logical CPU к physical cores. Нельзя определять endurance NVMe, RAID-защиту, автономность UPS, sustained IOPS или качество сети только по названию устройства. Для этого нужны достоверные сведения хоста/производителя или отдельные измерения.

Результат attestation сравнивается с точными требованиями утверждённого профиля и сохраняется как timestamped deployment artifact без секретов. Если обязательное свойство нельзя надёжно измерить, оно получает UNKNOWN и блокирует Production approval.

## 6. Enforcement по профилям

- **Edge-S / Edge-P:** локальные API/DB/cache resource envelope, persistent data path, backup path, readiness и offline operation. Edge-P дополнительно требует sustained POS/soak, backup/restore и WAN-outage evidence.
- **Central-F:** sync ingress, connection/backlog limits, DB/observability capacity, HA и recovery. Не разворачивать Central-only services на каждом Edge.
- **AI-M:** точный model artifact hash, runtime, CPU/GPU/VRAM/RAM/disk, context length, concurrency и queue limits. Профиль Edge не подтверждает пригодность AI-сервера.
- **QA-V:** browser worker concurrency, CPU/RAM, artifact storage/retention и network allowlists. Не использовать общий resource pool с POS реальных аптек.

Не вводить CPU/RAM/disk thresholds, пока sizing profile не получил утверждённую спецификацию с evidence.

## 7. Deployment и drift policy

Перед каждым Production deployment:
- проверить реестр профилей и inventory metadata;
- выполнить attestation целевого хоста;
- сравнить hardware/software с утверждённым профилем;
- проверить release digest, secret references, backup health и запас диска;
- записать profile ID/revision, attestation ID, commit SHA, release digest и identity approver.

Блокировать deployment при drift, влияющем на capacity, security, durability или compatibility. Замена hardware, major upgrade OS, замена storage, изменение quantization модели или concurrency policy требуют повторной attestation и, при существенном изменении, нового benchmark.

Ansible не должен автоматически менять host или переписывать approval профиля. Изменения профиля требуют review source и нового evidence.

## 8. Последовательность реализации

1. **Только inventory metadata:** добавить явные role/profile references в lab inventory, не меняя production rollout.
2. **Реестр и controller preflight:** проверить profile identity, совместимость роли, approval и evidence без подключения к хостам.
3. **Read-only attestation:** собирать host facts и сравнивать только свойства с утверждёнными порогами.
4. **Lab enforcement:** доказать pass/fail на изолированной лабораторной инфраструктуре, включая unknown/mismatched profile и недостаток диска/RAM.
5. **Pilot gate:** включать Production enforcement только после измерения и утверждения реального Edge profile.
6. **Fleet expansion:** реализованный этап по умолчанию — `pilot` (1 выбранная Production-аптека); переходить к 2–3 (`wave_2`) и 4–10 (`wave_3`) можно только после review evidence предыдущего этапа. Жёсткий active ceiling остаётся равным 10. Rollout на 20/50/100 аптек требует отдельного reviewed fleet-deployment change.

## 9. Текущий статус реализации

| Возможность | Статус репозитория |
|---|---|
| Architecture ceiling 100 Edge sites | Реализовано в shared fleet guard |
| Жёсткий active rollout ceiling 10 | Реализовано в shared fleet guard |
| Staged rollout ceiling (pilot = 1; wave_2 = 3; wave_3 = 10) | Реализовано в shared fleet guard |
| Проверка уникальности pharmacy ID и site code | Реализовано в shared fleet guard |
| Проверка Docker package version pins | Реализовано |
| Проверка immutable release/image digest | Реализовано |
| Проверка Edge sync identity all-or-none | Реализовано |
| Реестр hardware profiles | NOT IMPLEMENTED |
| Обязательные profile metadata в inventory | NOT IMPLEMENTED |
| Проверка role/profile compatibility | NOT IMPLEMENTED |
| Gate по approved profile/evidence | NOT IMPLEMENTED |
| Remote hardware attestation и drift detection | NOT IMPLEMENTED |
| Profile-specific CPU/RAM/storage/network thresholds | NOT APPROVED — нужен benchmark |

**Вывод по безопасности:** существующий Ansible preflight — полезная основа, но пока это не hardware compliance gate. Нельзя заявлять, что сервер прошёл проверку аппаратного профиля, пока реестр, attestation, сравнение порогов и evidence artifact не реализованы и не проверены на точном release.
