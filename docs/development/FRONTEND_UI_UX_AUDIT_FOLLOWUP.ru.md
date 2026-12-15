# Дополнение к аудиту UI/UX frontend

**Дата аудита:** 2026-12-15  
**Базовая ветка:** `main` (исходный код проверен в рамках этого дополнения)  
**Метод:** чтение исходного кода GitHub и анализ предоставленного пользователем скриншота Developer Workspace.  
**Область:** authenticated application shell, навигация, Dashboard, точка входа POS, accessibility landmarks и актуальность frontend-данных.  
**Статус:** только анализ исходного кода. Не выполнялись браузерная проверка, локальная сборка, тесты, axe scan, тестирование screen reader или визуальная проверка на реальных размерах устройств.

Это дополнение расширяет [Frontend Implementation Audit](./FRONTEND_IMPLEMENTATION_AUDIT.md) и [Frontend Route Readiness Audit](./FRONTEND_ROUTE_READINESS_AUDIT.md). Выводы основаны на исходном коде, проверенном на указанную дату. Более ранние утверждения о том, что Dashboard и POS возвращают `null`, устарели для текущего исходного кода: authenticated index уже отображает Dashboard, а маршрут `/pos` использует `PosWorkspace`.

## 1. Подтверждённое текущее состояние

| Область | Подтверждение в исходном коде | Статус по исходникам |
|---|---|---|
| Application shell | `components/layout/authenticated-layout.tsx`, `header.tsx`, `app-sidebar.tsx` | Базовая реализация присутствует |
| Навигация | `components/layout/data/sidebar-data.ts`, `nav-group.tsx` | Реализована; прямой пункт Developer Workspace рассматривается отдельно в PR #541 |
| Dashboard | `routes/_authenticated/index.tsx` → `features/dashboard/index.tsx` → `features/dashboard/api.ts` | Присутствует API-backed реализация |
| POS | `routes/_authenticated/pos.tsx` → `features/pos/workspace.tsx` | Присутствует cash POS workspace |
| Theme | `styles/index.css`, `styles/theme.css`, `components.json` | Есть semantic tokens и основы light/dark theme |
| Skip navigation | `components/skip-to-main.tsx`, `components/layout/main.tsx` | Возможна неработающая цель ссылки; см. F-01 |

## 2. Приоритетные находки

### F-01 — Не подтверждена цель ссылки Skip to Main

**Приоритет:** P1 · **Область:** Accessibility / application shell

Общий компонент `SkipToMain` ссылается на `#content`. Проверенный общий компонент `Main` не объявляет `id="content"`, а поиск по исходникам репозитория не обнаружил другого совпадающего target.

**Влияние:** пользователь клавиатуры может активировать ссылку перехода к основному содержимому, но не попасть в нужную область. Ссылка полезна только при наличии корректной цели и ожидаемом поведении фокуса/навигации.

**Необходимое изменение:** определить одну стабильную и уникальную цель основного содержимого в authenticated layout. Проверить её наличие на каждом authenticated route, видимость ссылки при клавиатурном фокусе и корректное перемещение к содержимому. Одновременно проверить отсутствие вложенных landmark-элементов `main`.

**Проверка:** пройти Dashboard, POS, Developer Workspace и Settings только клавиатурой; проверить accessibility tree и наличие ровно одного основного main landmark на странице.

### F-02 — POS checkout не инвалидирует активный Dashboard query

**Приоритет:** P1 · **Область:** согласованность server state

Активный Dashboard использует query key `['pharmacy-dashboard-summary', selectedPharmacyId, periodDays]` в `features/dashboard/index.tsx`. После успешного checkout POS workspace инвалидирует `['dashboard']` в `features/pos/workspace.tsx`.

**Влияние:** ключ инвалидации не совпадает с ключом Dashboard summary. После успешной продажи показатели Dashboard могут оставаться устаревшими до следующего штатного refetch/staleness cycle.

**Необходимое изменение:** централизовать или согласованно использовать query-key factories для Dashboard и связанных POS-данных. После успешного checkout инвалидировать точные ключи summary для затронутой аптеки. Не инвалидировать произвольные кэши без необходимости.

**Проверка:** добавить детерминированный integration/component test: завершить продажу, проверить invalidation/refetch нужного Dashboard summary query и убедиться, что показатели выручки и продаж обновились данными серверного ответа.

### F-03 — Существуют две реализации POS feature

**Приоритет:** P1 · **Область:** архитектура feature / сопровождаемость

Активный маршрут `routes/_authenticated/pos.tsx` импортирует `PosWorkspace` из `features/pos/workspace.tsx`. Отдельная реализация `Pos` остаётся в `features/pos/index.tsx`. Оба файла содержат пересекающуюся ответственность: поиск товаров, корзина, просмотр партий и checkout, но UI и управление состоянием отличаются.

**Влияние:** будущие исправления могут быть внесены в неактивную реализацию. Различия в поведении и дублирование frontend-логики увеличивают стоимость сопровождения и риск регрессий.

**Необходимое изменение:** выполнить полный поиск ссылок по репозиторию и проверить тесты/imports до решения о владении кодом. Оставить одну каноническую реализацию POS для route. Удалять дубликат только после подтверждения отсутствия потребителей либо документировать чёткую границу, если обе реализации нужны. Бизнес-правила не переносить во frontend: источником истины остаются backend contracts.

