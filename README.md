# AI Coach OS — Development Pack

Этот пакет документов нужен для разработки MVP AI Coach OS.

## Главные решения

1. Первый клиент: Telegram Mini App + Web/PWA на одной кодовой базе.
2. Нельзя строить Telegram-only продукт: backend, billing, AI, БД и бизнес-логика должны быть независимыми от Telegram.
3. Основной платёжный провайдер для РФ/СНГ: YooKassa.
4. Stripe оставить как secondary/international provider.
5. Telegram Stars рассматривать отдельно для Telegram-native цифровых покупок, если этого потребуют правила Telegram.
6. MVP должен быть coach-first: быстрое ведение клиентов и тренировок в зале.
7. AI не заменяет тренера, а предлагает решения, которые тренер подтверждает.

## Файлы

- `01_MVP_SCOPE.md` — что именно делаем в первой продаваемой версии.
- `02_PLATFORM_STRATEGY.md` — Telegram Mini App, Web/PWA, native app later.
- `03_BILLING_STRATEGY.md` — YooKassa, Stripe, Telegram Stars, подписки и entitlements.
- `04_DATABASE_SCHEMA.md` — логическая схема БД и Prisma-ориентированная структура.
- `05_API_SPEC.md` — основные endpoints.
- `06_AI_SYSTEM_SPEC.md` — AI parser, AI workout generator, recovery, safety.
- `07_MVP_BACKLOG.md` — backlog задач по эпикам.
- `08_EXERCISE_SEED_DATA.md` — структура базы упражнений.
- `exercises_seed_sample.json` — небольшой пример seed-данных.

## Приоритет разработки

1. Auth + tenant.
2. Clients.
3. Exercise DB.
4. Workout logging.
5. Exercise history + e1RM.
6. Text parser.
7. Recovery.
8. AI workout generator.
9. YooKassa billing.
10. Telegram Mini App polish.

## Development

```bash
npm install --cache .npm-cache
npm run db:setup
npm run dev
```

Local app:

```text
http://localhost:3000
```

Quality checks:

```bash
npm run lint
npm run typecheck
npm test
npx prisma validate --schema prisma/schema.prisma
```

Database workflow:

```bash
npm run db:up
npm run db:migrate
npm run db:generate
npm run db:seed
```

`DATABASE_URL` points to local PostgreSQL in `.env` by default. The project includes
`docker-compose.yml` for a persistent local Postgres container on port `5432`.

First local login:

1. Start Docker Desktop.
2. Run `npm run db:setup`.
3. Run `npm run dev`.
4. Open `http://localhost:3000`.
5. Either register with any email/password or press `Демо вход`.

Demo login creates/uses `demo@ai-coach.local` in non-production mode and stores
the demo coach, tenant, and starter client in PostgreSQL.

Auth API:

```text
POST /api/auth/demo
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
```

Email/password auth stores a signed httpOnly session cookie and creates a solo coach tenant for new users.

Workout API:

```text
GET  /api/clients/:clientId/workouts
POST /api/clients/:clientId/workouts
GET  /api/workouts/:workoutId
POST /api/workouts/:workoutId/exercises
POST /api/workout-exercises/:workoutExerciseId/sets
POST /api/workouts/:workoutId/complete
```

Progress API:

```text
GET /api/exercises/:exerciseId/history?clientId=:clientId
```

AI parser API:

```text
POST /api/ai/parse-workout-text
```

The parser uses an AI provider layer:

- with `OPENAI_API_KEY`, it calls OpenAI Responses API with strict JSON schema output;
- without `OPENAI_API_KEY`, or if the provider fails, it falls back to deterministic `rule-based` parsing;
- every parse attempt is stored in `ai_requests` / `parsed_workout_inputs` with provider, model, latency, usage, and fallback reason.

AI environment:

```bash
OPENAI_API_KEY="..."
OPENAI_BASE_URL="https://api.openai.com/v1"
OPENAI_MODEL="gpt-5.4-mini"
```
