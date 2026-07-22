# Assistant Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. Spec: `docs/superpowers/specs/2026-07-22-assistant-upgrade-design.md` — читай відповідну секцію перед таскою.

**Goal:** Темна тема + повна українізація, нотатки на задачах, Ask-AI (застосунок+Telegram), КБЖУ-калькулятор і локації з маршрутами, онбординг-візія.

**Architecture:** Продовження наявного стека (Next.js фронт + Hono бекенд на Vercel, Supabase kalktmtkbafyxkupvsat EU). Міграції застосовує контролер через Supabase MCP. Всі нові AI-виклики — через наявний `parseWithSchema`/openai клієнт.

**Tech Stack:** як у MVP + Nominatim (геокодинг, через бекенд) + OSRM public (маршрути, з фолбеком).

## Global Constraints
- UI тільки українською. Дизайн-система: stone/indigo, rounded-2xl/3xl, `dark:`-варіанти обовʼязкові для НОВОГО і зміненого UI.
- Node 20, TS strict. Тести бекенда: `cd backend && npx vitest run` (зараз 18 green) — нові чисті функції (bmr/tdee, haversine, інтент-схема) покривати тестами.
- `npm run lint` фронта — нуль помилок. Коміт після кожної таски з Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>.
- Нові таблиці: RLS `user_id = auth.uid()`. Нові роути: requireUser (крім webhook/cron).
- Зовнішні API: Nominatim лише з бекенда з User-Agent 'BrainDumpPlanner/1.0'; OSRM з try/catch фолбеком на хаверсин.
- Live Supabase/OpenAI Є: наскрізна перевірка можлива й обовʼязкова де вказано.

---

### Task 1: Темна тема + українізація
**Files:** Modify: `frontend/app/globals.css` (прибрати `color-scheme: light`, додати dark-змінні через `@media (prefers-color-scheme: dark)`), усі файли в `frontend/app/**` і `frontend/components/**` — додати `dark:` класи; `frontend/components/TabBar.tsx` label «Inbox» → «Вхідні», заголовок сторінки inbox → «Вхідні».
**Вимоги:** фон сторінки dark:bg-stone-950, картки dark:bg-stone-900 dark:border-stone-800, текст dark:text-stone-100/секундарний dark:text-stone-400, інпути dark:bg-stone-800; indigo-акценти без змін; island-бар вже темний — у dark лишити як є, але активний піл контрастний. Перевірити ВСІ сторінки: login, about, privacy, capture, inbox, today, settings, preview + Timeline/TaskCard/GroceryChecklist/WeekStrip/RecordButton/AuthGate.
**Verify:** `npm run lint` + `npm run build`; dev-сервер: обидві теми (emulate prefers-color-scheme у devtools/resize_window colorScheme) без «білих плям»; жодного англ. напису.
- [ ] Імплементація → перевірка → коміт "feat: dark mode + full ukrainian ui"

### Task 2 (контролер, без сабагента): демо-дані на 8 днів + Telegram-повідомлення
- [ ] SQL через Supabase MCP: задачі на current_date+1..+8 (2–4/день: зустрічі type=meeting з deadline у робочі години, побут, спорт із is_outdoor, 1–2 grocery; статус 'today', scheduled_date відповідний; кілька inbox без дати). Titles українською, різні пріоритети/теги/bring_items.
- [ ] Через Bot API sendMessage у chat_id користувача 3 повідомлення-приклади пушів (🚗 виїзд, 🌧 погода, 🎒 взяти речі) з підписом «(демо)».

### Task 3: task_notes — БД + бекенд-контекст
**Files:** Create: `supabase/migrations/003_notes_locations_profile2.sql` (уся DDL цього релізу: task_notes, locations, alter profiles KBJU-поля, tasks.location_id — одним файлом; контролер застосує через MCP). Modify: `backend/src/app.ts` (/api/plan і /api/replan: fetch нотаток задач дня `task_notes in (taskIds)`, блок у user-повідомлення «Нотатки по задачах: - {title}: {text}»).
**Produces:** DDL точно за спекою W2/W4; нотатки в промптах плану.
**Verify:** vitest green; typecheck; (застосування міграції — контролер).
- [ ] Міграційний файл → бекенд-зміни → коміт "feat: task notes schema and plan context"