**Проверка:** тест ссылок/imports маршрута, component tests POS и cashier E2E для канонической реализации.

### F-04 — Уведомления в Header пока являются статическим placeholder

**Приоритет:** P2 · **Область:** честность UX / операционная полезность

Popover Notifications в Header показывает фиксированное состояние «всё просмотрено / уведомлений нет». В проверенном компоненте Header нет notification query или event subscription.

**Влияние:** иконка колокольчика выглядит как действующая операционная функция, хотя проверенная реализация статична. Пользователь может ожидать реальные уведомления о запасах, сроках годности, заказах или системных событиях.

**Необходимое изменение:** либо подключить документированный notification contract с состояниями loading, unread, empty, error и mark-as-read, либо явно обозначить недоступность функции и не создавать впечатление мониторинга событий в реальном времени. Не придумывать содержимое уведомлений.

**Проверка:** проверить unread/empty/error, клавиатурное взаимодействие, возврат фокуса и объявления для screen reader.

### F-05 — Dashboard предлагает выбор аптеки при согласованном single-pharmacy scope продукта

**Приоритет:** P2 · **Область:** продуктовая информационная архитектура

Dashboard загружает pharmacy context и отображает selector, если API возвращает несколько аптек. Текущее продуктовое направление для первоначального ERP Dashboard — рабочее пространство одной аптеки.

**Влияние:** selector для нескольких аптек добавляет контроль и ветвление состояния, которые могут не соответствовать согласованному UX первого релиза. Это вопрос соответствия продуктовому scope, а не доказательство того, что backend должен отказаться от поддержки нескольких аптек.

**Необходимое изменение:** подтвердить, сохраняется ли single-pharmacy assumption для release scope. Если да, показывать контекст авторизованной аптеки без переключателя, сохранив backend authorization и tenant scoping. Не зашивать pharmacy ID и не ослаблять серверные проверки доступа.

**Проверка:** проверить состояния zero pharmacies, one pharmacy и неожиданного multiple pharmacies. Multiple-pharmacy state должен безопасно обрабатываться или соответствовать явно утверждённому продуктовому правилу.

### F-06 — Responsive CSS присутствует, но responsive behavior не проверен

**Приоритет:** P1 · **Область:** адаптивный UX

Dashboard содержит breakpoints для нижней сетки и metric rings, POS workspace использует responsive grid и wrapping utilities. Это подтверждает намерение сделать интерфейс адаптивным, но не доказывает удобство на смартфонах и планшетах.

**Влияние:** предоставленный скриншот показывает desktop-style Developer Workspace в узком mobile browser viewport. По одному скриншоту нельзя установить корректность mobile navigation, ширины контента, плотности карточек, таблиц, порядка фокуса и диалогов.

**Необходимое изменение:** проверить representative widths: 360, 390, 768, 1024, 1280 и 1440 CSS px, включая zoom/reflow и landscape. При необходимости использовать mobile drawer/collapsed navigation; сохранить доступность критичных POS controls и исключить скрытый horizontal overflow.

**Проверка:** browser screenshots и interaction tests на перечисленных ширинах; проверить клавиатурную навигацию и размеры touch targets.

## 3. Рекомендуемая последовательность исправлений

| Порядок | Работа | Критерий завершения |
|---:|---|---|
| 1 | Исправить и протестировать Skip to Main и структуру main landmarks | Ссылка работает, на каждом authenticated route один основной main landmark |
| 2 | Согласовать POS checkout и Dashboard query invalidation | Проходит детерминированный тест cache invalidation/refetch |
| 3 | Определить одну каноническую POS implementation | Нет необъяснённого дублирования реализаций или импортов |
| 4 | Определить поведение notification placeholder | Честный UX на основе контракта или явное состояние недоступности |
| 5 | Согласовать выбор аптеки с утверждённым single-pharmacy scope | Решение задокументировано, состояния контекста протестированы |
| 6 | Провести responsive и accessibility verification | Сохранены screenshots, keyboard checks и результаты automated scan |

## 4. Ограничения доказательств

- Это не screenshot-capture audit всех маршрутов и взаимодействий.
- Предоставленный скриншот подтверждает только видимое состояние Developer Workspace на этом изображении.
- Анализ исходников не доказывает runtime behavior, backend authorization, API correctness, keyboard focus, screen-reader output, contrast compliance, performance или production readiness.
- В рамках этого дополнения не выполнялись тесты, build, deployment или browser validation.
- Перед реализацией или merge находки необходимо перепроверить на точном PR head.

## 5. Связанные инженерные документы

- [Frontend Engineering Standards](./FRONTEND_ENGINEERING_STANDARDS.md)
- [Frontend Engineering Maturity Model](./FRONTEND_ENGINEERING_MATURITY_MODEL.md)
- [Frontend Route Readiness Audit](./FRONTEND_ROUTE_READINESS_AUDIT.md)
- [Pharmaviyum Design System](../architecture/PHARMAVIYUM_DESIGN_SYSTEM.md)
- [PR #541 — Developer Workspace navigation](https://github.com/Akil-Ibrahim/Pharmaviyum-ERP/pull/541)
