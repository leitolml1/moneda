# Moneda Backend

API de inteligencia de mercado criptográfico para el proyecto Moneda (Crypto Opportunity Agent).

Stack: NestJS 12, TypeScript, Prisma, PostgreSQL, Redis, BullMQ, Swagger, Groq.

## Estructura

```
src/
  app.module.ts         Módulo raíz
  main.ts               Bootstrap de la aplicación
  config/               Configuración y validación de variables de entorno
  common/               Caché, filtros de excepciones, paginación, rate limiting
  infrastructure/       Prisma, Redis, logging, colas BullMQ
  modules/
    auth/               Registro, login, JWT
    market-data/        Cliente CMC, scheduler de recolección
    quantitative/       Detectores, indicadores, scoring, pipeline de persistencia
    agent/              Agente IA con Groq, herramientas tool-calling
    paper-trading/      Carteras simuladas, posiciones, trades
    notifications/      Notificaciones de mercado
    backtesting/        Backtests históricos y métricas de rendimiento
    health/             Health checks de DB y Redis
    scheduler/          Recolección automática programada
```

## Endpoints

Swagger disponible en `GET /docs` cuando el servidor está corriendo.

### Mercado
- `GET /api/market/overview`
- `GET /api/market/assets?limit=100`
- `GET /api/market/assets/:symbol?includeChart=true`
- `GET /api/market/diagnostics`

### Oportunidades cuantitativas
- `GET /api/quantitative/opportunities?limit=100`
- `GET /api/quantitative/opportunities/top?limit=20`
- `GET /api/quantitative/opportunities/:symbol`
- `POST /api/quantitative/analyze` (body: `{ limit? }`)
- `GET /api/quantitative/pipeline/runs?limit=10`

### Agente IA
- `GET /api/agent/status`
- `POST /api/agent/chat` (body: `{ message, contextSymbol?, history? }`)

### Paper Trading
- `GET /api/paper-trading/portfolio`
- `POST /api/paper-trading/positions` (body: `{ symbol, amount, stopLoss?, takeProfit? }`)
- `PATCH /api/paper-trading/positions/:positionId/close`
- `GET /api/paper-trading/trades`
- `POST /api/paper-trading/positions/update-prices`

### Notificaciones
- `GET /api/notifications`
- `GET /api/notifications/unread-count`
- `PATCH /api/notifications/:notificationId/read`
- `PATCH /api/notifications/read-all`

### Backtesting
- `POST /api/backtests` (body: `{ name?, symbol, startDate, endDate, initialCapital, strategy? }`)
- `GET /api/backtests`
- `GET /api/backtests/:id`
- `GET /api/backtests/performance`

### Autenticación
- `POST /auth/register` (body: `{ email, password }`)
- `POST /auth/login` (body: `{ email, password }`)
- `GET /auth/me` (requiere Bearer token)

## Ejecución

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev
npm run start:dev
```

## Tests

```bash
npm test          # Unit tests
npm run test:e2e  # End-to-end tests
npm run test:cov  # Coverage