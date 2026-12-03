import type { MarketAsset, QuantitativeOpportunity } from '../api/types.js';

export type FilterId = 'ALL' | 'OPP' | 'L1' | 'DEFI' | 'MEMES';
export type AssetCategory = 'L1' | 'DEFI' | 'MEMES' | 'OTHER';

const L1_SYMBOLS = new Set([
  'BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'AVAX', 'DOT', 'TRX', 'LINK',
  'NEAR', 'ATOM', 'ICP', 'HBAR', 'XLM', 'ETC', 'XMR', 'TON', 'TIA', 'APT',
  'OP', 'ARB', 'STX', 'SUI', 'SEI', 'BCH', 'LTC', 'DOGE', 'FIL',
]);

const DEFI_AI_SYMBOLS = new Set([
  'UNI', 'AAVE', 'MKR', 'INJ', 'GRT', 'RNDR', 'RENDER', 'IMX', 'PEPE',
]);

const MEME_SYMBOLS = new Set(['DOGE', 'PEPE', 'SHIB', 'WIF', 'BONK', 'FLOKI']);

export function assetCategory(symbol: string): AssetCategory {
  const upper = symbol.toUpperCase();
  if (MEME_SYMBOLS.has(upper)) return 'MEMES';
  if (DEFI_AI_SYMBOLS.has(upper)) return 'DEFI';
  if (L1_SYMBOLS.has(upper)) return 'L1';
  return 'OTHER';
}

export function isOpportunity(
  symbol: string,
  opportunities: QuantitativeOpportunity[],
): boolean {
  const upper = symbol.toUpperCase();
  return opportunities.some(
    (item) => item.symbol.toUpperCase() === upper && item.classification !== 'DISCARDED',
  );
}

export function matchesFilter(
  asset: MarketAsset,
  filter: FilterId,
  opportunities: QuantitativeOpportunity[],
): boolean {
  switch (filter) {
    case 'ALL':
      return true;
    case 'OPP':
      return isOpportunity(asset.symbol, opportunities);
    case 'L1':
      return assetCategory(asset.symbol) === 'L1';
    case 'DEFI':
      return assetCategory(asset.symbol) === 'DEFI';
    case 'MEMES':
      return ['MEMES', 'OTHER'].includes(assetCategory(asset.symbol));
  }
}

export const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'ALL', label: 'CRYPTO' },
  { id: 'OPP', label: 'OPPORTUNITIES' },
  { id: 'L1', label: 'LAYER 1' },
  { id: 'DEFI', label: 'DEFI & AI' },
  { id: 'MEMES', label: 'MEMES & OTHER' },
];
