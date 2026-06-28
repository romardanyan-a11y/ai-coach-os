# Запуск и деплой AI Coach OS

Минимум для старта: **PostgreSQL** + два env-переменных (`DATABASE_URL`, `SESSION_SECRET`).
Остальное (OpenAI, Telegram, YooKassa) — опционально и включает соответствующие фичи.

> В репозитории нет папки `prisma/migrations` (она в `.gitignore`), поэтому схема
> накатывается через `prisma db push`, а не `migrate deploy`.

---

## Вариант A0. Только с телефона (без компьютера)

Схема и сиды накатываются автоматически в сборке Vercel (скрипт `vercel-build`:
`prisma generate && prisma db push && seed && next build`), поэтому компьютер не нужен.

1. **Neon**: на neon.tech создай проект, скопируй connection string (`DATABASE_URL`).
2. **Vercel** (vercel.com в браузере телефона): Add New → Project → импортируй
   репозиторий `ai-coach-os`.
   - **Settings → Git → Production Branch**: укажи рабочую ветку
     `claude/continuation-qm286l` (или смёрж её в `main` на GitHub с телефона).
   - **Environment Variables**:
     - `DATABASE_URL` = строка из Neon
     - `SESSION_SECRET` = любая длинная строка (можно ту, что прислал ассистент)
     - опц.: `OPENAI_API_KEY`, `CRON_SECRET`, `APP_URL`
3. **Deploy**. Сборка сама создаст таблицы и зальёт данные.
4. Открой `https://<project>.vercel.app` с телефона → регистрация по email.

---

## Вариант A. Vercel + Neon (с компьютера для провижининга БД)

1. **Neon** (бесплатный Postgres): создай проект на https://neon.tech и скопируй
   connection string — это `DATABASE_URL`.

2. **Накатить схему и сиды** (один раз, со своей машины):
   ```bash
   git clone <repo> && cd ai-coach-os
   npm install
   export DATABASE_URL="postgresql://...neon..."
   npm run db:push     # создаёт таблицы
   npm run db:seed     # мышцы, упражнения, тарифы
   ```

3. **Vercel**: импортируй репозиторий на https://vercel.com и задай Environment Variables:
   - `DATABASE_URL` — строка из Neon (обязательно)
   - `SESSION_SECRET` — длинная случайная строка, напр. `openssl rand -hex 32` (обязательно)
   - опционально: `OPENAI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `YOOKASSA_SHOP_ID`,
     `YOOKASSA_SECRET_KEY`, `CRON_SECRET`, `APP_URL` (= итоговый `https://…vercel.app`)

4. **Deploy**. Build-шаг сам выполнит `prisma generate && next build`.

5. Открой `https://<project>.vercel.app` с телефона. **Зарегистрируйся по email**
   (demo-вход отключён в production). Telegram-вход и Mini App заработают только
   после привязки бота к этому URL (см. ниже).

---

## Вариант B. Локально, открыть с телефона по Wi-Fi

Нужен компьютер в той же сети, что и телефон. На компьютере:

```bash
npm install
cp .env.example .env          # впиши SESSION_SECRET (любую длинную строку)
npm run db:up                 # поднимет Postgres в Docker
npm run db:push               # создаст таблицы
npm run db:seed               # данные
npm run dev -- -H 0.0.0.0 -p 3000
```

Узнай локальный IP компьютера:
- macOS/Linux: `ipconfig getifaddr en0` или `hostname -I`
- Windows: `ipconfig` → IPv4 Address

С телефона открой `http://<IP-компьютера>:3000` (например `http://192.168.1.50:3000`).
Локально работает и **demo-вход**, и email-регистрация.

---

## Telegram Mini App (опционально)

1. В @BotFather создай бота → получи токен → пропиши `TELEGRAM_BOT_TOKEN`.
2. Задай Mini App / Web App URL = публичный `https://…` адрес (Вариант A).
3. Вебхук бота: `https://<app>/api/telegram/webhook`.
4. Открой Mini App из бота — `telegram-init` подхватит initData и залогинит
   автоматически через `/api/auth/telegram`.

---

## Рекуррентные платежи (опционально)

Эндпоинт `POST /api/billing/cron/run-renewals` защищён заголовком
`x-cron-secret: $CRON_SECRET`. Повесь на ежедневный планировщик
(Vercel Cron / внешний cron).
