import { HttpException, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AppConfigService } from '../../config/app-config.service.js';
import type {
  AssetChange,
  CacheResult,
  MarketAsset,
  MarketOverview,
} from '../market-data/market-data.types.js';
import { MarketDataService } from '../market-data/market-data.service.js';
import { PipelineService } from '../quantitative/pipeline/pipeline.service.js';
import { QuantitativeService } from '../quantitative/quantitative.service.js';
import type {
  DetectorName,
  DetectorResult,
  QuantitativeOpportunity,
} from '../quantitative/quantitative.types.js';
import type {
  AgentCitation,
  AgentHistoryRow,
  AgentLanguage,
  AgentToolContext,
  AgentToolExecution,
  AgentToolRunResult,
} from './agent.types.js';
import type { GroqToolDefinition } from './groq.client.js';

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 20;

const limitSchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
});

const topOpportunitiesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
  min_score: z.coerce.number().min(0).max(100).optional(),
  include_discarded: z.boolean().optional(),
});

const assetAnalysisSchema = z.object({
  symbol: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .transform((value) => value.toUpperCase()),
});

const compareAssetsSchema = z.object({
  symbol_a: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .transform((value) => value.toUpperCase()),
  symbol_b: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .transform((value) => value.toUpperCase()),
});

const signalHistorySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
});

const explainOpportunitySchema = z
  .object({
    opportunity_id: z.string().uuid().optional(),
    symbol: z
      .string()
      .trim()
      .min(1)
      .max(20)
      .transform((value) => value.toUpperCase())
      .optional(),
  })
  .refine((value) => Boolean(value.opportunity_id || value.symbol), {
    message: 'Provide opportunity_id or symbol',
  });

const emptySchema = z.object({});

