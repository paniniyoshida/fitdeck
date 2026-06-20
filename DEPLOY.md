# Деплой FitCoach в облако (бот без VPN)

Сайт, API и Telegram-бот работают **на одном сервере** с **PostgreSQL в Neon**.  
С вашего ПК VPN не нужен — бот крутится в Европе и сам ходит в Telegram.

> **Важно:** облачная база **отдельная** от локальной SQLite (`dev.db`).  
> После деплоя регистрируйтесь заново на облачном URL.

---

## Что понадобится (бесплатно)

| Сервис | Зачем |
|--------|--------|
| [GitHub](https://github.com) | Хранить код |
| [Neon](https://neon.tech) | PostgreSQL в облаке |
| [Fly.io](https://fly.io) | Сервер 24/7 (бот + сайт + API) |

---

## Шаг 1. Код на GitHub

```powershell
cd D:\fitnes
git init
git add .
git commit -m "FitCoach deploy"
```

Создайте репозиторий на GitHub (без README), затем:

```powershell
git remote add origin https://github.com/ВАШ_ЛОГИН/fitcoach.git
git branch -M main
git push -u origin main
```

---

## Шаг 2. База Neon

1. Зайдите на [neon.tech](https://neon.tech) → **Sign up**.
2. **New Project** → регион **EU (Frankfurt)**.
3. Скопируйте **Connection string** (PostgreSQL), вида:
   ```
   postgresql://user:pass@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require
   ```
4. Сохраните — это `DATABASE_URL`.

---

## Шаг 3. Fly.io

### 3.1 Установка flyctl (Windows)

```powershell
powershell -Command "iwr https://fly.io/install.ps1 -useb | iex"
```

Перезапустите терминал. Проверка:

```powershell
fly version
```

### 3.2 Регистрация и деплой

```powershell
cd D:\fitnes
fly auth login
fly launch
```

На вопросы:

- **App name** — уникальное имя, напр. `fitcoach-king` → сайт будет `https://fitcoach-king.fly.dev`
- **Region** — `ams` (Amsterdam) или `fra` (Frankfurt)
- **PostgreSQL on Fly?** — **No** (используем Neon)
- **Deploy now?** — **No** (сначала секреты)

### 3.3 Секреты (токены и БД)

```powershell
fly secrets set `
  DATABASE_URL="postgresql://...из Neon...?sslmode=require" `
  BOT_TOKEN="ваш-токен-от-BotFather" `
  JWT_SECRET="длинная-случайная-строка-минимум-32-символа"
```

### 3.4 Деплой

```powershell
fly deploy
```

Через 2–3 минуты откройте:

```
https://ВАШЕ-ИМЯ.fly.dev
```

В логах должно быть:

```powershell
fly logs
```

```
Telegram: связь OK, бот @...
Telegram bot @... запущен (polling)
```

---

## Шаг 4. Проверка бота

1. Откройте `https://ВАШЕ-ИМЯ.fly.dev`
2. Зарегистрируйтесь → **Training Deck** → купите доступ
3. **Получить код для Telegram** → в боте: `/link 123456`
4. Клиент: `/join КОДГРУППЫ`

---

## Локально vs облако

| | Локально (`npm run dev`) | Облако (Fly.io) |
|--|--------------------------|-----------------|
| URL | http://localhost:3000 | https://имя.fly.dev |
| БД | SQLite | Neon PostgreSQL |
| Бот | Не работает без VPN | Работает |
| Данные | Свои | Свои (другие) |

Можно продолжать править сайт локально, а для бота пользоваться облачным URL.

---

## Обновление после изменений кода

```powershell
git add .
git commit -m "update"
git push
fly deploy
```

---

## Частые проблемы

**Бот молчит после деплоя**  
→ `fly logs` — ищите `Telegram: связь OK`. Если ошибка — проверьте `BOT_TOKEN`.

**502 / приложение не стартует**  
→ `fly logs` — часто неверный `DATABASE_URL` (нужен `?sslmode=require`).

**Render бесплатный** — сервис засыпает, бот перестаёт отвечать. **Fly.io** с `auto_stop_machines = off` для этого лучше.

**Перевыпуск токена бота**  
```powershell
fly secrets set BOT_TOKEN="новый-токен"
```

---

## Быстрый чеклист

- [ ] GitHub — код залит
- [ ] Neon — `DATABASE_URL` скопирован
- [ ] `fly launch` + `fly secrets set`
- [ ] `fly deploy`
- [ ] `fly logs` — бот запущен
- [ ] Сайт открывается, `/start` в Telegram отвечает
