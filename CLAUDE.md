# AI Interviewer — прогресс сессии

## Stack & decisions

- **История диалога** — хранится на клиенте, полный массив летит с каждым запросом к API route. Сервер stateless. Причина: нет смысла хранить эфемерный чат-стейт на сервере без Redis/DB.
- **Runtime** — Node.js (не Edge), нужен для Anthropic SDK.
- **Модель** — через `ANTHROPIC_MODEL` env. Dev: `claude-haiku-4-5`, demo: `claude-sonnet-4-5`.
- **Streaming** — `ReadableStream` с `TextEncoder` в route handler; фронт читает через `fetch` + `getReader()` + `TextDecoder({ stream: true })`. Не используем `EventSource` — он только GET без тела.

## План

- [x] **Фаза 1** — Messages API и первый запрос
- [x] **Фаза 2** — Streaming (SSE)
- [ ] **Фаза 3** — Tool Use
- [ ] **Фаза 4** — Ошибки и безопасность
- [ ] **Фаза 5** — Финал, cheat sheet, Q&A

## Где остановились

Фаза 2 закрыта. Следующее: Фаза 3 — Tool Use. Начинаем с вопроса: как устроен цикл tool use.

## Банк вопросов

**Фаза 1:**
- Как вы управляете контекстом диалога с LLM? → Полная история в каждом запросе, клиент держит массив.
- Почему `system` — отдельное поле, а не первое сообщение? → Не часть диалога; отдельная обработка; лучше кешируется.
- Как растёт стоимость по мере диалога? → Линейно: каждый запрос включает все предыдущие сообщения.
- Что такое discriminated union и как применяется к ContentBlock? → Union по полю `type`; сужение через проверку `block.type === "text"`.

**Фаза 2:**
- Зачем стриминг? → UX: time-to-first-token; пользователь видит ответ сразу, не ждёт полной генерации.
- Почему не EventSource? → Только GET, нельзя передать тело с историей.
- Что такое backpressure? → Producer быстрее consumer; без контроля теряются данные. `pull()` vs `start()` в ReadableStream.
- Зачем `TextDecoder({ stream: true })`? → Многобайтовые символы могут рваться на границе чанков; `stream: true` буферизует незавершённые последовательности.
- Stale closure в React при стриминге → накапливать в локальной переменной, не читать стейт в замыкании.

## Грабли

- `create-next-app` не работает в non-empty директории — создавать во временной папке, потом rsync.
- Pages Router vs App Router: разные контракты для API routes. App Router — именованные экспорты (`POST`, `GET`), стандартные `Request`/`Response`.
- `.env*` в gitignore блокирует и `.env.local.example` — нужно точнее: `.env*.local`, `.env.production`. `.env` (без суффикса) нужно добавлять отдельно.
- `.idea/` нужно добавлять в gitignore до первого коммита.
- Spending limit на аккаунте Anthropic — отдельно от rate limit. При исчерпании возвращает 400, не 429.
