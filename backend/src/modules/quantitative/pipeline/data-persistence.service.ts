import { Injectable, Logger } from '@nestjs/common';
import { Prisma, CandleInterval, CandleSource } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service.js';
import { MarketDataService } from '../../market-data/market-data.service.js';
import { IndicatorEngine } from '../indicators/indicator-engine.js';
import type { MarketAsset } from '../../market-data/market-data.types.js';
import type { IndicatorOutputs } from '../indicators/indicator-engine.js';

@Injectable()
export class DataPersistenceService {
  private readonly logger = new Logger(DataPersistenceService.name);
  private readonly indicatorEngine = new IndicatorEngine();

  constructor(
    private readonly prisma: PrismaService,
    private readonly marketData: MarketDataService,
  ) {}

  async persistCandlesAndIndicatorsForAsset(
    cryptoId: string,
    cmcId: number,
    range: string,
  ): Promise<{ candles: number; indicators: boolean }> {
    const chartResult = await this.marketData.getChart(cmcId, range);
    const points: Array<{ timestamp: number; price: number; volume: number; marketCap: number }> =
      chartResult.value.points;

    if (points.length === 0) {
      return { candles: 0, indicators: false };
    }

    const interval = this.intervalFromRange(range);

    const closes = points.map((p) => p.price);
    const volumes = points.map((p) => p.volume);
    const highs = closes;
    const lows = closes;

    const indicators: IndicatorOutputs = this.indicatorEngine.calculate({
      closes,
      volumes,
      highs,
      lows,
    });

    // Persistir velas (usar upsert para evitar duplicados)
    for (const point of points) {
      await this.prisma.historicalCandle.upsert({
        where: {
          cryptocurrencyId_interval_openTime: {
            cryptocurrencyId: cryptoId,
            interval,
            openTime: new Date(point.timestamp),
          },
        },
        create: {
          cryptocurrencyId: cryptoId,
          interval,
          openTime: new Date(point.timestamp),
          closeTime: new Date(point.timestamp),
          closeUsd: point.price,
          volumeUsd: point.volume,
          marketCapUsd: point.marketCap,
          source: CandleSource.CMC_QUOTES_HISTORICAL,
          isComplete: true,
        },
        update: {
          closeUsd: point.price,
          volumeUsd: point.volume,
          marketCapUsd: point.marketCap,
        },
      });
    }

    // Persistir indicadores del último punto
    const lastPoint = points[points.length - 1];
    await this.prisma.marketIndicator.upsert({
      where: {
        cryptocurrencyId_timeframe_calculatedAt: {
          cryptocurrencyId: cryptoId,
          timeframe: interval,
          calculatedAt: new Date(lastPoint.timestamp),
        },
      },
      create: {
        cryptocurrencyId: cryptoId,
        timeframe: interval,
        calculatedAt: new Date(lastPoint.timestamp),
        dataPoints: points.length,
        closeOnly: true,
        ema20: indicators.ema20 ?? null,
        ema50: indicators.ema50 ?? null,
        rsi14: indicators.rsi14 ?? null,
        return1d: indicators.return1d ?? null,
        return7d: indicators.return7d ?? null,
        return30d: indicators.return30d ?? null,
        volatility7d: indicators.volatility7d ?? null,
        volatility30d: indicators.volatility30d ?? null,
        drawdown30d: indicators.drawdown30d ?? null,
        volumeRatio7d: indicators.volumeRatio7d ?? null,
        volumeRatio30d: indicators.volumeRatio30d ?? null,
        trendConsistency: indicators.trendConsistency ?? null,
        breakoutDistancePct: indicators.breakoutDistancePct ?? null,
      },
      update: {
        ema20: indicators.ema20 ?? null,
        ema50: indicators.ema50 ?? null,
        rsi14: indicators.rsi14 ?? null,
        return1d: indicators.return1d ?? null,
        return7d: indicators.return7d ?? null,
        return30d: indicators.return30d ?? null,
        volatility7d: indicators.volatility7d ?? null,
        volatility30d: indicators.volatility30d ?? null,
        drawdown30d: indicators.drawdown30d ?? null,
        volumeRatio7d: indicators.volumeRatio7d ?? null,
        volumeRatio30d: indicators.volumeRatio30d ?? null,
        trendConsistency: indicators.trendConsistency ?? null,
        breakoutDistancePct: indicators.breakoutDistancePct ?? null,
      },
    });

    return { candles: points.length, indicators: true };
  }

  async persistGlobalSnapshot(): Promise<void> {
    const result = await this.marketData.getOverview();
    const global = result.value.global;

    await this.prisma.globalMarketSnapshot.upsert({
      where: {
        capturedAt: new Date(),
      },
      create: {
        capturedAt: new Date(),
        totalMarketCapUsd: global.totalMarketCapUsd.toString(),
        totalVolume24hUsd: global.totalVolume24hUsd.toString(),
        btcDominance: global.btcDominance ?? null,
        ethDominance: global.ethDominance ?? null,
        activeCryptocurrencies: global.activeCryptocurrencies ?? null,
        sourceTimestamp: global.lastUpdated ?? null,
      },
      update: {
        totalMarketCapUsd: global.totalMarketCapUsd.toString(),
        totalVolume24hUsd: global.totalVolume24hUsd.toString(),
        btcDominance: global.btcDominance ?? null,
        ethDominance: global.ethDominance ?? null,
        activeCryptocurrencies: global.activeCryptocurrencies ?? null,
        sourceTimestamp: global.lastUpdated ?? null,
      },
    });
  }

  private intervalFromRange(range: string): CandleInterval {
    switch (range) {
      case '1M':
        return CandleInterval.D1;
      case '3M':
        return CandleInterval.D1;
      case '1Y':
        return CandleInterval.D1;
      default:
        return CandleInterval.D1;
    }
  }
}
