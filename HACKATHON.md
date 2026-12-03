# Hackathon Submission — Moneda Crypto Opportunity Agent

## Submission summary

| Field | Value |
|-------|-------|
| Project name | Moneda — Crypto Opportunity Agent |
| Track | AI Agents and Automation |
| Hackathon | CoinMarketCap API Hackathon Round 2 — Build with CMC |
| Tagline | Autonomous market intelligence that finds, scores, explains, and simulates crypto opportunities. |
| Public repository | `TODO_ADD_REPO_URL` |
| Deployed demo | `TODO_ADD_DEMO_URL` |
| Screen recording | `TODO_ADD_VIDEO_URL` |
| DoraHacks submission | `TODO_ADD_DORAHACKS_URL` |
| X/Twitter post | `TODO_ADD_X_POST_URL` |
| Team | `TODO_ADD_TEAM` |
| License | `TODO_ADD_LICENSE` |

> Replace every `TODO_*` placeholder before submitting. Never publish API keys, tokens, passwords, or private endpoints.

## Problem

Crypto markets produce more data than an individual can interpret in real time. A price move or volume spike is not automatically an opportunity: it must be compared against broader market conditions, recent history, liquidity, and risk. Most dashboards show numbers; they do not provide a reproducible, explainable decision loop.

## Solution

Moneda is an autonomous market-intelligence MVP that:

1. Collects Top 100 cryptocurrency data from CoinMarketCap.
2. Normalizes listings, global metrics, and historical chart data.
3. Computes deterministic indicators and five independent detectors.
4. Produces a transparent 0–100 opportunity score with classified results.
5. Persists opportunities, signals, scores, candles, indicators, and pipeline runs.
6. Explains findings through a Groq-powered AI analyst using validated tools.
7. Notifies users about strong signals and risk conditions.
8. Lets users simulate trades and evaluate simplified historical strategies.

The key design principle is separation of concerns: **the quantitative engine detects and scores; the LLM explains and compares**. The agent cannot invent market data or override deterministic calculations.

## Why it matters

- Turns raw CoinMarketCap data into ranked, explainable market observations.
- Makes scoring transparent: every score has components, evidence, and missing-data information.
- Keeps an auditable history of detections and pipeline runs.
- Gives users a conversational way to ask why an asset was flagged.
- Provides paper trading and backtesting without claiming real profitability.

## CoinMarketCap API usage

### Endpoints used

Keyless data API:

- `GET /cryptocurrency/listing`
- `GET /global-metrics/quotes/latest`
- `GET /cryptocurrency/detail/chart`

Pro API:

- `GET /v1/cryptocurrency/listings/latest`
- `GET /v1/global-metrics/quotes/latest`
- `GET /v1/cryptocurrency/quotes/historical`

### How each endpoint is used

| Endpoint | Use in Moneda |
|----------|---------------|
| `GET /cryptocurrency/listing` | Keyless Top 100 discovery: price, volume, market cap, 1h/24h/7d/30d/1y changes, supply, dominance |
| `GET /v1/cryptocurrency/listings/latest` | Pro Top 100 discovery with USD quotes |
| `GET /global-metrics/quotes/latest` | Keyless total market cap, total volume, dominance, active cryptocurrencies, market-pair count |
| `GET /v1/global-metrics/quotes/latest` | Pro global market context with USD conversion |
| `GET /cryptocurrency/detail/chart` | Keyless historical price/volume/market-cap points used for charts and indicator inputs |
| `GET /v1/cryptocurrency/quotes/historical` | Pro daily historical quotes for backtesting and indicator inputs |

### Real request/response evidence

Placeholder: `TODO_ADD_CMC_EVIDENCE`

Before submitting, paste sanitized evidence here:

- Request URL without secret keys.
- Request headers with API key redacted.
- Representative response payload or trimmed excerpt.
- Timestamp and mode used: keyless or Pro.
- Short note explaining which product feature consumed that response.

Do not paste real API keys or private credentials.

### What the API enabled

Without CoinMarketCap data, Moneda would have no normalized cross-market source for discovery, global context, historical behavior, and comparison. The API enabled:

- A real Top 100 universe instead of hardcoded assets.
- Market-wide context for relative-strength and anomaly detection.
- Historical points for EMA, RSI, volatility, and breakout logic.
- Timestamped records that make explanations auditable.
- Keyless operation for broad accessibility and Pro enhancement when available.

### Limitations and integration difficulties

- Keyless mode exposes a reduced endpoint set and has credit/request constraints.
- Keyless chart responses are not full OHLCV candles; Moneda derives candle-like points from available price, volume, and market-cap values.
- Pro historical endpoints may return 400, 403, or 404 on restricted plans; the client detects these cases and falls back to keyless chart data.
- Data can be stale or incomplete; the client validates schemas, tracks diagnostics, and exposes stale-data warnings.
- Rate limits are handled with a client-side budget, retries with exponential backoff, and caching.
- Historical backtests are simplified MVP simulations and are not a promise of future returns.

## Product walkthrough for the demo video

Suggested 2–3 minute script:

