# Moneda — Crypto Opportunity Agent

**Autonomous AI market intelligence for cryptocurrency opportunity discovery, built for CoinMarketCap API Hackathon Round 2.**

- Track: **AI Agents and Automation**
- Demo: `TODO_ADD_DEMO_URL`
- Video: `TODO_ADD_VIDEO_URL`
- Repository: `TODO_ADD_REPO_URL`
- DoraHacks: `TODO_ADD_DORAHACKS_URL`
- X/Twitter post: `TODO_ADD_X_POST_URL`

> Scores are not probabilities of profit. Paper trading is simulated. This project is not financial advice.

## What it does

Moneda is not a passive crypto dashboard. It continuously collects CoinMarketCap market data, computes deterministic quantitative signals, ranks opportunities, evaluates risk, persists results, and lets users investigate findings through a conversational AI analyst.

The system is designed around one rule: **the LLM explains deterministic outputs; it does not invent market data, indicators, historical results, or profitability claims.**

### Core capabilities

- Collects Top 100 cryptocurrency market data from CoinMarketCap.
- Normalizes listings, global metrics, and historical chart data.
- Calculates EMA, RSI, volatility, momentum, volume ratios, and market-relative behavior.
- Runs five independent detectors:
  - Volume Spike
  - Momentum
  - Breakout
  - Relative Strength
  - Market Anomaly
- Produces a transparent 0–100 opportunity score with weighted components and risk penalties.
- Persists opportunities, detector signals, score breakdowns, candles, indicators, snapshots, and pipeline runs.
- Explains opportunities through a Groq-powered agent with tool calling, citations, and tool traces.
- Sends notifications for strong opportunities, spikes, breakouts, and risk conditions.
- Supports simulated portfolios, positions, trades, stop-loss/take-profit levels, and PnL.
- Runs historical backtests and exposes aggregate performance metrics.

## Architecture

```mermaid
flowchart LR
  CMC[CoinMarketCap API] --> Client[CMC Client<br/>keyless + Pro fallback]
  Client --> Market[Market Data Service<br/>normalize + cache + rate limit]
  Market --> Redis[(Redis<br/>cache / diagnostics)]
  Market --> DB[(PostgreSQL<br/>snapshots + history)]

  Market --> Quant[Quantitative Engine<br/>indicators + detectors]
  Quant --> Score[Scoring Engine<br/>0-100 + risk penalties]
  Score --> Opp[(Opportunities<br/>signals + scores)]
  Quant --> Scheduler[Scheduler + BullMQ queue]
  Scheduler --> Market

  Opp --> Agent[AI Analyst<br/>Groq tool-calling]
  Opp --> Notify[Notifications]
  Opp --> Paper[Paper Trading]
  Opp --> Backtest[Backtesting]

  Agent --> UI[React Frontend]
  Opp --> UI
  Notify --> UI
  Paper --> UI
  Backtest --> UI
```

### Data flow

1. The collector requests listings, global metrics, and chart data from CoinMarketCap.
2. Responses are validated, normalized, cached, rate-limit aware, and persisted.
3. The quantitative engine computes indicators and runs independent detectors.
4. The scoring engine combines normalized evidence into a 0–100 score and a classification.
5. Results are stored with signals, score breakdowns, timestamps, and source metadata.
6. The AI analyst reads those structured results through validated tools.
7. The frontend visualizes scanner data, opportunity detail, charts, notifications, paper trading, and performance.

## Technology stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, TanStack Query, Radix primitives, Lightweight Charts, Vitest |
| Backend | NestJS 12, TypeScript, Swagger/OpenAPI, Zod, Argon2, JWT, Helmet, Throttler, Pino |
| Data | PostgreSQL 17, Prisma 7, Redis 7, BullMQ |
| AI | Groq OpenAI-compatible API, tool calling, structured responses, citations, tool traces |
| Infrastructure | Docker Compose, environment variables, health checks, structured logs |

## Backend modules

| Module | Responsibility |
|--------|----------------|
| `market-data` | CoinMarketCap client, response schemas, caching, rate limiting, diagnostics, scheduled collection |
| `quantitative` | Indicators, five detectors, scoring, pipeline persistence, opportunity history |
| `agent` | Groq tool-calling analyst, structured answers, citations, error handling |
| `paper-trading` | Virtual portfolios, positions, trades, PnL, stop-loss/take-profit |
| `notifications` | Opportunity, volume, breakout, and risk notifications |
| `backtesting` | Historical simulations and aggregate performance metrics |
| `auth` | Registration, login, JWT, user-linked portfolios |
| `scheduler` | Automated recurring market collection |
| `health` | Database and Redis health checks |

