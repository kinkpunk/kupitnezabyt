# kupitnezabyt

[![CI](https://github.com/kinkpunk/kupitnezabyt/actions/workflows/ci.yml/badge.svg)](https://github.com/kinkpunk/kupitnezabyt/actions/workflows/ci.yml)

`kupitnezabyt` - PWA-приложение для учета регулярно расходуемых товаров и бытовых запасов.

Сервис помогает хранить персональные категории товаров, отмечать текущие запасы, вовремя проверять остатки и автоматически формировать список покупок. Это не обычный разовый список покупок, а инструмент для управления повторяющимися потребностями: продуктами, лекарствами, косметикой, бытовой химией, товарами для дома, питомцев, автомобиля и хобби.

## Ключевые возможности

- Отслеживание статусов запасов и автоматический расчет даты следующей проверки;
- Автоматически формируемый список покупок без дублей;
- In-app reminders и регулярные проверки запасов;
- Рекомендации связанных товаров и поиск;
- Устанавливаемое PWA с входом через Google-аккаунт (дополнительно: Apple Sign In и email magic link);
- Экспорт данных и удаление аккаунта;
- Совместные списки (collaboration beta).

## Технологический стек

- Веб: Next.js, React, TypeScript, mobile-first browser UI (устанавливаемое PWA).
- Бекэнд: Node.js, TypeScript, Fastify, Prisma ORM, PostgreSQL.
- Опциональная интеграция с Telegram: grammY, Telegram WebApp runtime API.
- Инструменты: pnpm workspaces, Docker Compose, ESLint, Vitest, Playwright
  (browser e2e и визуальные снапшоты).

## Локальный запуск

Требования: Node.js 22 LTS (или версия из `.nvmrc`), pnpm 10 (или версия из
`packageManager`), Docker с поддержкой Docker Compose. Локальный режим
авторизации разрешен только при `NODE_ENV=development`; в production он должен
быть выключен.

### 1. Установить зависимости

```bash
pnpm install
```

### 2. Настроить окружение

```bash
cp .env.example .env
```

Заполнить обязательные переменные по `.env.example`. Не добавляйте реальные
секреты в `.env.example` и не сохраняйте `.env` в репозитории. Назначение
переменных и production-конфигурация — в `docs/DEVELOPMENT.md` и
`docs/DEPLOYMENT.md`.

### 3. Запустить PostgreSQL и Redis

```bash
docker compose up -d postgres redis
```

### 4. Подготовить базу данных

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

### 5. Запустить проект

```bash
pnpm dev
```

После запуска webapp доступен на `http://localhost:3000`, API — на
`http://localhost:3001` (health check: `http://localhost:3001/health`).

Запуск отдельных сервисов и сценарии Docker Compose — см.
`docs/DEVELOPMENT.md`.

## Основные команды

```bash
pnpm dev             # Запуск api и webapp в режиме разработки
pnpm build           # Production-сборка
pnpm typecheck       # Проверка типов
pnpm lint            # Статический анализ
pnpm test            # Unit- и integration-тесты
pnpm test:e2e        # Полный Playwright e2e-сьют
pnpm db:migrate      # Применение локальных миграций
pnpm db:seed         # Добавление стартовых данных
```

Полный список команд и тестовые сьюты — в `docs/DEVELOPMENT.md`.

## Структура репозитория

```text
/
  apps/
    webapp/             # mobile web UI
    api/                # Backend API
    bot/                # optional Telegram-бот
    worker/             # optional Telegram reminder worker
  packages/
    database/           # Prisma schema, migrations и database client
    shared/             # Общие типы и бизнес-логика
  docs/                 # документация проекта
  tests/
    e2e/                # Playwright-сценарии и визуальные снапшоты
  scripts/              # smoke-тесты, preflight БД, обновление linux-снапшотов
  docker-compose.yml
  pnpm-workspace.yaml
  playwright.config.ts
  .env.example
  AGENTS.md
  README.md
```

## Документация

- `docs/PRODUCT_SPEC.md` - продуктовое и техническое задание;
- `docs/API.md` - описание API;
- `docs/ARCHITECTURE.md` - архитектурные решения;
- `docs/IMPLEMENTATION_ROADMAP.md` - roadmap реализации и manual checklist'ы;
- `docs/FINAL_INTEGRATION.md` - финальный MVP integration checklist;
- `docs/DESIGN-SYSTEM.md` - дизайн-токены и правила UI webapp;
- `docs/DEVELOPMENT.md` - локальная разработка и тестирование: команды,
  Docker-сценарии, Playwright-снапшоты;
- `docs/DEPLOYMENT.md` - deployment-индекс: production/staging топология,
  OAuth configuration, smoke-тесты;
- `AGENTS.md` - правила работы Codex и других AI-агентов с репозиторием.

Если реализация расходится с документацией, сначала нужно проверить
`docs/PRODUCT_SPEC.md`, а затем обновить устаревший документ вместе с кодом.

## Приватность

Лекарства, средства гигиены и личные заметки считаются чувствительными
данными: данные изолированы по `userId` и не передаются сторонним AI- и
аналитическим сервисам без согласия. Подробности — в `docs/PRODUCT_SPEC.md`.

## Правила разработки

Правила работы с кодом, тестами и документацией зафиксированы в `AGENTS.md`.
