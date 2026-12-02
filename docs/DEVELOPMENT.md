# Разработка

Руководство по локальной разработке и тестированию. Быстрый старт и навигация
по документации — в корневом `README.md`.

## Основные команды

```bash
pnpm dev             # Запуск api и webapp в режиме разработки
pnpm build           # Production-сборка
pnpm typecheck       # Проверка типов
pnpm lint            # Статический анализ
pnpm test            # Unit- и integration-тесты
pnpm test:e2e        # Полный Playwright e2e-сьют (все specs из tests/e2e)
pnpm test:integration # DB-backed API integration tests
pnpm smoke:deployment # Smoke deployed API/webapp через HTTPS
pnpm smoke:local     # Smoke локальных Docker-контейнеров api/webapp
pnpm smoke:telegram  # Smoke optional Telegram integration (нужен bot token)

pnpm db:generate     # Генерация Prisma Client
pnpm db:migrate      # Применение локальных миграций
pnpm db:deploy       # Применение production migrations
pnpm db:seed         # Добавление стартовых данных
```

## Переменные окружения

Шаблон локального окружения — `.env.example` (`cp .env.example .env`). Этот
раздел — справочник по назначению переменных; при добавлении или удалении
переменных обновляйте и `.env.example`, и эту таблицу в той же задаче.

| Переменная | Назначение | Обязательна |
| --- | --- | --- |
| `DATABASE_URL` | Подключение к PostgreSQL | Да |
| `REDIS_URL` | Подключение к Redis | Только для legacy/optional queue flows |
| `JWT_SECRET` | Подпись серверной сессии | Да |
| `APP_BASE_URL` | Базовый URL приложения | Да |
| `NEXT_PUBLIC_API_BASE_URL` | URL API для webapp | Да для webapp |
| `API_PORT` | Порт API | Нет |
| `NODE_ENV` | Режим запуска | Да |
| `DEV_AUTH_ENABLED` | Локальная авторизация без провайдера; разрешена только при `NODE_ENV=development` | Только для разработки |
| `EMAIL_FROM` | From-адрес для magic links | Да для email magic link auth |
| `EMAIL_PROVIDER_API_KEY` | API key email-провайдера | Да для email magic link auth |
| `MAGIC_LINK_TOKEN_TTL_MINUTES` | TTL magic link токена | Нет |
| `GOOGLE_CLIENT_ID` | Google OAuth Web Client ID | Только если включен Google sign-in |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Client Secret | Только если включен Google sign-in |
| `GOOGLE_REDIRECT_URI` | Callback URL API для Google OAuth | Только если включен Google sign-in |
| `APPLE_CLIENT_ID` | Apple Services ID / OAuth client id | Только если включен Apple sign-in |
| `APPLE_TEAM_ID` | Apple Developer Team ID | Только если включен Apple sign-in |
| `APPLE_KEY_ID` | Apple private key id | Только если включен Apple sign-in |
| `APPLE_PRIVATE_KEY` | Apple `.p8` private key PEM | Только если включен Apple sign-in |
| `APPLE_REDIRECT_URI` | Callback URL API для Apple OAuth | Только если включен Apple sign-in |
| `TELEGRAM_BOT_TOKEN` | Токен Telegram-бота | Только optional Telegram integration |
| `TELEGRAM_BOT_USERNAME` | Username Telegram-бота | Только optional Telegram integration |
| `TELEGRAM_WEBAPP_URL` | Публичный URL Mini App | Только optional Telegram integration |
| `E2E_BASE_URL` | Origin webapp для Playwright | Нет (default `http://localhost:3000`) |
| `E2E_API_PORT` | Порт API для Playwright | Нет (default `3001`) |
| `LOG_LEVEL` | Уровень логирования | Нет |
| `WORKER_POLL_INTERVAL_MS` | Интервал опроса reminder worker | Нет |
| `REMINDER_BATCH_SIZE` | Размер батча напоминаний | Нет |
| `REMINDER_MAX_ATTEMPTS` | Максимум попыток доставки напоминания | Нет |

