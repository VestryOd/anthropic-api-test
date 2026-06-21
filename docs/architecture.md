# Architecture Summary — AI Interviewer

## Стек

| Слой | Решение | Причина |
|---|---|---|
| Framework | Next.js App Router | Route Handlers, Node.js runtime, нет Edge ограничений |
| LLM | Anthropic claude-haiku-4-5 (dev) / claude-sonnet-4-5 (demo) | Через env — легко переключать |
| State | Клиент держит историю | Сервер stateless, нет Redis/DB |
| Streaming | ReadableStream + TextEncoder | EventSource только GET, нет тела |
| Tools | In-memory заглушки | Демо без БД |
| Rate limit | In-memory Map по IP | Redis нужен только при горизонтальном масштабировании |

---

## Ключевые архитектурные решения

### 1. История диалога — на клиенте

**Решение:** клиент держит массив `messages`, полный массив летит с каждым запросом к `/api/chat`.

**Почему не на сервере:**
- Нет БД → нет смысла хранить в памяти сервера
- In-memory Map по session ID не скейлится горизонтально
- Сервер stateless — проще, надёжнее

**Альтернатива в production:** write-through cache — писать одновременно в Redis (быстро) и PostgreSQL (надёжно), читать из Redis.

**Trade-off:** при обновлении страницы история теряется. Приемлемо для демо.

---

### 2. Streaming — ReadableStream, не EventSource

**Решение:** route handler возвращает `new Response(readableStream)`, фронт читает через `fetch` + `getReader()`.

**Почему не EventSource:**
- `EventSource` — только GET, без тела запроса
- Наш чат — POST с историей в теле

**Нюанс:** `TextDecoder` нужен с `{ stream: true }` — многобайтовые символы (кириллица, emoji) могут рваться на границах чанков.

**Backpressure:** для текстовых LLM-ответов не критичен (чанки маленькие). В `ReadableStream` используем `start()`, а не `pull()`.

---

### 3. Tool Use — agentic loop без streaming

**Решение:** `while (stop_reason === "tool_use")` накапливает историю и делает повторные запросы.

**Почему без streaming:** streaming + tool use требует накапливать `input_json_delta` в буфере чтобы собрать полный `tool_use` блок — отдельная сложность. Сознательное упрощение.

**Что можно улучшить:** стримить финальный ответ после выполнения инструментов.

**Важно:** инструменты выполняются **локально на сервере**, Anthropic только возвращает намерение (имя + аргументы). Tool results возвращаются с `role: "user"` — протокол Anthropic.

---

### 4. Ошибки — SDK + явный HTTP статус

**Решение:** `APIError` перехватывается в catch, статус пробрасывается в HTTP-ответ.

```ts
// Правильно: HTTP статус в заголовке, не в теле
return Response.json({ error: err.message }, { status: err.status });

// Неправильно: HTTP 200, статус только в теле — клиент не видит ошибку
return Response.json({ status: err.status, message: err.message });
```

**SDK retry:** автоматически для 429 и 529, с exponential backoff + jitter. Для 400/401 не ретраим.

---

### 5. Rate limiting — in-memory для демо

**Решение:** Map по IP, 20 запросов в минуту, сброс по `resetAt`.

**Ограничение:** при нескольких инстансах каждый держит свою Map → реальный лимит умножается на количество инстансов.

**Production:** Redis — единый счётчик для всех инстансов.

---

## Что намеренно упрощено (для интервью — «что бы улучшил»)

| Упрощение | Production решение |
|---|---|
| История в клиенте | БД + Redis cache |
| In-memory rate limit | Redis |
| Инструменты-заглушки | Реальные функции (БД, API) |
| Без streaming при tool use | Буферизация tool_use блоков, стриминг финала |
| `coveredTopics` — глобальный объект | Привязка к сессии пользователя |
| Нет аутентификации | JWT / NextAuth |

---

## Что осталось за бортом — для самостоятельного изучения

- **Prompt caching** — `cache_control: { type: "ephemeral" }` на system prompt; экономия до 90% токенов
- **Batches API** — асинхронная обработка множества запросов со скидкой 50%; для оффлайн задач
- **Extended thinking** — `thinking: { type: "enabled" }` для сложных задач; возвращает `ThinkingBlock`
- **Vision input** — передача изображений в `content` как `image` блоки (base64 или URL)
- **Token counting** — `anthropic.messages.countTokens()` до отправки запроса; для оценки стоимости
- **Streaming + tool use** — накопление `input_json_delta` в буфере; стриминг финального ответа
- **Observability** — LangSmith, Langfuse, Helicone; трейсинг запросов, latency, cost per conversation
- **Evals** — как тестировать LLM-поведение; PromptFoo, кастомные наборы тест-кейсов
- **Fine-tuning** — когда имеет смысл vs prompt engineering; Anthropic пока не открыл публично
