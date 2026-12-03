import { z } from 'zod';

const numeric = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  });

const proStatusSchema = z
  .object({
    credit_count: z.number().optional(),
    error_code: z.number().optional(),
    error_message: z.string().optional(),
  })
  .optional();

export const keylessListingSchema = z.object({
  data: z.object({
    cryptoCurrencyList: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        symbol: z.string(),
        slug: z.string(),
        cmcRank: numeric,
        marketPairCount: numeric,
        circulatingSupply: numeric,
        totalSupply: numeric,
        maxSupply: numeric.optional(),
        quotes: z
          .array(
            z.object({
              price: numeric,
              volume24h: numeric,
              volumePercentChange: numeric,
              marketCap: numeric,
              percentChange1h: numeric,
              percentChange24h: numeric,
              percentChange7d: numeric,
              percentChange30d: numeric,
              percentChange60d: numeric,
              percentChange90d: numeric,
              percentChange1y: numeric,
              dominance: numeric,
              turnover: numeric,
              fullyDilluttedMarketCap: numeric,
              lastUpdated: z.string().nullish(),
            }),
          )
          .min(1),
      }),
    ),
  }),
});

export type KeylessListing = z.infer<typeof keylessListingSchema>;

export const keylessGlobalSchema = z.object({
  data: z.object({
    btcDominance: numeric,
    ethDominance: numeric,
    btcDominance24hPercentageChange: numeric,
    ethDominance24hPercentageChange: numeric,
    activeCryptoCurrencies: numeric,
    activeMarketPairs: numeric,
    quotes: z
      .array(
        z.object({
          last_updated: z.string().nullish(),
          totalMarketCap: numeric,
          totalVolume24H: numeric,
          totalMarketCapYesterday: numeric,
          totalMarketCapYesterdayPercentageChange: numeric,
          totalVolume24HYesterday: numeric,
          totalVolume24HYesterdayPercentageChange: numeric,
        }),
      )
      .min(1),
  }),
});

export type KeylessGlobal = z.infer<typeof keylessGlobalSchema>;

const chartPointSchema = z.object({
  v: z.array(z.union([z.number(), z.string(), z.null()])).min(3),
  c: z.array(z.union([z.number(), z.string(), z.null()])).optional(),
});

export const keylessChartSchema = z.object({
  data: z.object({
    points: z.record(z.string(), chartPointSchema),
  }),
});

export type KeylessChart = z.infer<typeof keylessChartSchema>;

export const proListingSchema = z.object({
  status: proStatusSchema,
  data: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      symbol: z.string(),
      slug: z.string(),
      cmc_rank: numeric,
      num_market_pairs: numeric,
      circulating_supply: numeric,
      total_supply: numeric,
      max_supply: numeric,
      last_updated: z.string().nullish(),
      quote: z.object({
        USD: z.object({
          price: numeric,
          volume_24h: numeric,
          volume_change_24h: numeric,
          percent_change_1h: numeric,
          percent_change_24h: numeric,
          percent_change_7d: numeric,
          percent_change_30d: numeric,
          percent_change_60d: numeric,
          percent_change_90d: numeric,
          market_cap: numeric,
          market_cap_dominance: numeric,
          fully_diluted_market_cap: numeric,
          last_updated: z.string().nullish(),
        }),
      }),
    }),
  ),
});

export type ProListing = z.infer<typeof proListingSchema>;

export const proGlobalSchema = z.object({
  status: proStatusSchema,
  data: z.object({
    btc_dominance: numeric,
    eth_dominance: numeric,
    btc_dominance_24h_percentage_change: numeric,
    eth_dominance_24h_percentage_change: numeric,
    active_cryptocurrencies: numeric,
    active_market_pairs: numeric,
    quote: z.object({
      USD: z.object({
        total_market_cap: numeric,
        total_volume_24h: numeric,
        total_market_cap_yesterday: numeric,
        total_market_cap_yesterday_percentage_change: numeric,
        total_volume_24h_yesterday: numeric,
        total_volume_24h_yesterday_percentage_change: numeric,
        last_updated: z.string().nullish(),
      }),
    }),
  }),
});

export type ProGlobal = z.infer<typeof proGlobalSchema>;

export const proHistoricalSchema = z.object({
  status: proStatusSchema,
  data: z.object({
    quotes: z.array(
      z.object({
        timestamp: z.string(),
        quote: z.object({
          USD: z.object({
            price: numeric,
            volume_24h: numeric,
            market_cap: numeric,
          }),
        }),
      }),
    ),
  }),
});

export type ProHistorical = z.infer<typeof proHistoricalSchema>;
