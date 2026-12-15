# Документация по AI Engineering

[English](README.md) · **Русский**

Раздел описывает Mortarium AI и инженерную систему LLM/RAG. Здесь разделены архитектурное проектирование, аудит фактической реализации, методики оценки и операционные ограничения.

## С чего начать

1. [Архитектура Mortarium AI и глоссарий](./MORTARIUM_AI_ARCHITECTURE.ru.md) — терминология и связи компонентов.
2. [Проектирование системы AI/LLM](./AI_LLM_SYSTEM_DESIGN.ru.md) — жизненный цикл, Agent Harness, LangGraph, RAG, MCP, безопасность и оценка.
3. [Архитектура LangGraph RAG](./langgraph-rag-architecture.ru.md) — выполнение графа, состояние, retrieval и persistence.
4. [Архитектура AI](../ai_architecture.ru.md) и [аудит архитектуры RAG](../rag_architecture_audit.ru.md) — заметки о реализации и датированные выводы.

## Архитектура и выполнение

- [Архитектура Mortarium AI](./MORTARIUM_AI_ARCHITECTURE.ru.md) — терминология и границы компонентов.
- [Проектирование системы AI/LLM](./AI_LLM_SYSTEM_DESIGN.ru.md) — целевая архитектура и инженерный жизненный цикл.
- [Архитектура LangGraph RAG](./langgraph-rag-architecture.ru.md) — узлы графа, переходы состояния и retrieval.
- [Изоляция сессии пациента](./patient-session-isolation.ru.md) — требования к изоляции состояния, памяти и checkpoints.
- [Операции Mortarium для аптеки](./mortarium-pharmacy-operations.ru.md) — пользовательские сценарии фармацевта и границы инструментов.
- [Pipeline чанкинга](./chunking-pipeline.ru.md) — реализация разбиения документов и целевой дизайн.

## Оценка и безопасность

- [Фармацевтическая оценка RAG](./ragas-pharmaceutical-evaluation.ru.md) — методика оценки и специализированные метрики.
- [Выявление галлюцинаций и red-team](./hallucination-detection-and-red-team.ru.md) — groundedness, adversarial-тестирование и безопасный отказ.
- [Стандарт инженерии LLM](../llm_engineering_standards.ru.md) — context budgets, routing, caching, memory и MCP.
- [Демо QwenCloud](./QWENCLOUD_DEMO.ru.md) — конфигурация demo-провайдера и ограничения квот.

## Правила чтения и доказательности

- Документы проектирования описывают целевую модель, пока в них явно не приведены ссылки на проверенную реализацию.
- Датированные аудиты являются снимками состояния; перед использованием проверяйте дату и commit, на котором они основаны.
- Описание инструмента не доказывает, что он включён, авторизован или безопасен во всех окружениях.
- Явно учитывайте tenant isolation, авторизацию доступа к данным пациентов и least-privilege для вызова инструментов.
- Разделяйте качество retrieval, качество ответа, корректность citations и клиническую безопасность.
- Offline-оценка, синтетические benchmarks и поведение Demo не являются подтверждением Production readiness.

## Связанная документация

- [Системный контекст](../architecture/system-context.ru.md) — границы приложения и сервисов.
- [Аптечные процессы](../workflows/pharmacy-workflow.ru.md) — бизнес-контекст.
- [Требования к инженерным benchmarks](../devops/ENGINEERING_BENCHMARK_REQUIREMENTS.ru.md) — общий контракт доказательств.
- [OpenTelemetry](../observability/opentelemetry.ru.md) — телеметрия и конфиденциальность.