## Quantitative model

Base weights are configurable through environment variables:

| Component | Default weight |
|----------|----------------|
| Volume anomaly | 25% |
| Momentum | 25% |
| Relative strength | 20% |
| Trend confirmation | 15% |
| Liquidity and risk | 15% |

Default classifications:

| Score | Classification |
|------:|----------------|
| 80–100 | Strong opportunity candidate |
| 65–79 | Interesting opportunity |
| 45–64 | Watchlist |
| < 45 | Discarded |

The score explains its components and missing data. It is intentionally independent from the LLM and is **not** a probability of profit.

## AI analyst tools

The agent can call tools for:

- `get_market_overview`
- `get_top_opportunities`
- `get_asset_analysis`
- `get_volume_anomalies`
- `get_momentum_signals`
- `get_breakout_candidates`
- `compare_assets`
- `get_market_risk`
- `get_signal_history`
- `explain_opportunity`

Tool arguments are validated, tool failures are handled explicitly, and responses include data sources, timestamps, and traces.

## CoinMarketCap integration

### Keyless mode

Base URL: `https://api.coinmarketcap.com/data-api/v3`

- `GET /cryptocurrency/listing`
- `GET /global-metrics/quotes/latest`
- `GET /cryptocurrency/detail/chart`

### Pro mode

Base URL: `https://pro-api.coinmarketcap.com`

- `GET /v1/cryptocurrency/listings/latest`
- `GET /v1/global-metrics/quotes/latest`
- `GET /v1/cryptocurrency/quotes/historical`

The client supports automatic fallback from unavailable Pro historical data to the keyless chart endpoint.

### What the API enabled

CoinMarketCap data made it possible to build a real market-intelligence loop: Top 100 discovery, global market context, price/volume/market-cap normalization, historical chart inputs for indicators, timestamped opportunity persistence, and evidence-backed AI explanations.

### API limitations

- Keyless access has reduced endpoints and credit constraints.
- Keyless chart data is not full OHLCV; candles are derived from available price/volume/market-cap points.
- Pro historical access may be unavailable on lower tiers, so the client falls back to keyless charts for supported 400/403/404 responses.
- Rate limits and stale data are surfaced through diagnostics instead of being hidden.
- Real request/response evidence must be captured from an authorized run and linked here before submission.

Evidence placeholder: `TODO_ADD_CMC_EVIDENCE`

## API surface

Swagger UI: `http://localhost:3000/docs`  
OpenAPI JSON: `http://localhost:3000/docs/openapi.json`  
Health: `http://localhost:3000/health`

All application endpoints below are prefixed with `/api`.

### Market data

- `GET /api/market/overview`
- `GET /api/market/assets?limit=100`
- `GET /api/market/assets/:symbol?includeChart=true`
- `GET /api/market/diagnostics`

### Quantitative engine

- `GET /api/quantitative/opportunities?limit=100`
- `GET /api/quantitative/opportunities/top?limit=20`
- `GET /api/quantitative/opportunities/:symbol`
- `POST /api/quantitative/analyze`
- `GET /api/quantitative/pipeline/runs?limit=10`

### AI analyst

- `GET /api/agent/status`
- `POST /api/agent/chat`

### Paper trading

- `GET /api/paper-trading/portfolio`
- `POST /api/paper-trading/positions`
- `PATCH /api/paper-trading/positions/:positionId/close`
- `GET /api/paper-trading/trades`
- `POST /api/paper-trading/positions/update-prices`

### Notifications

- `GET /api/notifications`
- `GET /api/notifications/unread-count`
- `PATCH /api/notifications/:notificationId/read`
- `PATCH /api/notifications/read-all`

### Backtesting

- `POST /api/backtests`
- `GET /api/backtests`
- `GET /api/backtests/performance`
- `GET /api/backtests/:id`

### Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

## Quick start

### Docker Compose

```bash
cp .env.example .env
docker compose up -d --build
```

