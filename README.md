# BrainDump Planner

Вивали з голови все, що там накопичилось, — текстом або голосом — і отримай реалістичний план дня. AI перетворює хаос на структуровані задачі, чесно каже, що влізе в день, а що ні, враховує погоду, і Telegram-бот супроводжує тебе протягом дня.

## Публічні URL

| Що | URL |
|---|---|
| Фронтенд (Next.js) | https://braindump-frontend.vercel.app |
| Бекенд (Hono API) | https://braindump-backend-sage.vercel.app |

## Демо-доступ

Реєстрація закрита. Тест-акаунт: **demo@braindump.app** — пароль видається окремо (запросіть у власника проєкту).

> Акаунт стане робочим після підключення Supabase-проєкту й виконання [чек-листа розгортання](#provisioning-checklist-після-підключення-supabase) нижче — до того часу публічні URL живі, але без бекенд-даних логін не спрацює.

## Фічі за фазами

### P0 — ядро
- **Auth** — email/пароль, закрита реєстрація, один наповнений тест-акаунт (Supabase Auth + RLS).
- **Capture** — поле «Що в голові?» + мікрофон: запис голосу → OpenAI transcribe → редагований текст.
- **Parse → Inbox** — дамп перетворюється на задачі (назва, тип, пріоритет P1–P3, оцінка хвилин, дедлайн, теги, outdoor/important), дублікати підсвічені, кожне поле редагується інлайн.
- **Today-таймлайн** — погодинний план дня: буфери перед важливими зустрічами, важке в персональне вікно енергії, чесне «не влізло сьогодні — бо…» замість мовчазного обрізання.
- **Живий день** — чек виконаного в таймлайні, о 21:00 пропозиція перенести невиконане на завтра одним тапом.
- **Профіль** — місто, робочі години, вікно енергії, наявність авто, правила текстом — усе живить AI-промпти.
- **Mobile-first** — усе працює на 375px, три таби: Capture / Inbox / Today.

### P1 — погода й гнучкість
- **Weather-aware planning** — прогноз Open-Meteo враховується у промпті плану; outdoor-задача + дощ → попередження й пересув.
- **AI-перепланування** — фраза-обмеження текстом чи голосом («зустріч 14–16, без важкого») → новий таймлайн + діф змін.
- **Ручне редагування слота** — зміна часу/тривалості задачі через форму, без AI.

### P2 — Telegram
- **Звʼязка акаунта** — одноразовий код із налаштувань, вводиться боту.
- **Telegram capture** — будь-яке повідомлення боту парситься в Inbox так само, як дамп у вебі.
- **Проактивні пуші** — «час виїжджати», конфлікт задач, зміна погоди, «не забудь взяти X»; `pg_cron` кожні 10 хв дергає `/internal/cron`; дедуплікація через `notifications.dedup_key`.

### P3 — побут
- **Grocery-задачі** — «на вечерю борщ» → AI-чеклист інгредієнтів з кількостями, відмітки купленого, похід у магазин у таймлайні.
- **КБЖУ + порада** — оцінка калорійності/БЖУ на порцію та коротка порада під стравою.
- **Privacy** — сторінка `/privacy` з описом обробки даних і **повне видалення даних** (`/api/account/wipe`) з налаштувань.

### Upgrade-хвиля (assistant upgrade)
- **Темна тема** — повний dark mode за системною темою телефона; всі написи українською.
- **Тижневий календар** — стрічка Пн–Нд на «Сьогодні»: індикатори завантаженості, історія минулих днів («виконано X з Y»), планування майбутніх днів наперед із погодою на конкретну дату.
- **Нотатки на задачі** — тап по задачі в таймлайні → bottom-sheet: результат зустрічі чи контекст («тренер сказав взяти щитки») текстом або голосом; AI бачить нотатки при наступному плануванні.
- **«Запитай про свій графік»** — питання текстом/голосом на «Сьогодні» («що в мене завтра?») → відповідь по твоїх задачах/планах/нотатках; у Telegram бот сам відрізняє питання від дампу задач (AI інтент-роутер).
- **КБЖУ-калькулятор** — стать/вік/вага/зріст/активність/ціль → авторозрахунок денної цілі (Mifflin-St Jeor); grocery-поради враховують ціль.
- **Мої місця + реальні маршрути** — локації з адресами (геокодинг Nominatim), AI сам чіпляє локацію до задачі («в офіс» → Робота), а travel-слоти плану рахуються через OSRM (авто/пішки) з фолбеком на відстань.
- **Онбординг і візія** — 3 слайди при першому вході + roadmap «особистий асистент, як у мультимільярдера» на `/about`.

## Технічний стек

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 — деплой на Vercel.
- **Backend:** Hono на Vercel serverless functions, TypeScript.
- **База даних / Auth:** Supabase (Postgres + Auth + RLS), регіон EU; `pg_cron` + `pg_net` для планувальника пушів.
- **AI:** OpenAI (`gpt-4o-transcribe` для голосу; `gpt-4o-mini`/`gpt-4o` зі structured outputs для parse/plan/replan/grocery).
- **Погода:** Open-Meteo (без API-ключа).
- **Месенджер:** Telegram Bot API (webhook + проактивні повідомлення).

## Як запустити локально

Потрібні: Node.js 20+, npm, доступ до Supabase-проєкту (URL + ключі), OpenAI API-ключ.

```powershell
# Backend
cd backend
npm install
copy .env.example .env   # заповнити значеннями нижче
npm run dev               # http://localhost:3001

# Frontend (в іншому терміналі)
cd frontend
npm install
copy .env.example .env.local   # заповнити значеннями нижче
npm run dev               # http://localhost:3000
```

### Змінні середовища — `backend/.env`

| Змінна | Опис |
|---|---|
| `SUPABASE_URL` | URL Supabase-проєкту |
| `SUPABASE_ANON_KEY` | Анонімний ключ (для перевірки user JWT) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role ключ (cron, Telegram webhook, wipe) |
| `OPENAI_API_KEY` | Ключ OpenAI API |
| `TELEGRAM_BOT_TOKEN` | Токен бота від BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | Секрет для перевірки заголовка `X-Telegram-Bot-Api-Secret-Token` |
| `CRON_SECRET` | Секрет для заголовка `x-cron-secret` на `/internal/cron` |
| `FRONTEND_URL` | URL фронтенду (для CORS/посилань у пушах) |

### Змінні середовища — `frontend/.env.local`

| Змінна | Опис |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL Supabase-проєкту |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Анонімний ключ Supabase (клієнтський) |
| `NEXT_PUBLIC_API_URL` | URL бекенду (`http://localhost:3001` локально) |

## Архітектура

```
[Браузер: mobile-first SPA]
   Next.js (frontend/) — Vercel
        │ HTTPS, Supabase JWT у кожному запиті
        ▼
[Hono API (backend/), serverless] — Vercel
   ├── GET  /api/health
   ├── GET  /api/me
   ├── POST /api/transcribe        → OpenAI gpt-4o-transcribe
   ├── POST /api/parse             → OpenAI gpt-4o-mini (structured output)
   ├── POST /api/plan              → OpenAI gpt-4o (таймлайн: задачі+профіль+погода)
   ├── POST /api/replan            → OpenAI gpt-4o (обмеження → новий таймлайн + діф)
   ├── POST /api/grocery           → OpenAI gpt-4o-mini (чеклист + КБЖУ)
   ├── POST /api/telegram/webhook  → вхідні повідомлення бота → parse → Inbox
   ├── POST /api/account/wipe      → повне видалення даних користувача
   └── POST /internal/cron         → пуші: виїзд/конфлікти/погода/речі (секрет у заголовку)
        │ supabase-js: anon+JWT для user-запитів, service role для cron/webhook/wipe
        ▼
[Supabase, регіон EU]
   Postgres + Auth (закрита реєстрація) + RLS
   pg_cron: кожні 10 хв → pg_net POST /internal/cron

[Зовнішні сервіси]
   OpenAI API · Open-Meteo (погода) · Telegram Bot API
```

## Документація проєкту

- Продуктова специфікація: [`docs/superpowers/specs/2026-07-20-braindump-planner-design.md`](docs/superpowers/specs/2026-07-20-braindump-planner-design.md)
- План імплементації (21 таск): [`docs/superpowers/plans/2026-07-20-braindump-planner-mvp.md`](docs/superpowers/plans/2026-07-20-braindump-planner-mvp.md)

## Структура репозиторію

- `frontend/` — Next.js застосунок
- `backend/` — Hono API + скрипти сідування (`scripts/seed-user.mjs`, `scripts/seed-demo.mjs`)
- `supabase/migrations/` — SQL-міграції (`001_init.sql` — схема+RLS, `002_pg_cron.sql` — планувальник пушів)
- `docs/superpowers/` — спека і план

---

## Provisioning checklist (після підключення Supabase)

Публічні фронтенд/бекенд URL уже живі, але бекенд-функціонал вимагає підключеного Supabase-проєкту. Це не виконано в поточній сесії (немає доступу до живого Supabase-акаунта) — чек-лист нижче фіксує точну послідовність дій для того, хто матиме доступ.

### 1. Supabase-проєкт

1. Створити новий проєкт Supabase у регіоні **EU** (Frankfurt).
2. Застосувати міграції в порядку:
   - `supabase/migrations/001_init.sql` (схема таблиць + RLS)
   - `supabase/migrations/002_pg_cron.sql` — перед застосуванням підставити:
     - `<BACKEND_URL>` → `https://braindump-backend-sage.vercel.app`
     - `<CRON_SECRET>` → реальний секрет (той самий, що піде в `CRON_SECRET` бекенду)
3. У Authentication → Providers вимкнути публічну реєстрацію (signup disabled) — доступ лише через видані креди.
4. Виконати сідування (з `backend/`, з env, що вказують на новий проєкт):
   ```powershell
   node scripts/seed-user.mjs   # створює demo@braindump.app + профіль
   node scripts/seed-demo.mjs   # додає «вчорашню» історію задач
   ```
   Очікується вивід `seeded <user_id>` і `demo data seeded`.

### 2. Env-змінні на Vercel

1. У Vercel-проєкті бекенда (`braindump-backend-sage`) виставити: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `CRON_SECRET`, `FRONTEND_URL` — реальні значення нового Supabase-проєкту й ключів.
2. У Vercel-проєкті фронтенда (`braindump-frontend`) виставити: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL` (= `https://braindump-backend-sage.vercel.app`).
3. Redeploy обох проєктів після збереження змінних.

### 3. Telegram-бот

1. У BotFather створити нового бота, отримати токен.
2. Записати токен у `TELEGRAM_BOT_TOKEN`, згенерувати випадковий рядок у `TELEGRAM_WEBHOOK_SECRET` на бекенді (крок 2) і redeploy.
3. Викликати `setWebhook`, вказавши URL бекенду і секрет:
   ```
   https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=https://braindump-backend-sage.vercel.app/api/telegram/webhook&secret_token=<TELEGRAM_WEBHOOK_SECRET>
   ```
4. Оновити реальний хендл бота в `frontend/app/settings/page.tsx` (рядок з `@braindump_planner_bot` — це плейсхолдер, замінити на фактичний `@username` створеного бота) і задеплоїти фронтенд.

### 4. Фінальний смоук-чек (виконати вручну на живому середовищі)

1. З телефона: логін → дамп голосом 5+ задач → Inbox коректний → кожен AI-крок ≤ 20 с.
2. 11 год задач у 8-год робочому дні → план не перевищує день, overflow показаний із причиною.
3. Дощовий день + outdoor-задача → попередження в плані та пропозиція пересуву.
4. Telegram: capture повідомленням працює; пуш «час виїжджати» приходить ±2 хв від розрахованого часу; без дублікатів пушів.
5. Дамп «на вечерю борщ» → створюється grocery-задача з чеклистом і КБЖУ.
6. Консоль браузера без помилок; на 375px немає горизонтального скролу; Lighthouse mobile ≥ 85.
7. «Видалити всі мої дані» в налаштуваннях справді очищує dumps/tasks/plans/notifications/task_items; `/privacy` відкривається і читабельна.

Результати цього чек-листа зафіксувати окремим записом (дата, хто виконував, посилання на скріншоти/відео) після підключення Supabase — у поточній сесії живого середовища немає, тому пункти не виконувались.