1. **Overview (20s):** show the dashboard and state the problem: too much market noise, not enough explainable signals.
2. **Scanner (30s):** show Top 100 assets, 24h changes, volume, sorting/filtering, and market context.
3. **Opportunities (40s):** open an opportunity, show score, classification, detectors, risk warnings, and score components.
4. **Chart (20s):** show the historical chart and explain that indicators are computed from CoinMarketCap-derived data.
5. **AI Analyst (40s):** ask: “Why was this asset flagged and what are the risks?” Show citations and tool traces.
6. **Paper trading (20s):** open a simulated position and show PnL.
7. **Notifications/performance (20s):** show unread signals and aggregate backtest metrics.
8. **Close (10s):** state the track, CMC endpoints used, and that scores are not profit probabilities.

## Architecture summary

```mermaid
flowchart LR
  CMC[CoinMarketCap API] --> Client[CMC client<br/>keyless + Pro]
  Client --> Market[Market data service<br/>validate + cache + rate limit]
  Market --> PG[(PostgreSQL)]
  Market --> Redis[(Redis)]
  Market --> Quant[Quantitative engine]
  Quant --> Score[Scoring engine]
  Score --> Opp[Opportunities + signals]
  Opp --> Agent[Groq AI analyst]
  Opp --> Notifications
  Opp --> Paper[Paper trading]
  Opp --> Backtests
  Agent --> UI[React frontend]
  Opp --> UI
  Notifications --> UI
  Paper --> UI
  Backtests --> UI
```

### Main modules

- `market-data`: CMC integration, normalization, validation, caching, diagnostics, scheduler.
- `quantitative`: indicators, detectors, scoring, persistence pipeline.
- `agent`: Groq tool-calling analyst with citations and traces.
- `paper-trading`: virtual portfolios, positions, trades, and PnL.
- `notifications`: signal and risk alerts.
- `backtesting`: historical simulations and aggregate metrics.
- `auth`: registration, login, and JWT.
- `health`: database and Redis readiness.

## Feature-to-requirement mapping

| Requirement | Implementation |
|-------------|----------------|
| Collect crypto market data from CoinMarketCap | Centralized CMC client with keyless and Pro modes |
| Analyze Top 100 by market cap | Configurable analysis asset limit, default 100 |
| Calculate quantitative indicators | EMA 20/50, RSI, volatility, momentum, volume ratios |
| Detect abnormal price/volume movements | Volume Spike and Market Anomaly detectors |
| Identify momentum/breakout conditions | Momentum and Breakout detectors |
| Compare assets against broader market | Relative Strength detector and global metrics |
| Generate opportunity scores | Deterministic 0–100 scoring engine with weighted components |
| Evaluate liquidity and market risks | Risk penalties, warnings, and classification thresholds |
| Rank detected opportunities | Ranked opportunity endpoints and frontend table |
| Explain detections | Score breakdowns, evidence, and AI analyst explanations |
| Notify users | Notification module with unread count and read states |
| Conversational investigation | Groq agent with validated tools, citations, and traces |
| Simulate trading | Paper-trading portfolios, positions, trades, PnL, stop-loss/take-profit |
| Evaluate historical performance | Backtests and aggregate performance metrics |
| Never fabricate data | Schemas validate external responses; LLM consumes structured engine output only |

## Validation performed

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

Status at the time of writing:

- Backend: 49 unit tests passing.
- Frontend: 20 unit tests passing.
- Typecheck, lint, and production builds pass for both projects.

## Hackathon compliance checklist

- [x] Track selected: AI Agents and Automation
- [x] Functional application
- [x] Explicit CoinMarketCap endpoint list
- [x] Explanation of what the API enabled
- [x] Explanation of API limitations and integration difficulties
- [x] Architecture documentation
- [x] API documentation via Swagger/OpenAPI
- [x] Automated tests
- [ ] Public GitHub repository: `TODO_ADD_REPO_URL`
- [ ] Deployed demo: `TODO_ADD_DEMO_URL`
- [ ] Screen recording: `TODO_ADD_VIDEO_URL`
- [ ] Real CMC request/response evidence: `TODO_ADD_CMC_EVIDENCE`
- [ ] X/Twitter post with `#BuildwithCMC`: `TODO_ADD_X_POST_URL`
- [ ] DoraHacks submission link: `TODO_ADD_DORAHACKS_URL`

## DoraHacks description draft

Moneda is an autonomous crypto market-intelligence agent built for the CoinMarketCap API Hackathon. It collects Top 100 market data and global metrics from CoinMarketCap, computes deterministic indicators and five independent detectors, ranks opportunities with a transparent 0–100 score, and lets users investigate findings through a Groq-powered analyst with validated tools, citations, and traces. Users can receive alerts, simulate trades, and run simplified historical backtests. The LLM explains structured quantitative outputs instead of inventing signals. Scores are not profit probabilities and all trading is simulated.

## X/Twitter post draft

```text
Built Moneda for #BuildwithCMC: an AI market intelligence agent that turns CoinMarketCap data into ranked, explainable crypto opportunities.

It detects volume spikes, momentum, breakouts and anomalies, explains them with a tool-calling AI analyst, and supports paper trading + backtests.

Track: AI Agents and Automation
Demo: TODO_ADD_DEMO_URL
DoraHacks: TODO_ADD_DORAHACKS_URL
```

## Final notes

- Replace all `TODO_*` placeholders with real links and evidence.
- Attach a sanitized API evidence excerpt to the submission; never include secret keys.
- Keep the disclaimer visible: educational hackathon MVP, not financial advice.