Docker Compose starts PostgreSQL, Redis, and the backend API. Run the frontend separately with `npm run dev`; Vite defaults to `http://localhost:5173`.

Services:

| Service | URL |
|--------|-----|
| Backend API | `http://localhost:3000/api` |
| Swagger | `http://localhost:3000/docs` |
| PostgreSQL | `localhost:5433` |
| Redis | `localhost:6379` |

### Local development

```bash
docker compose up -d postgres redis

cd backend
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev
npm run start:dev

cd ../frontend
npm install
npm run dev
```

## Environment variables

Copy `backend/.env.example` to `backend/.env` and fill in real values. Never commit secrets.

| Variable | Purpose |
|----------|---------|
| `PORT` | Backend port, default `3000` |
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `CMC_API_KEY` | CoinMarketCap Pro key; optional in keyless mode |
| `CMC_KEYLESS` | Enables keyless endpoints and fallback |
| `CMC_BASE_URL` | Pro API base URL |
| `CMC_KEYLESS_BASE_URL` | Keyless data API base URL |
| `CMC_REQUESTS_PER_MINUTE` | Client-side request budget |
| `CMC_COLLECTION_INTERVAL_MINUTES` | Scheduler interval |
| `GROQ_API_KEY` | Groq API key for the AI analyst |
| `GROQ_MODEL` | Groq model identifier |
| `AGENT_LANGUAGE` | AI analyst reply language: `en` (default) or `es` |
| `JWT_SECRET` | JWT signing secret |
| `JWT_EXPIRES_IN` | Token lifetime |
| `SCORE_WEIGHT_*` | Scoring weights |
| `SCORE_THRESHOLD_*` | Classification thresholds |

## Tests and verification

```bash
# Backend
npm run typecheck
npm run lint
npm test
npm run build

# Frontend
npm run typecheck
npm run lint
npm test
npm run build
```

Current verified status at the time of writing:

- Backend: 49 unit tests passing.
- Frontend: 20 unit tests passing.
- Backend and frontend typecheck, lint, and production builds pass.

## Persistence model

Main Prisma models:

- Market data: `Cryptocurrency`, `MarketSnapshot`, `GlobalMarketSnapshot`, `HistoricalCandle`, `MarketIndicator`, `ApiCallLog`
- Intelligence: `PipelineRun`, `Opportunity`, `OpportunitySignal`, `OpportunityScore`
- Users and simulation: `User`, `Portfolio`, `Position`, `SimulatedTrade`, `Notification`
- Validation: `Backtest`, `BacktestResult`

## Architecture decisions

- **Deterministic scoring first, LLM second:** reproducible signals are computed before the agent is involved.
- **CMC credential isolation:** API keys stay in the backend and are never exposed to the frontend.
- **Keyless fallback:** the product can run without a Pro key while clearly documenting reduced data fidelity.
- **Persistence of evidence:** opportunities, signals, scores, candles, indicators, and pipeline runs are stored for auditability.
- **Caching and diagnostics:** frequent reads use Redis; API failures and stale responses are observable through `/api/market/diagnostics`.
- **Typed validation:** Zod schemas validate configuration, request bodies, and external API responses.

## Hackathon checklist

- [x] Working application
- [x] AI Agents and Automation track
- [x] Explicit CoinMarketCap endpoint list
- [x] Explanation of what the API enabled
- [x] Explanation of API limitations
- [x] Deterministic quantitative engine
- [x] AI analyst with validated tools
- [x] Automated tests
- [ ] Public GitHub repository: `TODO_ADD_REPO_URL`
- [ ] Functional deployed demo: `TODO_ADD_DEMO_URL`
- [ ] Screen recording: `TODO_ADD_VIDEO_URL`
- [ ] Real CMC request/response evidence: `TODO_ADD_CMC_EVIDENCE`
- [ ] X/Twitter post with `#BuildwithCMC`: `TODO_ADD_X_POST_URL`
- [ ] DoraHacks submission link: `TODO_ADD_DORAHACKS_URL`

See [HACKATHON.md](./HACKATHON.md) for the submission copy.

## License

`TODO_ADD_LICENSE`

## Disclaimer

Moneda is a hackathon MVP for research and demonstration purposes. It does not provide financial advice. Simulated trades do not use real money, historical backtests use simplified strategies, and all opportunity scores are heuristic signals rather than return predictions.