### Task 4: Нотатки — UI (bottom-sheet + секція в TaskCard)
**Files:** Create: `frontend/components/TaskSheet.tsx` (bottom-sheet: затемнення, картка знизу, закриття тапом поза/✕; всередині TaskCard). Modify: `frontend/components/TaskCard.tsx` (секція «Нотатки»: список нотаток за created_at + textarea-рядок + RecordButton size md; CRUD напряму supabase `task_notes`; тільки коли task.id є), `frontend/components/Timeline.tsx` (тап по назві задачі → onOpenTask(taskId)), `frontend/app/today/page.tsx` (стан openTask, рендер TaskSheet з onChange→patch задачі через supabase).
**Verify:** lint/build; наживо: відкрити задачу з таймлайна, додати текстову нотатку, перезавантажити — збереглась; голосова кнопка присутня.
- [ ] Імплементація → перевірка → коміт "feat: task notes ui with bottom sheet"

### Task 5: /api/ask + блок на Today
**Files:** Modify: `backend/src/lib/openai.ts` (MODELS.ask='gpt-4o-mini'), `backend/src/lib/prompts.ts` (buildAskSystem(profile, weatherLine): «Ти — асистент-планувальник; відповідай коротко українською по наданих даних; якщо даних нема — скажи чесно»), `backend/src/app.ts` (POST /api/ask {question}: контекст = профіль, задачі status in inbox/today + scheduled_date між сьогодні-1 і +7 (+done вчора/сьогодні), плани сьогодні+завтра (останні версії), нотатки цих задач, погода; відповідь звичайним chat.completions (без схеми) → {answer}), `frontend/app/today/page.tsx` (блок «🤔 Запитай про свій графік»: інпут + RecordButton + кнопка, відповідь у indigo-картці; loader).
**Verify:** vitest/typecheck; наживо: «що в мене завтра?» → осмислена відповідь по демо-даних.
- [ ] Імплементація → перевірка → коміт "feat: ask-ai about schedule"

### Task 6: Telegram інтент-роутер
**Files:** Modify: `backend/src/lib/schemas.ts` (IntentSchema {intent:'question'|'tasks'}), `backend/src/lib/prompts.ts` (buildIntentSystem: класифікуй повідомлення), `backend/src/app.ts` (webhook: після звʼязки — класифікація gpt-4o-mini; question → ask-логіка (виділити спільну функцію answerQuestion(db|supa, userId, question) з Task 5, реюз) → sendTelegram відповіді; tasks → наявний парсинг). Test: `backend/test/schemas.test.ts` додати IntentSchema кейс.
**Verify:** vitest green; наживо в Telegram: «що в мене завтра?» → відповідь-графік; «купити молоко» → падає в Inbox.
- [ ] Імплементація → перевірка → коміт "feat: telegram intent router question vs tasks"

### Task 7: КБЖУ-калькулятор + «Мої місця» (Settings)
**Files:** Modify: `backend/src/app.ts` (GET /api/geocode?q= requireUser: Nominatim search format=jsonv2 limit=3, User-Agent 'BrainDumpPlanner/1.0', повертає [{display_name,lat,lon}]), `backend/src/lib/prompts.ts` (buildGrocerySystem(kcalTarget?: number|null) — згадка цілі), `backend/src/app.ts` /api/grocery передає profile.daily_kcal_target (fetch профілю), `frontend/app/settings/page.tsx`: секція «Тіло і ціль» (стать select, рік народження, вага, зріст, активність select 4 рівні, ціль select; кнопка «Розрахувати КБЖУ» → формула на фронті: BMR m=10w+6.25h−5a+5 / f=10w+6.25h−5a−161; TDEE×activity; lose −15% gain +15%; пише daily_kcal_target у стейт+інпут, збереження разом із профілем) + секція «Мої місця» (список locations: емодзі за назвою, name+address; форма додавання: name, address → кнопка «Знайти» → /api/geocode → вибір варіанта → insert; delete). Create: `backend/test/` — нічого (формула на фронті; допустимо без юніт-тесту, перевірка вручну значенням: m, 35 р., 80 кг, 180 см, 1.375, maintain ≈ 2467 ккал).
**Verify:** lint/build; наживо: розрахунок дає правдоподібне число; додавання «Дім» з реальною адресою знаходить варіанти й зберігається.
- [ ] Імплементація → перевірка → коміт "feat: kbju calculator and saved locations"

