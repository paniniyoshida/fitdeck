# FitCoach

Платформа для тренеров: регистрация, группы, тренировки.

## Стек

- **Fastify** — быстрый HTTP API
- **Prisma + SQLite** — БД (легко переключить на PostgreSQL)
- **JWT** — авторизация
- Статика — HTML/CSS/JS

## Запуск

```bash
npm install
npm run db:push
npm run dev
```

Откройте **http://localhost:3000** (сайт + API на одном порту).

> **Telegram-бот без VPN:** задеployьте в облако — пошагово в **[DEPLOY.md](./DEPLOY.md)** (Fly.io + Neon, бесплатно).

> Не используйте `python -m http.server 8080` — POST на `/api` там не работает.

## API

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/health` | Проверка сервера |
| POST | `/api/auth/register` | Регистрация тренера |
| POST | `/api/auth/login` | Вход |
| GET | `/api/auth/me` | Текущий тренер (JWT) |
| POST | `/api/auth/subscription/activate` | Активация Pro |
| GET/POST | `/api/groups` | Группы (нужен Pro) |
| GET/POST | `/api/workouts` | Тренировки (нужен Training Deck) |
| POST | `/api/telegram/link-code` | Код привязки Telegram (JWT) |
| GET | `/api/telegram/status` | Статус привязки Telegram |

## Telegram-бот

1. Создайте бота у [@BotFather](https://t.me/BotFather) и добавьте токен в `.env`:
   ```
   BOT_TOKEN="ваш-токен"
   ```
2. Запустите `npm run dev` — бот стартует автоматически (long polling, подходит для localhost).
3. На сайте: **Training Deck** → «Получить код для Telegram» → в боте: `/link 123456`.
4. Клиенты вступают в группу: `/join КОДГРУППЫ` (код показывается в списке групп на сайте и в `/groups` в боте).

**Команды бота**

| Роль | Команды |
|------|---------|
| Тренер | `/link`, `/groups`, `/newgroup`, `/workouts`, `/newworkout`, `/unlink` |
| Клиент | `/join`, `/workouts`, `/unlink` |

> Если токен попал в чат — перевыпустите его в BotFather.

### Бот не отвечает?

1. **Проверьте связь с Telegram:**
   ```bash
   npm run bot:check
   ```
   Должно быть: `✅ Связь есть. Бот: @...`

2. **Если `Нет связи с api.telegram.org`** — с вашего ПК Telegram API недоступен (часто без VPN в РФ). Варианты:
   - включить VPN на компьютере;
   - или в `.env` указать прокси вашего VPN-клиента:
     ```
     TELEGRAM_PROXY="http://127.0.0.1:7890"
     ```
     (порт смотрите в Clash / v2rayN — обычно 7890 или 10809)

3. **Сервер должен быть запущен:** `npm run dev` — в консоли строка `Telegram bot @... запущен (polling)`.

4. **В Telegram:** откройте бота и нажмите **Start** или отправьте `/start`.

5. **Один процесс на порту 3000** — если `EADDRINUSE`, закройте старый терминал с `npm run dev`.

## PostgreSQL (опционально)

1. Запустите скрипт (нужен пароль пользователя `postgres`):

```powershell
.\scripts\setup-postgres.ps1
```

2. В `.env` укажите:
```
DATABASE_URL="postgresql://fitcoach:fitcoach@localhost:5432/fitcoach"
```

3. В `server/prisma/schema.prisma` смените `provider` на `postgresql`.

4. Выполните:
```bash
npm run db:push
```
