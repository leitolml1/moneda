import { z } from 'zod';

const booleanFromEnv = (defaultValue: boolean) =>
  z
    .preprocess(
      (value) => (typeof value === 'boolean' ? String(value) : value),
      z.enum(['true', 'false']).default(defaultValue ? 'true' : 'false'),
    )
    .transform((value) => value === 'true');

const optionalBooleanFromEnv = z
  .preprocess(
    (value) => (value === '' ? undefined : typeof value === 'boolean' ? String(value) : value),
    z.enum(['true', 'false']).optional(),
  )
  .transform((value) => (value === undefined ? undefined : value === 'true'));

const optionalString = z
  .preprocess((value) => (value === '' ? undefined : value), z.string().trim().min(1).optional());

const optionalStringMin = (min: number) =>
  z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().trim().min(min).optional(),
  );

const percent = z.coerce.number().min(0).max(100);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(3000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  TRUST_PROXY: booleanFromEnv(false),

  DATABASE_URL: optionalString,
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  REDIS_KEY_PREFIX: z.string().min(1).default('moneda:'),

  CMC_API_KEY: optionalString,
  CMC_KEYLESS: optionalBooleanFromEnv,
  CMC_BASE_URL: z.string().url().default('https://pro-api.coinmarketcap.com'),
  CMC_KEYLESS_BASE_URL: z
    .string()
    .url()
    .default('https://api.coinmarketcap.com/data-api/v3'),
  CMC_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
  CMC_MAX_RETRIES: z.coerce.number().int().min(0).max(8).default(3),
  CMC_REQUESTS_PER_MINUTE: z.coerce.number().int().min(1).max(1200).optional(),
  CMC_COLLECTION_INTERVAL_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  CMC_BACKFILL_DAYS: z.coerce.number().int().min(30).max(3650).default(365),
  CMC_MONTHLY_CREDIT_BUDGET: z.coerce.number().int().min(0).default(14000),
  CMC_MIN_CREDITS_RESERVE: z.coerce.number().int().min(0).default(500),

  MARKET_CACHE_TTL_SECONDS: z.coerce.number().int().min(5).max(3600).default(60),
  CHART_CACHE_TTL_SECONDS: z.coerce.number().int().min(30).max(86400).default(900),
  ANALYSIS_CACHE_TTL_SECONDS: z.coerce.number().int().min(10).max(3600).default(180),
  ANALYSIS_ASSET_LIMIT: z.coerce.number().int().min(10).max(250).default(100),
  ANALYSIS_ENRICH_LIMIT: z.coerce.number().int().min(0).max(50).default(15),
  ANALYSIS_ENABLE_CHARTS: booleanFromEnv(true),
  ANALYSIS_CHART_RANGE: z.enum(['1M', '3M', '1Y']).default('1Y'),

  SCORE_WEIGHT_VOLUME: z.coerce.number().min(0).max(1).default(0.25),
  SCORE_WEIGHT_MOMENTUM: z.coerce.number().min(0).max(1).default(0.25),
  SCORE_WEIGHT_RELATIVE_STRENGTH: z.coerce.number().min(0).max(1).default(0.2),
  SCORE_WEIGHT_TREND: z.coerce.number().min(0).max(1).default(0.15),
  SCORE_WEIGHT_LIQUIDITY: z.coerce.number().min(0).max(1).default(0.15),
  SCORE_THRESHOLD_STRONG: percent.default(80),
  SCORE_THRESHOLD_INTERESTING: percent.default(65),
  SCORE_THRESHOLD_WATCHLIST: percent.default(45),

  DETECTOR_MIN_CONFIDENCE: z.coerce.number().int().min(0).max(100).default(30),
  DETECTOR_VOLUME_SPIKE_THRESHOLD: z.coerce.number().min(1).max(100).default(2),
  DETECTOR_RSI_OVERBOUGHT: z.coerce.number().int().min(50).max(100).default(70),
  DETECTOR_RSI_OVERSOLD: z.coerce.number().int().min(0).max(50).default(30),
  DETECTOR_MIN_RETURN_7D: z.coerce.number().min(0).max(1).default(0.02),
  DETECTOR_BREAKOUT_THRESHOLD: z.coerce.number().min(0).max(100).default(2),
  DETECTOR_VOLUME_CONFIRMATION_MULTIPLIER: z.coerce.number().min(1).max(10).default(1.5),
  DETECTOR_MIN_OUTPERFORMANCE: z.coerce.number().min(0).max(1).default(0.02),
  DETECTOR_PRICE_CHANGE_THRESHOLD: z.coerce.number().min(0).max(1).default(0.05),
  DETECTOR_VOLATILITY_THRESHOLD: z.coerce.number().min(0).max(1).default(0.1),

  GROQ_API_KEY: optionalString,
  GROQ_BASE_URL: z.string().url().default('https://api.groq.com/openai/v1'),
  GROQ_MODEL: z.string().min(1).default('openai/gpt-oss-120b'),
  GROQ_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  GROQ_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  AGENT_LANGUAGE: z.enum(['es', 'en']).default('es'),
  AGENT_VERDICT_CACHE_TTL_SECONDS: z.coerce.number().int().min(30).max(3600).default(300),

  JWT_SECRET: optionalStringMin(32),
  JWT_EXPIRES_IN: z.string().min(1).default('12h'),
  SEED_DEMO_EMAIL: optionalString,
  SEED_DEMO_PASSWORD: optionalString,
  INTERNAL_API_KEY: optionalString,
});