### Task 8: Локації в задачах + маршрути в плані
**Files:** Create: `backend/src/lib/routes.ts` (haversineKm(a,b); estimateMinutes(km, mode) авто 25 км/год + 8 хв, пішки 4.5 км/год; routeMinutes(from,to,mode) → OSRM `router.project-osrm.org/route/v1/{driving|foot}/{lng},{lat};{lng},{lat}?overview=false` try/catch → фолбек estimate; buildTravelMatrix(locations, mode) — попарні хвилини, ≤5 локацій), `backend/test/routes.test.ts` (haversine Київ-центр→Оболонь ≈ 8-12 км; estimateMinutes детермінований; матриця симетрична за розміром). Modify: `backend/src/lib/prompts.ts` (buildParseSystem: +список місць користувача, ParsedTask.location_name nullable → schemas.ts додати; buildPlanSystem: + «Час доріг між місцями (хв): A→B: N…»; travel-слоти за матрицею), `backend/src/lib/schemas.ts` (ParsedTaskSchema + location_name: string|null), `backend/src/app.ts` (/api/parse: fetch locations, map location_name→location_id при insert (web і telegram гілки); /api/plan, /api/replan: fetch locations задач дня + дім; buildTravelMatrix (mode = profile.has_car ? driving : foot); передати в промпт), `frontend/lib/types.ts` (Task.location_id), `frontend/components/TaskCard.tsx` (селект локації з списку — fetch locations один раз через пропс або свій запит).
**Verify:** vitest green (нові тести); наживо: задача «зустріч у офісі» після parse має локацію «Робота» (якщо є); план містить travel-слот з реалістичним часом.
- [ ] Імплементація → перевірка → коміт "feat: task locations and real route times in planning"

### Task 9: Онбординг + візія на /about
**Files:** Modify: `frontend/app/about/page.tsx` (секція «Куди ми йдемо» після OKR: хедер «Мріяв про особистого асистента, як у мультимільярдера?» + вертикальний таймлайн 4 етапів зі спеки W5; етап ① позначений «ви тут»), Create: `frontend/components/Onboarding.tsx` (повноекранний оверлей: 3 слайди — проблема / як працює (3 кроки) / візія (4 етапи скорочено); крапки-індикатор, «Далі»/«Пропустити»; `localStorage.onboardingSeen='1'`), Modify: `frontend/app/capture/page.tsx` (показати Onboarding якщо не seen — lazy useState з window-guard, патерн як в inbox).
**Verify:** lint/build; наживо: перший вхід (чистий localStorage) → слайди → після «Пропустити» більше не зʼявляються; /about має нову секцію в обох темах.
- [ ] Імплементація → перевірка → коміт "feat: onboarding slides and roadmap vision section"

### Task 10 (контролер): міграція, наскрізна перевірка, деплой
- [ ] Застосувати 003-міграцію через MCP; перевірити список таблиць.
- [ ] Наскрізно: дамп із локацією → план з travel-слотами; ask у застосунку і Telegram; нотатка голосом; КБЖУ-розрахунок; онбординг; обидві теми.
- [ ] Деплой обох проектів; smoke на проді; коміт фінальних правок; оновити README (нові фічі) якщо треба.
