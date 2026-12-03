-- CreateEnum
CREATE TYPE "PipelineRunType" AS ENUM ('COLLECTION', 'BACKFILL', 'ANALYSIS');

-- CreateEnum
CREATE TYPE "PipelineRunStatus" AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED', 'PARTIAL', 'SKIPPED');

-- CreateEnum
CREATE TYPE "OpportunityClassification" AS ENUM ('STRONG', 'INTERESTING', 'WATCHLIST', 'DISCARDED');

-- CreateEnum
CREATE TYPE "OpportunityStatus" AS ENUM ('ACTIVE', 'INVALIDATED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'EXTREME');

-- CreateEnum
CREATE TYPE "DetectorType" AS ENUM ('VOLUME_SPIKE', 'MOMENTUM', 'BREAKOUT', 'RELATIVE_STRENGTH', 'MARKET_ANOMALY');

-- CreateEnum
CREATE TYPE "CandleInterval" AS ENUM ('M15', 'H1', 'H4', 'D1', 'W1');

-- CreateEnum
CREATE TYPE "CandleSource" AS ENUM ('CMC_OHLCV', 'CMC_QUOTES_HISTORICAL');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateTable
CREATE TABLE "cryptocurrencies" (
    "id" UUID NOT NULL,
    "cmcId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "rank" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cryptocurrencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_snapshots" (
    "id" UUID NOT NULL,
    "cryptocurrencyId" UUID NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL,
    "priceUsd" DECIMAL(38,18) NOT NULL,
    "volume24hUsd" DECIMAL(38,18) NOT NULL,
    "marketCapUsd" DECIMAL(38,18) NOT NULL,
    "percentChange1h" DECIMAL(10,4),
    "percentChange24h" DECIMAL(10,4),
    "percentChange7d" DECIMAL(10,4),
    "circulatingSupply" DECIMAL(38,8),
    "totalSupply" DECIMAL(38,8),
    "maxSupply" DECIMAL(38,8),
    "numMarketPairs" INTEGER,
    "cmcRank" INTEGER,
    "sourceTimestamp" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "market_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "global_market_snapshots" (
    "id" UUID NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL,
    "totalMarketCapUsd" DECIMAL(38,18) NOT NULL,
    "totalVolume24hUsd" DECIMAL(38,18) NOT NULL,
    "btcDominance" DECIMAL(10,4),
    "ethDominance" DECIMAL(10,4),
    "fearGreedValue" INTEGER,
    "fearGreedClassification" TEXT,
    "activeCryptocurrencies" INTEGER,
    "sourceTimestamp" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "global_market_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historical_candles" (
    "id" UUID NOT NULL,
    "cryptocurrencyId" UUID NOT NULL,
    "interval" "CandleInterval" NOT NULL,
    "openTime" TIMESTAMP(3) NOT NULL,
    "closeTime" TIMESTAMP(3),
    "openUsd" DECIMAL(38,18),
    "highUsd" DECIMAL(38,18),
    "lowUsd" DECIMAL(38,18),
    "closeUsd" DECIMAL(38,18) NOT NULL,
    "volumeUsd" DECIMAL(38,18) NOT NULL,
    "marketCapUsd" DECIMAL(38,18),
    "source" "CandleSource" NOT NULL,
    "isComplete" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historical_candles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_indicators" (
    "id" UUID NOT NULL,
    "cryptocurrencyId" UUID NOT NULL,
    "timeframe" "CandleInterval" NOT NULL DEFAULT 'D1',
    "calculatedAt" TIMESTAMP(3) NOT NULL,
    "dataPoints" INTEGER NOT NULL,
    "closeOnly" BOOLEAN NOT NULL DEFAULT false,
    "ema20" DECIMAL(38,18),
    "ema50" DECIMAL(38,18),
    "rsi14" DECIMAL(10,4),
    "return1d" DECIMAL(12,6),
    "return7d" DECIMAL(12,6),
    "return30d" DECIMAL(12,6),
    "volatility7d" DECIMAL(12,6),
    "volatility30d" DECIMAL(12,6),
    "drawdown30d" DECIMAL(12,6),
    "volumeRatio7d" DECIMAL(12,4),
    "volumeRatio30d" DECIMAL(12,4),
    "relativeStrengthBtc7d" DECIMAL(12,6),
    "relativeStrengthBtc30d" DECIMAL(12,6),
    "trendConsistency" DECIMAL(10,4),
    "breakoutDistancePct" DECIMAL(12,4),
    "metrics" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "market_indicators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pipeline_runs" (
    "id" UUID NOT NULL,
    "type" "PipelineRunType" NOT NULL,
    "status" "PipelineRunStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "assetsProcessed" INTEGER NOT NULL DEFAULT 0,
    "opportunitiesFound" INTEGER NOT NULL DEFAULT 0,
    "creditsUsed" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "stats" JSONB,

    CONSTRAINT "pipeline_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunities" (
    "id" UUID NOT NULL,
    "cryptocurrencyId" UUID NOT NULL,
    "pipelineRunId" UUID,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "OpportunityStatus" NOT NULL DEFAULT 'ACTIVE',
    "classification" "OpportunityClassification" NOT NULL,
    "score" DECIMAL(5,2) NOT NULL,
    "riskLevel" "RiskLevel" NOT NULL,
    "primaryDetector" "DetectorType" NOT NULL,
    "summary" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "opportunities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunity_signals" (
    "id" UUID NOT NULL,
    "opportunityId" UUID NOT NULL,
    "type" "DetectorType" NOT NULL,
    "confidence" DECIMAL(5,2) NOT NULL,
    "metrics" JSONB NOT NULL,
    "conditions" JSONB NOT NULL,
    "riskWarnings" JSONB NOT NULL,
    "dataQuality" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "opportunity_signals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunity_scores" (
    "id" UUID NOT NULL,
    "opportunityId" UUID NOT NULL,
    "score" DECIMAL(5,2) NOT NULL,
    "classification" "OpportunityClassification" NOT NULL,
    "components" JSONB NOT NULL,
    "effectiveWeights" JSONB NOT NULL,
    "penalties" JSONB NOT NULL,
    "missingComponents" JSONB NOT NULL,
    "correlationAdjustment" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "opportunity_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "api_call_logs" (
    "id" UUID NOT NULL,
    "requestId" TEXT,
    "endpoint" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'GET',
    "statusCode" INTEGER,
    "durationMs" INTEGER NOT NULL,
    "creditCount" INTEGER NOT NULL DEFAULT 0,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_call_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cryptocurrencies_cmcId_key" ON "cryptocurrencies"("cmcId");

-- CreateIndex
CREATE UNIQUE INDEX "cryptocurrencies_slug_key" ON "cryptocurrencies"("slug");

-- CreateIndex
CREATE INDEX "cryptocurrencies_symbol_idx" ON "cryptocurrencies"("symbol");

-- CreateIndex
CREATE INDEX "cryptocurrencies_rank_idx" ON "cryptocurrencies"("rank");

-- CreateIndex
CREATE INDEX "market_snapshots_cryptocurrencyId_capturedAt_idx" ON "market_snapshots"("cryptocurrencyId", "capturedAt" DESC);

-- CreateIndex
CREATE INDEX "market_snapshots_capturedAt_idx" ON "market_snapshots"("capturedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "market_snapshots_cryptocurrencyId_capturedAt_key" ON "market_snapshots"("cryptocurrencyId", "capturedAt");

-- CreateIndex
CREATE UNIQUE INDEX "global_market_snapshots_capturedAt_key" ON "global_market_snapshots"("capturedAt");

-- CreateIndex
CREATE INDEX "global_market_snapshots_capturedAt_idx" ON "global_market_snapshots"("capturedAt" DESC);

-- CreateIndex
CREATE INDEX "historical_candles_cryptocurrencyId_interval_openTime_idx" ON "historical_candles"("cryptocurrencyId", "interval", "openTime" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "historical_candles_cryptocurrencyId_interval_openTime_key" ON "historical_candles"("cryptocurrencyId", "interval", "openTime");

-- CreateIndex
CREATE INDEX "market_indicators_cryptocurrencyId_calculatedAt_idx" ON "market_indicators"("cryptocurrencyId", "calculatedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "market_indicators_cryptocurrencyId_timeframe_calculatedAt_key" ON "market_indicators"("cryptocurrencyId", "timeframe", "calculatedAt");

-- CreateIndex
CREATE INDEX "pipeline_runs_type_startedAt_idx" ON "pipeline_runs"("type", "startedAt" DESC);

-- CreateIndex
CREATE INDEX "opportunities_status_score_idx" ON "opportunities"("status", "score" DESC);

-- CreateIndex
CREATE INDEX "opportunities_detectedAt_idx" ON "opportunities"("detectedAt" DESC);

-- CreateIndex
CREATE INDEX "opportunities_cryptocurrencyId_status_idx" ON "opportunities"("cryptocurrencyId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "opportunities_cryptocurrencyId_detectedAt_key" ON "opportunities"("cryptocurrencyId", "detectedAt");

-- CreateIndex
CREATE INDEX "opportunity_signals_opportunityId_idx" ON "opportunity_signals"("opportunityId");

-- CreateIndex
CREATE INDEX "opportunity_signals_type_createdAt_idx" ON "opportunity_signals"("type", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "opportunity_scores_opportunityId_key" ON "opportunity_scores"("opportunityId");

-- CreateIndex
CREATE INDEX "api_call_logs_requestedAt_idx" ON "api_call_logs"("requestedAt" DESC);

-- CreateIndex
CREATE INDEX "api_call_logs_endpoint_requestedAt_idx" ON "api_call_logs"("endpoint", "requestedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- AddForeignKey
ALTER TABLE "market_snapshots" ADD CONSTRAINT "market_snapshots_cryptocurrencyId_fkey" FOREIGN KEY ("cryptocurrencyId") REFERENCES "cryptocurrencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historical_candles" ADD CONSTRAINT "historical_candles_cryptocurrencyId_fkey" FOREIGN KEY ("cryptocurrencyId") REFERENCES "cryptocurrencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market_indicators" ADD CONSTRAINT "market_indicators_cryptocurrencyId_fkey" FOREIGN KEY ("cryptocurrencyId") REFERENCES "cryptocurrencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_cryptocurrencyId_fkey" FOREIGN KEY ("cryptocurrencyId") REFERENCES "cryptocurrencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_pipelineRunId_fkey" FOREIGN KEY ("pipelineRunId") REFERENCES "pipeline_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_signals" ADD CONSTRAINT "opportunity_signals_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_scores" ADD CONSTRAINT "opportunity_scores_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