export type ParsedEnv = z.infer<typeof envSchema>;
export type AppEnv = Omit<ParsedEnv, 'CMC_KEYLESS' | 'CMC_REQUESTS_PER_MINUTE'> & {
  CMC_KEYLESS: boolean;
  CMC_REQUESTS_PER_MINUTE: number;
};

export function validateEnv(raw: Record<string, unknown>): AppEnv {
  const parsed = envSchema.safeParse(raw);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const env = parsed.data;
  const keyless = env.CMC_KEYLESS ?? !env.CMC_API_KEY;

  if (!keyless && !env.CMC_API_KEY) {
    throw new Error('CMC_KEYLESS=false requires CMC_API_KEY to be set');
  }

  const weightSum =
    env.SCORE_WEIGHT_VOLUME +
    env.SCORE_WEIGHT_MOMENTUM +
    env.SCORE_WEIGHT_RELATIVE_STRENGTH +
    env.SCORE_WEIGHT_TREND +
    env.SCORE_WEIGHT_LIQUIDITY;

  if (Math.abs(weightSum - 1) > 0.001) {
    throw new Error(`Scoring weights must sum to 1 (got ${weightSum.toFixed(4)})`);
  }

  if (env.SCORE_THRESHOLD_STRONG <= env.SCORE_THRESHOLD_INTERESTING) {
    throw new Error('SCORE_THRESHOLD_STRONG must be greater than SCORE_THRESHOLD_INTERESTING');
  }

  if (env.SCORE_THRESHOLD_INTERESTING <= env.SCORE_THRESHOLD_WATCHLIST) {
    throw new Error('SCORE_THRESHOLD_INTERESTING must be greater than SCORE_THRESHOLD_WATCHLIST');
  }

  if (Boolean(env.SEED_DEMO_EMAIL) !== Boolean(env.SEED_DEMO_PASSWORD)) {
    throw new Error('SEED_DEMO_EMAIL and SEED_DEMO_PASSWORD must be set together');
  }

  if (env.SEED_DEMO_PASSWORD && env.SEED_DEMO_PASSWORD.length < 8) {
    throw new Error('SEED_DEMO_PASSWORD must be at least 8 characters long');
  }

  return {
    ...env,
    CMC_API_KEY: keyless ? undefined : env.CMC_API_KEY,
    CMC_KEYLESS: keyless,
    CMC_REQUESTS_PER_MINUTE: env.CMC_REQUESTS_PER_MINUTE ?? (keyless ? 20 : 40),
  };
}