const TOOL_DEFINITIONS: GroqToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'get_market_overview',
      description:
        'Global crypto market overview from CoinMarketCap: total market cap, 24h volume, BTC/ETH dominance, breadth, and top gainers/losers/volume. Always call this before summarising overall market conditions.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_top_opportunities',
      description:
        'Ranked opportunities from the deterministic quantitative engine (0-100 score, classification, risk level and triggered detectors). Use for questions about the best current candidates.',
      parameters: {
        type: 'object',
        properties: {
          limit: { type: 'number', description: 'Maximum rows (1-20). Default 10.' },
          min_score: {
            type: 'number',
            description: 'Optional minimum score from 0 to 100.',
          },
          include_discarded: {
            type: 'boolean',
            description: 'Include DISCARDED assets. Default false.',
          },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_asset_analysis',
      description:
        'Full deterministic analysis for one asset symbol: price, score, classification, risk, every detector with indicators, conditions and risk warnings, plus the score breakdown.',
      parameters: {
        type: 'object',
        properties: {
          symbol: { type: 'string', description: 'Asset symbol, for example SOL.' },
        },
        required: ['symbol'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_volume_anomalies',
      description:
        'Assets where the volume-spike detector triggered, ranked by detector confidence. Use for unusual volume questions.',
      parameters: {
        type: 'object',
        properties: {
          limit: { type: 'number', description: 'Maximum rows (1-20). Default 10.' },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_momentum_signals',
      description:
        'Assets where the momentum detector triggered, with RSI, EMA and trend evidence. Use for momentum questions.',
      parameters: {
        type: 'object',
        properties: {
          limit: { type: 'number', description: 'Maximum rows (1-20). Default 10.' },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_breakout_candidates',
      description:
        'Breakout signals split into confirmed breakouts (triggered with volume confirmation) and potential candidates near resistance (not confirmed). Never present a potential candidate as confirmed.',
      parameters: {
        type: 'object',
        properties: {
          limit: { type: 'number', description: 'Maximum rows per group (1-20). Default 10.' },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'compare_assets',
      description:
        'Compare two assets side by side using their live deterministic analyses and report deterministic deltas (score, returns, volume ratio, liquidity).',
      parameters: {
        type: 'object',
        properties: {
          symbol_a: { type: 'string', description: 'First asset symbol.' },
          symbol_b: { type: 'string', description: 'Second asset symbol.' },
        },
        required: ['symbol_a', 'symbol_b'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_market_risk',
      description:
        'Aggregated market risk view: breadth, dominance, market-cap change, risk-level counts across analyzed assets, highest-risk symbols and most volatile assets. Use for risk questions.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_signal_history',
      description:
        'Historically persisted opportunity signals from pipeline runs. If persistence is unavailable it falls back to the current live analysis and explicitly marks the fallback.',
      parameters: {
        type: 'object',
        properties: {
          limit: { type: 'number', description: 'Maximum rows (1-20). Default 10.' },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'explain_opportunity',
      description:
        'Explain one opportunity in detail, either by persisted opportunity_id (database history) or by live symbol analysis. Requires at least one of the two.',
      parameters: {
        type: 'object',
        properties: {
          opportunity_id: {
            type: 'string',
            description: 'Persisted opportunity UUID from pipeline history.',
          },
          symbol: { type: 'string', description: 'Asset symbol for a live explanation.' },
        },
        additionalProperties: false,
      },
    },
  },
];

@Injectable()
export class AgentTools {
  private analysisCache: {
    data: QuantitativeOpportunity[];
    expiresAt: number;
  } | null = null;
  private analysisInflight: Promise<QuantitativeOpportunity[]> | null = null;

  constructor(
    private readonly marketData: MarketDataService,
    private readonly quantitative: QuantitativeService,
    private readonly pipeline: PipelineService,
    private readonly config: AppConfigService,
  ) {}

  definitions(): GroqToolDefinition[] {
    return TOOL_DEFINITIONS;
  }

  createContext(contextSymbol: string | undefined, language: AgentLanguage): AgentToolContext {
    let overviewPromise: Promise<CacheResult<MarketOverview>> | undefined;
    let analysisPromise: Promise<QuantitativeOpportunity[]> | undefined;

    const analysis = (): Promise<QuantitativeOpportunity[]> => {
      analysisPromise ??= this.getCachedAnalysis();
      return analysisPromise;
    };

    return {
      contextSymbol,
      language,
      persistenceEnabled: Boolean(this.config.get('DATABASE_URL')),
      getOverview: () => (overviewPromise ??= this.marketData.getOverview()),
      getAnalysis: analysis,
      getAssetAnalysis: async (symbol) => {
        const current = await analysis();
        const found = current.find((item) => item.symbol === symbol);
        return found ?? this.quantitative.getOpportunityBySymbol(symbol);
      },
      getHistory: async (limit) => {
        const rows = await this.pipeline.getRecentOpportunities(limit);
        return rows.map((row) => ({
          ...row,
          detectedAt: row.detectedAt.toISOString(),
        }));
      },
      getOpportunityById: (id) => this.pipeline.getOpportunityById(id),
    };
  }

  async execute(
    name: string,
    rawArguments: unknown,
    context: AgentToolContext,
  ): Promise<AgentToolExecution> {
    const startedAt = Date.now();
    const args =
      rawArguments && typeof rawArguments === 'object' && !Array.isArray(rawArguments)
        ? (rawArguments as Record<string, unknown>)
        : {};

    if (!TOOL_DEFINITIONS.some((definition) => definition.function.name === name)) {
      const unknown = this.localized(
        context.language,
        `Herramienta desconocida: ${name}`,
        `Unknown tool: ${name}`,
      );

      return {
        name,
        arguments: args,
        ok: false,
        durationMs: Date.now() - startedAt,
        summary: unknown,
        payload: { ok: false, error: 'UNKNOWN_TOOL', tool: name },
        citations: [],
        warnings: [unknown],
      };
    }

    try {
      const result = await this.runTool(name, args, context);
      return {
        name,
        arguments: args,
        ok: true,
        durationMs: Date.now() - startedAt,
        summary: result.summary,
        payload: result.payload,
        citations: result.citations,
        warnings: result.warnings,
      };
    } catch (error) {
      const message = this.describeError(error, context.language);
      return {
        name,
        arguments: args,
        ok: false,
        durationMs: Date.now() - startedAt,
        summary: `Error: ${message}`,
        payload: { ok: false, error: 'TOOL_ERROR', tool: name, message },
        citations: [],
        warnings: [message],
      };
    }
  }

  private async runTool(
    name: string,
    args: Record<string, unknown>,
    context: AgentToolContext,
  ): Promise<AgentToolRunResult> {
    switch (name) {
      case 'get_market_overview':
        emptySchema.parse(args);
        return this.marketOverview(context);
      case 'get_top_opportunities':
        return this.topOpportunities(topOpportunitiesSchema.parse(args), context);
      case 'get_asset_analysis':
        return this.assetAnalysis(assetAnalysisSchema.parse(args), context);
      case 'get_volume_anomalies':
        return this.detectorSignals(
          'volume_spike',
          limitSchema.parse(args).limit,
          context,
        );
      case 'get_momentum_signals':
        return this.detectorSignals('momentum', limitSchema.parse(args).limit, context);
      case 'get_breakout_candidates':
        return this.breakoutCandidates(limitSchema.parse(args).limit, context);
      case 'compare_assets':
        return this.compareAssets(compareAssetsSchema.parse(args), context);
      case 'get_market_risk':
        emptySchema.parse(args);
        return this.marketRisk(context);
      case 'get_signal_history':
        return this.signalHistory(signalHistorySchema.parse(args).limit, context);
      case 'explain_opportunity':
        return this.explainOpportunity(explainOpportunitySchema.parse(args), context);
      default:
        throw new Error(`Unsupported tool ${name}`);
    }
  }

  private async getCachedAnalysis(): Promise<QuantitativeOpportunity[]> {
    if (this.analysisCache && this.analysisCache.expiresAt > Date.now()) {
      return this.analysisCache.data;
    }

    if (!this.analysisInflight) {
      this.analysisInflight = this.quantitative
        .analyzeAssets()
        .then((data) => {
          this.analysisCache = {
            data,
            expiresAt:
              Date.now() + this.config.get('ANALYSIS_CACHE_TTL_SECONDS') * 1_000,
          };
          return data;
        })
        .finally(() => {
          this.analysisInflight = null;
        });
    }

    return this.analysisInflight;
  }

  private async marketOverview(context: AgentToolContext): Promise<AgentToolRunResult> {
    const result = await context.getOverview();
    const overview = result.value;

    return {
      payload: {
        ok: true,
        source: 'coinmarketcap',
        asOf: result.fetchedAt,
        stale: result.stale,
        data: {
          totalMarketCapUsd: overview.global.totalMarketCapUsd,
          totalVolume24hUsd: overview.global.totalVolume24hUsd,
          marketCapChange24hPct: overview.global.marketCapChange24hPct,
          volumeChange24hPct: overview.global.volumeChange24hPct,
          btcDominance: overview.global.btcDominance,
          ethDominance: overview.global.ethDominance,
          activeCryptocurrencies: overview.global.activeCryptocurrencies,
          breadth: overview.breadth,
          btc: this.compactAsset(overview.btc),
          eth: this.compactAsset(overview.eth),
          topGainers24h: overview.topGainers24h.map((item) => this.compactChange(item)),
          topLosers24h: overview.topLosers24h.map((item) => this.compactChange(item)),
          topVolume: overview.topVolume.map((item) => this.compactChange(item)),
        },
        warnings: result.warnings,
      },
      summary: this.localized(
        context.language,
        `Vista global: ${overview.breadth.advancing}/${overview.breadth.scanned} al alza, dominancia BTC ${overview.global.btcDominance ?? 'n/a'}%`,
        `Market breadth: ${overview.breadth.advancing}/${overview.breadth.scanned} advancing, BTC dominance ${overview.global.btcDominance ?? 'n/a'}%`,
      ),
      citations: [
        {
          label: this.marketCitationLabel(context.language),
          source: 'coinmarketcap',
          asOf: result.fetchedAt,
          symbols: ['BTC', 'ETH'],
        },
      ],
      warnings: result.warnings,
    };
  }

  private async topOpportunities(
    args: z.infer<typeof topOpportunitiesSchema>,
    context: AgentToolContext,
  ): Promise<AgentToolRunResult> {
    const analysis = await context.getAnalysis();
    const filtered = analysis
      .filter((item) => args.include_discarded || item.classification !== 'DISCARDED')
      .filter((item) => args.min_score === undefined || item.score >= args.min_score)
      .sort((a, b) => b.score - a.score);
    const rows = filtered.slice(0, args.limit);

    return {
      payload: {
        ok: true,
        source: 'quantitative-engine',
        asOf: this.latestDetectedAt(rows, analysis),
        data: {
          analyzedAssets: analysis.length,
          matchingAssets: filtered.length,
          rows: rows.map((item) => this.compactOpportunity(item)),
        },
        warnings: [
          this.localized(
            context.language,
            'El score no es una probabilidad de beneficio; es un ranking determinista.',
            'The score is not a probability of profit; it is a deterministic ranking.',
          ),
        ],
      },
      summary: this.localized(
        context.language,
        `${rows.length} de ${filtered.length} oportunidades; top ${
          rows[0] ? `${rows[0].symbol} ${rows[0].score.toFixed(1)}` : 'n/a'
        }`,
        `${rows.length} of ${filtered.length} opportunities; top ${
          rows[0] ? `${rows[0].symbol} ${rows[0].score.toFixed(1)}` : 'n/a'
        }`,
      ),
      citations: [this.engineCitation(rows.length > 0 ? rows : analysis, context.language)],
      warnings: [
        this.localized(
          context.language,
          'El score no es una probabilidad de beneficio.',
          'The score is not a probability of profit.',
        ),
      ],
    };
  }

  private async assetAnalysis(
    args: z.infer<typeof assetAnalysisSchema>,
    context: AgentToolContext,
  ): Promise<AgentToolRunResult> {
    const opportunity = await context.getAssetAnalysis(args.symbol);

    return {
      payload: {
        ok: true,
        source: 'quantitative-engine',
        asOf: opportunity.detectedAt,
        data: this.detailedOpportunity(opportunity),
        warnings: opportunity.detectors.flatMap((detector) => detector.riskWarnings),
      },
      summary: this.localized(
        context.language,
        `${opportunity.symbol}: score ${opportunity.score.toFixed(1)}, riesgo ${opportunity.riskLevel}, detector principal ${opportunity.primaryDetector}`,
        `${opportunity.symbol}: score ${opportunity.score.toFixed(1)}, risk ${opportunity.riskLevel}, primary detector ${opportunity.primaryDetector}`,
      ),
      citations: [this.engineCitation([opportunity], context.language)],
      warnings: opportunity.detectors.flatMap((detector) => detector.riskWarnings).slice(0, 5),
    };
  }

  private async detectorSignals(
    detector: DetectorName,
    limit: number,
    context: AgentToolContext,
  ): Promise<AgentToolRunResult> {
    const analysis = await context.getAnalysis();
    const signals = analysis
      .map((opportunity) => ({
        opportunity,
        detector: opportunity.detectors.find((item) => item.detector === detector),
      }))
      .filter(
        (item): item is { opportunity: QuantitativeOpportunity; detector: DetectorResult } =>
          Boolean(item.detector?.triggered),
      )
      .sort((a, b) => b.detector.confidence - a.detector.confidence)
      .slice(0, limit);

    const warnings =
      detector === 'volume_spike'
        ? [
            this.localized(
              context.language,
              'Un volumen anómalo no implica una oportunidad rentable.',
              'Abnormal volume does not imply a profitable opportunity.',
            ),
          ]
        : [];

    return {
      payload: {
        ok: true,
        source: 'quantitative-engine',
        asOf: this.latestDetectedAt(
          signals.map((item) => item.opportunity),
          analysis,
        ),
        data: {
          detector,
          analyzedAssets: analysis.length,
          count: signals.length,
          signals: signals.map(({ opportunity, detector: result }) => ({
            symbol: opportunity.symbol,
            name: opportunity.name,
            score: this.round(opportunity.score),
            classification: opportunity.classification,
            riskLevel: opportunity.riskLevel,
            confidence: this.round(result.confidence),
            conditions: result.conditions,
            indicators: this.roundRecord(result.indicators),
            riskWarnings: result.riskWarnings,
          })),
        },
        warnings,
      },
      summary: this.localized(
        context.language,
        `${signals.length} señales de ${detector}${
          signals[0] ? `; mayor confianza ${signals[0].opportunity.symbol}` : ''
        }`,
        `${signals.length} ${detector} signals${
          signals[0] ? `; highest confidence ${signals[0].opportunity.symbol}` : ''
        }`,
      ),
      citations: [this.engineCitation(signals.map((item) => item.opportunity), context.language)],
      warnings,
    };
  }

  private async breakoutCandidates(
    limit: number,
    context: AgentToolContext,
  ): Promise<AgentToolRunResult> {
    const analysis = await context.getAnalysis();
    const entries = analysis
      .map((opportunity) => ({
        opportunity,
        detector: opportunity.detectors.find((item) => item.detector === 'breakout'),
      }))
      .filter(
        (item): item is { opportunity: QuantitativeOpportunity; detector: DetectorResult } =>
          Boolean(item.detector),
      );

    const confirmed = entries
      .filter((item) => item.detector.triggered)
      .sort((a, b) => b.detector.confidence - a.detector.confidence)
      .slice(0, limit);
    const potential = entries
      .filter(
        (item) =>
          !item.detector.triggered &&
          item.detector.conditions.some((condition) =>
            condition.toLowerCase().includes('near resistance'),
          ),
      )
      .sort((a, b) => b.opportunity.score - a.opportunity.score)
      .slice(0, limit);

    const mapRow = (item: {
      opportunity: QuantitativeOpportunity;
      detector: DetectorResult;
    }) => ({
      symbol: item.opportunity.symbol,
      name: item.opportunity.name,
      score: this.round(item.opportunity.score),
      riskLevel: item.opportunity.riskLevel,
      confidence: this.round(item.detector.confidence),
      confirmed: item.detector.triggered,
      conditions: item.detector.conditions,
      indicators: this.roundRecord(item.detector.indicators),
      riskWarnings: item.detector.riskWarnings,
    });

    const involved = [...confirmed, ...potential].map((item) => item.opportunity);

    return {
      payload: {
        ok: true,
        source: 'quantitative-engine',
        asOf: this.latestDetectedAt(involved, analysis),
        data: {
          confirmedBreakouts: confirmed.map(mapRow),
          potentialCandidates: potential.map(mapRow),
        },
        warnings: [
          this.localized(
            context.language,
            'Las rupturas potenciales no están confirmadas por precio y volumen.',
            'Potential breakouts are not confirmed by price and volume.',
          ),
        ],
      },
      summary: this.localized(
        context.language,
        `${confirmed.length} rupturas confirmadas y ${potential.length} candidatos potenciales`,
        `${confirmed.length} confirmed breakouts and ${potential.length} potential candidates`,
      ),
      citations: [this.engineCitation(involved, context.language)],
      warnings: [
        this.localized(
          context.language,
          'Los candidatos potenciales no son rupturas confirmadas.',
          'Potential candidates are not confirmed breakouts.',
        ),
      ],
    };
  }

  private async compareAssets(
    args: z.infer<typeof compareAssetsSchema>,
    context: AgentToolContext,
  ): Promise<AgentToolRunResult> {
    const [first, second] = await Promise.all([
      context.getAssetAnalysis(args.symbol_a),
      context.getAssetAnalysis(args.symbol_b),
    ]);

    const metrics = (opportunity: QuantitativeOpportunity) => {
      const momentum = opportunity.detectors.find((item) => item.detector === 'momentum');
      const volume = opportunity.detectors.find((item) => item.detector === 'volume_spike');

      return {
        symbol: opportunity.symbol,
        name: opportunity.name,
        price: opportunity.price,
        score: this.round(opportunity.score),
        classification: opportunity.classification,
        riskLevel: opportunity.riskLevel,
        primaryDetector: opportunity.primaryDetector,
        return1d: this.roundValue(momentum?.indicators.return1d, 6),
        return7d: this.roundValue(momentum?.indicators.return7d, 6),
        return30d: this.roundValue(momentum?.indicators.return30d, 6),
        rsi14: this.roundValue(momentum?.indicators.rsi14),
        trendConsistency: this.roundValue(momentum?.indicators.trendConsistency),
        volumeRatio: this.roundValue(volume?.indicators.volumeRatio),
        volatility7d: this.roundValue(momentum?.indicators.volatility7d, 6),
        liquidityScore: this.roundValue(
          opportunity.scoreBreakdown.components.liquidity,
        ),
      };
    };

    const a = metrics(first);
    const b = metrics(second);
    const delta = (left: number | null, right: number | null): number | null =>
      left === null || right === null ? null : this.roundValue(left - right, 6);

    const riskRank: Record<string, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, EXTREME: 3 };

    return {
      payload: {
        ok: true,
        source: 'quantitative-engine',
        asOf: this.latestDetectedAt([first, second], [first, second]),
        data: {
          assets: [a, b],
          comparison: {
            higherScore: first.score >= second.score ? first.symbol : second.symbol,
            scoreDelta: this.round(first.score - second.score),
            return7dDelta: delta(a.return7d, b.return7d),
            volumeRatioDelta: delta(a.volumeRatio, b.volumeRatio),
            liquidityScoreDelta: delta(a.liquidityScore, b.liquidityScore),
            lowerRisk:
              (riskRank[first.riskLevel] ?? 0) <= (riskRank[second.riskLevel] ?? 0)
                ? first.symbol
                : second.symbol,
          },
        },
        warnings: [
          this.localized(
            context.language,
            'La comparación usa el análisis determinista actual, no una predicción.',
            'The comparison uses the current deterministic analysis, not a prediction.',
          ),
        ],
      },
      summary: `${first.symbol} ${first.score.toFixed(1)} vs ${second.symbol} ${second.score.toFixed(1)}`,
      citations: [this.engineCitation([first, second], context.language)],
      warnings: [],
    };
  }

  private async marketRisk(context: AgentToolContext): Promise<AgentToolRunResult> {
    const [overviewResult, analysis] = await Promise.all([
      context.getOverview(),
      context.getAnalysis(),
    ]);
    const overview = overviewResult.value;
    const riskCounts: Record<string, number> = {
      LOW: 0,
      MEDIUM: 0,
      HIGH: 0,
      EXTREME: 0,
    };

    for (const opportunity of analysis) {
      riskCounts[opportunity.riskLevel] = (riskCounts[opportunity.riskLevel] ?? 0) + 1;
    }

    const highRisk = analysis
      .filter((item) => item.riskLevel === 'HIGH' || item.riskLevel === 'EXTREME')
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((item) => ({
        symbol: item.symbol,
        score: this.round(item.score),
        riskLevel: item.riskLevel,
        classification: item.classification,
      }));

    const volatile = analysis
      .flatMap((item) => {
        const volatility = this.roundValue(
          item.detectors.find((detector) => detector.detector === 'momentum')?.indicators
            .volatility7d,
          6,
        );

        return volatility === null
          ? []
          : [{ symbol: item.symbol, volatility7d: volatility, riskLevel: item.riskLevel }];
      })
      .sort((a, b) => b.volatility7d - a.volatility7d)
      .slice(0, 5);

    const warnings = [...overviewResult.warnings];

    return {
      payload: {
        ok: true,
        source: 'coinmarketcap+quantitative-engine',
        asOf: this.latestDetectedAt(analysis, analysis, overviewResult.fetchedAt),
        stale: overviewResult.stale,
        data: {
          global: {
            totalMarketCapUsd: overview.global.totalMarketCapUsd,
            marketCapChange24hPct: overview.global.marketCapChange24hPct,
            volumeChange24hPct: overview.global.volumeChange24hPct,
            btcDominance: overview.global.btcDominance,
            ethDominance: overview.global.ethDominance,
          },
          breadth: overview.breadth,
          riskCounts,
          averageScore:
            analysis.length > 0
              ? this.round(
                  analysis.reduce((sum, item) => sum + item.score, 0) / analysis.length,
                )
              : null,
          highRiskAssets: highRisk,
          mostVolatile: volatile,
        },
        warnings,
      },
      summary: this.localized(
        context.language,
        `Riesgo: ${riskCounts.EXTREME} extremo, ${riskCounts.HIGH} alto, ${riskCounts.MEDIUM} medio, ${riskCounts.LOW} bajo`,
        `Risk: ${riskCounts.EXTREME} extreme, ${riskCounts.HIGH} high, ${riskCounts.MEDIUM} medium, ${riskCounts.LOW} low`,
      ),
      citations: [
        {
          label: this.marketCitationLabel(context.language),
          source: 'coinmarketcap',
          asOf: overviewResult.fetchedAt,
        },
        this.engineCitation(analysis, context.language),
      ],
      warnings: [
        ...warnings,
        this.localized(
          context.language,
          'El score no es una probabilidad de beneficio ni una recomendación.',
          'The score is neither a probability of profit nor a recommendation.',
        ),
      ],
    };
  }

  private async signalHistory(
    limit: number,
    context: AgentToolContext,
  ): Promise<AgentToolRunResult> {
    if (!context.persistenceEnabled) {
      return this.liveHistoryFallback(
        limit,
        context,
        this.localized(
          context.language,
          'DATABASE_URL no está configurado',
          'DATABASE_URL is not configured',
        ),
      );
    }

    try {
      const rows = await context.getHistory(limit);
      if (rows.length === 0) {
        return this.liveHistoryFallback(
          limit,
          context,
          this.localized(
            context.language,
            'No hay oportunidades persistidas todavía',
            'No persisted opportunities yet',
          ),
        );
      }

      return {
        payload: {
          ok: true,
          source: 'pipeline-history',
          asOf: this.latestHistoryAt(rows),
          data: { mode: 'persisted', count: rows.length, rows },
        },
        summary: this.localized(
          context.language,
          `${rows.length} señales persistidas; última ${rows[0]?.symbol ?? 'n/a'}`,
          `${rows.length} persisted signals; latest ${rows[0]?.symbol ?? 'n/a'}`,
        ),
        citations: [this.historyCitation(rows, context.language)],
        warnings: [],
      };
    } catch (error) {
      return this.liveHistoryFallback(
        limit,
        context,
        this.localized(
          context.language,
          `El histórico persistido no está disponible (${this.describeError(error, context.language)})`,
          `Persisted history is not available (${this.describeError(error, context.language)})`,
        ),
      );
    }
  }

  private async liveHistoryFallback(
    limit: number,
    context: AgentToolContext,
    reason: string,
  ): Promise<AgentToolRunResult> {
    const analysis = await context.getAnalysis();
    const rows = [...analysis]
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((item) => ({
        id: null,
        symbol: item.symbol,
        name: item.name,
        score: this.round(item.score),
        classification: item.classification,
        riskLevel: item.riskLevel,
        primaryDetector: item.primaryDetector,
        detectedAt: item.detectedAt,
        summary: item.summary,
      }));

    return {
      payload: {
        ok: true,
        source: 'quantitative-engine',
        asOf: this.latestDetectedAt(analysis, analysis),
        data: {
          mode: 'live-fallback',
          reason,
          count: rows.length,
          rows,
        },
        warnings: [
          this.localized(
            context.language,
            `${reason}; se devuelve el análisis actual en vivo, no un histórico.`,
            `${reason}; returning the current live analysis, not history.`,
          ),
        ],
      },
      summary: this.localized(
        context.language,
        `Sin histórico persistido; ${rows.length} señales en vivo`,
        `No persisted history; ${rows.length} live signals`,
      ),
      citations: [this.engineCitation(analysis, context.language)],
      warnings: [
        this.localized(
          context.language,
          `${reason}. Los datos mostrados son el análisis actual, no histórico.`,
          `${reason}. The data shown is the current analysis, not historical.`,
        ),
      ],
    };
  }

  private async explainOpportunity(
    args: z.infer<typeof explainOpportunitySchema>,
    context: AgentToolContext,
  ): Promise<AgentToolRunResult> {
    if (args.opportunity_id) {
      if (!context.persistenceEnabled) {
        throw new Error(
          this.localized(
            context.language,
            'La persistencia no está configurada; usa el argumento symbol para un análisis en vivo',
            'Persistence is not configured; use the symbol argument for a live analysis',
          ),
        );
      }

      const persisted = await context.getOpportunityById(args.opportunity_id);

      return {
        payload: {
          ok: true,
          source: 'pipeline-history',
          asOf: persisted.detectedAt,
          data: { mode: 'persisted', opportunity: persisted },
        },
        summary: this.localized(
          context.language,
          `${persisted.symbol}: score ${persisted.score}, ${persisted.classification}, riesgo ${persisted.riskLevel}`,
          `${persisted.symbol}: score ${persisted.score}, ${persisted.classification}, risk ${persisted.riskLevel}`,
        ),
        citations: [
          {
            label: this.localized(
              context.language,
              'Oportunidad persistida',
              'Persisted opportunity',
            ),
            source: 'pipeline-history',
            asOf: persisted.detectedAt,
            symbols: [persisted.symbol],
          },
        ],
        warnings: [],
      };
    }

    if (!args.symbol) {
      throw new Error('Provide opportunity_id or symbol');
    }

    const opportunity = await context.getAssetAnalysis(args.symbol);

    return {
      payload: {
        ok: true,
        source: 'quantitative-engine',
        asOf: opportunity.detectedAt,
        data: { mode: 'live', opportunity: this.detailedOpportunity(opportunity) },
        warnings: [
          this.localized(
            context.language,
            'Explicación calculada con el análisis determinista actual.',
            'Explanation computed from the current deterministic analysis.',
          ),
        ],
      },
      summary: `${opportunity.symbol}: ${opportunity.summary}`,
      citations: [this.engineCitation([opportunity], context.language)],
      warnings: [],
    };
  }

  private compactAsset(asset: MarketAsset | null) {
    if (!asset) return null;

    return {
      symbol: asset.symbol,
      name: asset.name,
      price: asset.price,
      percentChange1h: asset.percentChange1h,
      percentChange24h: asset.percentChange24h,
      percentChange7d: asset.percentChange7d,
      volume24h: asset.volume24h,
      marketCap: asset.marketCap,
      dominance: asset.dominance,
      lastUpdated: asset.lastUpdated,
    };
  }

  private compactChange(change: AssetChange) {
    return {
      symbol: change.symbol,
      name: change.name,
      price: change.price,
      percentChange24h: change.percentChange24h,
      percentChange7d: change.percentChange7d,
      volume24h: change.volume24h,
      marketCap: change.marketCap,
    };
  }

  private compactOpportunity(opportunity: QuantitativeOpportunity) {
    return {
      symbol: opportunity.symbol,
      name: opportunity.name,
      rank: opportunity.rank,
      price: opportunity.price,
      marketCap: opportunity.marketCap,
      volume24h: opportunity.volume24h,
      score: this.round(opportunity.score),
      classification: opportunity.classification,
      riskLevel: opportunity.riskLevel,
      primaryDetector: opportunity.primaryDetector,
      summary: opportunity.summary,
      detectedAt: opportunity.detectedAt,
      lastUpdated: opportunity.lastUpdated,
      triggeredDetectors: opportunity.detectors
        .filter((detector) => detector.triggered)
        .map((detector) => ({
          detector: detector.detector,
          confidence: this.round(detector.confidence),
          conditions: detector.conditions.slice(0, 3),
          riskWarnings: detector.riskWarnings.slice(0, 2),
        })),
    };
  }

  private detailedOpportunity(opportunity: QuantitativeOpportunity) {
    return {
      ...this.compactOpportunity(opportunity),
      slug: opportunity.slug,
      cmcId: opportunity.cmcId,
      detectors: opportunity.detectors.map((detector) => ({
        detector: detector.detector,
        triggered: detector.triggered,
        confidence: this.round(detector.confidence),
        indicators: this.roundRecord(detector.indicators),
        conditions: detector.conditions,
        riskWarnings: detector.riskWarnings,
        dataQuality: detector.dataQuality,
      })),
      scoreBreakdown: opportunity.scoreBreakdown,
    };
  }

  private engineCitation(
    opportunities: QuantitativeOpportunity[],
    language: AgentLanguage,
  ): AgentCitation {
    return {
      label: this.localized(
        language,
        'Motor cuantitativo determinista',
        'Deterministic quantitative engine',
      ),
      source: 'quantitative-engine',
      asOf: this.latestDetectedAt(opportunities, opportunities),
      symbols: opportunities.slice(0, 12).map((item) => item.symbol),
    };
  }

  private historyCitation(rows: AgentHistoryRow[], language: AgentLanguage): AgentCitation {
    return {
      label: this.localized(language, 'Histórico de pipeline', 'Pipeline history'),
      source: 'pipeline-history',
      asOf: this.latestHistoryAt(rows),
      symbols: rows.slice(0, 12).map((row) => row.symbol),
    };
  }

  private marketCitationLabel(language: AgentLanguage): string {
    return this.localized(
      language,
      'Datos de mercado CoinMarketCap',
      'CoinMarketCap market data',
    );
  }

  private localized(language: AgentLanguage, es: string, en: string): string {
    return language === 'en' ? en : es;
  }

  private latestDetectedAt(
    rows: QuantitativeOpportunity[],
    fallback: QuantitativeOpportunity[],
    minimum?: string,
  ): string {
    const timestamps = [...rows, ...fallback]
      .map((item) => item.detectedAt)
      .filter((value): value is string => Boolean(value));
    if (minimum) timestamps.push(minimum);
    return timestamps.sort().at(-1) ?? new Date().toISOString();
  }

  private latestHistoryAt(rows: AgentHistoryRow[]): string {
    return rows
      .map((row) => row.detectedAt)
      .sort()
      .at(-1) ?? new Date().toISOString();
  }

  private round(value: number, digits = 2): number {
    return Number(value.toFixed(digits));
  }

  private roundValue(value: number | null | undefined, digits = 2): number | null {
    return typeof value === 'number' && Number.isFinite(value)
      ? this.round(value, digits)
      : null;
  }

  private roundRecord(
    record: Record<string, number | null>,
  ): Record<string, number | null> {
    return Object.fromEntries(
      Object.entries(record).map(([key, value]) => [key, this.roundValue(value)]),
    );
  }

  private describeError(error: unknown, language: AgentLanguage = 'en'): string {
    if (error instanceof z.ZodError) {
      return `${this.localized(language, 'Argumentos inválidos', 'Invalid arguments')}: ${error.issues
        .map((issue) => `${issue.path.join('.') || 'args'}: ${issue.message}`)
        .join('; ')}`;
    }

    if (error instanceof HttpException) {
      const response = error.getResponse();

      if (typeof response === 'string') return response;

      if (response && typeof response === 'object') {
        const record = response as Record<string, unknown>;
        const message = Array.isArray(record.message)
          ? record.message.join('; ')
          : typeof record.message === 'string'
            ? record.message
            : error.message;
        const code = typeof record.code === 'string' ? record.code : null;

        return code ? `${code}: ${message}` : message;
      }

      return error.message;
    }

    return error instanceof Error ? error.message : String(error);
  }
}