Production-набор переменных и настройка OAuth-провайдеров — в
`docs/DEPLOYMENT.md` и deployment-гайдах. Не добавляйте реальные секреты в
`.env.example` и не сохраняйте `.env` в репозитории.

## Запуск отдельных сервисов и Docker Compose

Сервисы можно запускать по отдельности:

```bash
pnpm --filter @kupitnezabyt/webapp dev
pnpm --filter @kupitnezabyt/api dev
pnpm --filter @kupitnezabyt/bot dev
pnpm --filter @kupitnezabyt/worker dev
```

Webapp и API можно поднять через compose profile `app`:

```bash
docker compose --profile app up webapp api
```

Telegram bot и worker вынесены в profile `telegram`, потому что требуют реальный
`TELEGRAM_BOT_TOKEN`, публичный `TELEGRAM_WEBAPP_URL`, доступ к Telegram API и
постоянно запущенный процесс:

```bash
docker compose --profile telegram up bot worker
```

## Тестирование

### E2E и integration-сьюты

`pnpm test:e2e` запускает весь Playwright-сьют против dev webapp/API и
требует локальную PostgreSQL базу, миграции и `DEV_AUTH_ENABLED=true`. Сьют
включает основной продуктовый flow (`web-first-product-flow.spec.ts`),
вспомогательные сценарии (`secondary-flows.spec.ts`, `item-sort.spec.ts`,
`item-reorder.spec.ts`), совместные списки — beta (`workspace-collaboration.spec.ts`)
и визуальные спеки со снапшотами (`*-visual.spec.ts`). `pnpm
test:integration` запускает DB-backed API сценарии с
`RUN_DB_INTEGRATION_TESTS=1`; обычный `pnpm test` остается быстрым и не требует
живой базы.

Для E2E webapp, API и Playwright по умолчанию используют один origin-набор:
`E2E_BASE_URL=http://localhost:3000`,
`NEXT_PUBLIC_API_BASE_URL=http://localhost:3001` и `E2E_API_PORT=3001`.

### Preflight локальной базы

Обе DB-команды начинаются с preflight `scripts/check-local-db.mjs`: если
PostgreSQL недоступен по `DATABASE_URL` (по умолчанию `localhost:5432`), команда
сразу завершается с инструкцией, а не падает внутри тестов или по таймауту.
Поднять базу локально можно так:

```bash
docker compose up -d postgres
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/kupitnezabyt \
  corepack pnpm db:deploy
```

### Запуск тестов внутри Docker

Чтобы проверять код в окружении, близком к CI, поднимите сервисы через
Docker Compose и выполняйте тесты внутри контейнеров:

```bash
# Поднять PostgreSQL, Redis, API и webapp.
docker compose --profile app up -d --wait

# Unit-тесты API внутри контейнера api.
docker compose exec api corepack pnpm test

# DB-backed integration-тесты внутри контейнера api.
docker compose exec api sh -lc \
  "DATABASE_URL=postgresql://postgres:postgres@postgres:5432/kupitnezabyt RUN_DB_INTEGRATION_TESTS=1 corepack pnpm vitest run apps/api/src/db-backed.integration.test.ts"

# Smoke-тест поднятых локальных контейнеров.
pnpm smoke:local
```

### Обновление linux-снапшотов Playwright

Визуальные e2e-спеки (`tests/e2e/*-visual.spec.ts`) сравнивают скриншоты со
снапшотами под ту платформу, где запущен тест. CI работает на linux, поэтому
после изменений, влияющих на визуальные спеки (разметка, стили, шрифты, flow
онбординга), нужно перегенерировать и закоммитить `*-linux.png`. Скрипт

```bash
./scripts/update-linux-snapshots.sh
```

поднимает контейнер `mcr.microsoft.com/playwright`, ставит зависимости,
запускает визуальные спеки с `--update-snapshots`, затем чистый прогон для
проверки и копирует результат обратно в репозиторий. Требует запущенный Docker
и локальную PostgreSQL (как для `pnpm test:e2e`).

Команды в этом документе должны соответствовать `package.json`. При изменении
scripts документацию нужно обновить в той же задаче.
