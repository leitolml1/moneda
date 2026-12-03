import { keylessGlobalSchema, keylessListingSchema } from './cmc.schemas.js';

const quote = {
  price: 100,
  volume24h: 1_000_000,
  volumePercentChange: 5,
  marketCap: 10_000_000,
  percentChange1h: 0.1,
  percentChange24h: 1.5,
  percentChange7d: 4,
  percentChange30d: 8,
  percentChange60d: null,
  percentChange90d: null,
  percentChange1y: null,
  dominance: 1.2,
  turnover: 0.05,
  fullyDilluttedMarketCap: 12_000_000,
  lastUpdated: '2026-11-23T00:00:00.000Z',
};

describe('CoinMarketCap keyless schemas', () => {
  it('accepts listings where maxSupply is absent', () => {
    const result = keylessListingSchema.parse({
      data: {
        cryptoCurrencyList: [
          {
            id: 1,
            name: 'Bitcoin',
            symbol: 'BTC',
            slug: 'bitcoin',
            cmcRank: 1,
            marketPairCount: 100,
            circulatingSupply: 20_000_000,
            totalSupply: 20_000_000,
            quotes: [quote],
          },
        ],
      },
    });

    expect(result.data.cryptoCurrencyList[0].maxSupply).toBeUndefined();
    expect(result.data.cryptoCurrencyList[0].quotes[0].price).toBe(100);
  });

  it('accepts global metrics where quotes is an array', () => {
    const result = keylessGlobalSchema.parse({
      data: {
        btcDominance: 58.9,
        ethDominance: 10,
        btcDominance24hPercentageChange: 0.1,
        ethDominance24hPercentageChange: 0.2,
        activeCryptoCurrencies: 8000,
        activeMarketPairs: 100000,
        quotes: [
          {
            last_updated: '2026-11-23T00:00:00.000Z',
            totalMarketCap: 2_000_000_000_000,
            totalVolume24H: 50_000_000_000,
            totalMarketCapYesterday: 1_900_000_000_000,
            totalMarketCapYesterdayPercentageChange: 1.1,
            totalVolume24HYesterday: 55_000_000_000,
            totalVolume24HYesterdayPercentageChange: -2.2,
          },
        ],
      },
    });

    expect(result.data.quotes[0].totalMarketCap).toBe(2_000_000_000_000);
  });
});
