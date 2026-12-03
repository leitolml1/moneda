import { BadRequestException, NotFoundException } from '@nestjs/common';
import { makeAsset } from '../../../test/fixtures.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service.js';
import type { CacheResult, MarketAsset } from '../market-data/market-data.types.js';
import type { MarketDataService } from '../market-data/market-data.service.js';
import { PaperTradingService } from './paper-trading.service.js';

const PORTFOLIO_ID = 'portfolio-1';
const POSITION_ID = 'position-1';
const USER_ID = 'user-1';

function cached(assets: MarketAsset[]): CacheResult<MarketAsset[]> {
  return { value: assets, fetchedAt: '2026-11-25T00:00:00.000Z', stale: false, warnings: [] };
}

function makePortfolio(overrides: Record<string, unknown> = {}) {
  return {
    id: PORTFOLIO_ID,
    userId: USER_ID,
    name: 'Cartera Principal',
    virtualCapital: new Prisma.Decimal(10_000),
    availableBalance: new Prisma.Decimal(10_000),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function makePosition(overrides: Record<string, unknown> = {}) {
  return {
    id: POSITION_ID,
    portfolioId: PORTFOLIO_ID,
    cryptocurrencyId: 'crypto-1',
    symbol: 'BTC',
    amount: new Prisma.Decimal(2),
    entryPrice: new Prisma.Decimal(100),
    currentPrice: new Prisma.Decimal(100),
    stopLoss: null as Prisma.Decimal | null,
    takeProfit: null as Prisma.Decimal | null,
    status: 'OPEN',
    openedAt: new Date('2026-01-02T00:00:00.000Z'),
    closedAt: null as Date | null,
    pnl: null as Prisma.Decimal | null,
    pnlPct: null as Prisma.Decimal | null,
    cryptocurrency: { id: 'crypto-1', symbol: 'BTC', name: 'Bitcoin' },
    ...overrides,
  };
}

function setup(options: { position?: ReturnType<typeof makePosition>; price?: number } = {}) {
  const portfolio = makePortfolio();
  const position = options.position ?? makePosition();
  const asset = makeAsset({ symbol: 'BTC', price: options.price ?? 100 });
  const prisma = {
    portfolio: {
      findFirst: vi.fn().mockResolvedValue(portfolio),
      create: vi.fn().mockResolvedValue(portfolio),
      update: vi.fn().mockResolvedValue(portfolio),
    },
    position: {
      findFirst: vi.fn().mockResolvedValue(position),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockImplementation(({ data }) => Promise.resolve({ ...position, ...data })),
      update: vi.fn().mockResolvedValue({ ...position, status: 'CLOSED' }),
    },
    cryptocurrency: { upsert: vi.fn().mockResolvedValue({ id: 'crypto-1' }) },
    simulatedTrade: {
      create: vi.fn().mockImplementation(({ data }) =>
        Promise.resolve({ ...data, id: 'trade-1', executedAt: new Date() }),
      ),
      findFirst: vi.fn().mockResolvedValue({ fee: new Prisma.Decimal('0.2') }),
      findMany: vi.fn().mockResolvedValue([]),
    },
  };
  const marketData = { getTopAssets: vi.fn().mockResolvedValue(cached([asset])) };
  const service = new PaperTradingService(
    prisma as unknown as PrismaService,
    marketData as unknown as MarketDataService,
  );

  return { service, prisma, marketData, portfolio, position, asset };
}

describe('PaperTradingService', () => {
  it('computes equity, invested value, PnL and per-position returns', async () => {
    const { service, prisma } = setup({
      position: makePosition({ currentPrice: new Prisma.Decimal(110) }),
    });
    prisma.position.findMany.mockResolvedValue([
      makePosition({ currentPrice: new Prisma.Decimal(110) }),
    ]);
    prisma.simulatedTrade.findFirst.mockResolvedValue({ fee: new Prisma.Decimal('0.2') });
    prisma.simulatedTrade.findMany.mockResolvedValue([{
      id: 'buy-trade-1',
      type: 'BUY',
      symbol: 'BTC',
      price: new Prisma.Decimal(100),
      amount: new Prisma.Decimal(2),
      totalValue: new Prisma.Decimal(200),
      fee: new Prisma.Decimal('0.2'),
      executedAt: new Date('2026-01-02T00:00:00.000Z'),
    }]);

    const result = await service.getPortfolio(USER_ID);

    expect(prisma.portfolio.findFirst).toHaveBeenCalledWith({ where: { userId: USER_ID } });
    expect(prisma.position.findMany).toHaveBeenCalledWith({
      where: { portfolioId: PORTFOLIO_ID, status: 'OPEN' },
      include: { cryptocurrency: true },
      orderBy: { openedAt: 'desc' },
    });
    expect(prisma.simulatedTrade.findMany).toHaveBeenCalledWith({
      where: { portfolioId: PORTFOLIO_ID },
      orderBy: { executedAt: 'desc' },
      take: 50,
    });
    expect(result.portfolio).toMatchObject({
      virtualCapital: '10000',
      availableBalance: '10000',
      totalEquity: '10220',
      totalInvested: '200',
      totalCurrentValue: '220',
      totalPnL: '20',
      totalPnLpct: '10',
    });
    expect(result.positions[0]).toMatchObject({ pnl: '20', pnlPct: '10' });
    expect(result.recentTrades[0]).toMatchObject({ id: 'buy-trade-1', fee: '0.2' });
  });

  it('creates the default portfolio when the user has none', async () => {
    const { service, prisma } = setup();
    prisma.portfolio.findFirst.mockResolvedValue(null);

    await service.getPortfolio();

    expect(prisma.portfolio.create).toHaveBeenCalledWith({
      data: {
        userId: '00000000-0000-0000-0000-000000000001',
        name: 'Cartera Principal',
        virtualCapital: new Prisma.Decimal(10_000),
        availableBalance: new Prisma.Decimal(10_000),
      },
    });
  });

  it('rejects an unknown asset when opening a position', async () => {
    const { service, marketData } = setup();
    marketData.getTopAssets.mockResolvedValue(cached([makeAsset({ symbol: 'ETH' })]));

    const error = await service
      .openPosition({ symbol: 'BTC', amount: 1 })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(NotFoundException);
    expect((error as NotFoundException).getResponse()).toMatchObject({ code: 'ASSET_NOT_FOUND' });
  });

  it('rejects a position whose cost plus fee exceeds the available balance', async () => {
    const { service, prisma } = setup();
    prisma.portfolio.findFirst.mockResolvedValue(
      makePortfolio({ availableBalance: new Prisma.Decimal('10') }),
    );

    const error = await service
      .openPosition({ symbol: 'BTC', amount: 2 })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({
      code: 'INSUFFICIENT_BALANCE',
    });
    expect(prisma.position.create).not.toHaveBeenCalled();
  });

  it('charges the entry fee, updates the balance and returns the real trade id', async () => {
    const { service, prisma } = setup();

    const result = await service.openPosition(
      { symbol: 'btc', amount: 2, stopLoss: 90, takeProfit: 110 },
      USER_ID,
    );

    expect(prisma.cryptocurrency.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { cmcId: 1 } }),
    );
    expect(prisma.position.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        portfolioId: PORTFOLIO_ID,
        symbol: 'BTC',
        amount: new Prisma.Decimal(2),
        entryPrice: new Prisma.Decimal(100),
        currentPrice: new Prisma.Decimal(100),
        stopLoss: new Prisma.Decimal(90),
        takeProfit: new Prisma.Decimal(110),
        status: 'OPEN',
      }),
    });
    expect(prisma.portfolio.update).toHaveBeenCalledWith({
      where: { id: PORTFOLIO_ID },
      data: { availableBalance: new Prisma.Decimal('9799.8') },
    });
    expect(prisma.simulatedTrade.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: 'BUY',
        positionId: POSITION_ID,
        price: new Prisma.Decimal(100),
        amount: new Prisma.Decimal(2),
        totalValue: new Prisma.Decimal(200),
        fee: new Prisma.Decimal('0.2'),
      }),
    });
    expect(result).toMatchObject({
      position: { id: POSITION_ID, symbol: 'BTC', status: 'OPEN' },
      trade: {
        id: 'trade-1',
        type: 'BUY',
        totalValue: '200',
        fee: '0.2',
      },
      availableBalance: '9799.8',
    });
  });

  it('rejects unknown, foreign and closed positions on close', async () => {
    const { service, prisma } = setup();
    prisma.position.findFirst.mockResolvedValue(null);

    const unknown = await service
      .closePosition({ positionId: POSITION_ID })
      .catch((caught: unknown) => caught);
    expect(unknown).toBeInstanceOf(NotFoundException);
    expect((unknown as NotFoundException).getResponse()).toMatchObject({
      code: 'POSITION_NOT_FOUND',
    });
    expect(prisma.position.findFirst).toHaveBeenCalledWith({
      where: { id: POSITION_ID, portfolioId: PORTFOLIO_ID, status: 'OPEN' },
    });

    prisma.portfolio.findFirst.mockResolvedValue(null);
    prisma.portfolio.create.mockResolvedValue(makePortfolio({ id: 'foreign-portfolio', userId: 'u2' }));
    await expect(service.closePosition({ positionId: POSITION_ID }, 'u2')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.position.findFirst).toHaveBeenLastCalledWith({
      where: { id: POSITION_ID, portfolioId: 'foreign-portfolio', status: 'OPEN' },
    });

    prisma.portfolio.findFirst.mockResolvedValue(makePortfolio());
    await expect(service.closePosition({ positionId: POSITION_ID })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.position.findFirst).toHaveBeenLastCalledWith({
      where: { id: POSITION_ID, portfolioId: PORTFOLIO_ID, status: 'OPEN' },
    });
  });

  it('includes both fees in realized PnL and reports the freshly computed percentage', async () => {
    const { service, prisma } = setup({ price: 120 });
    prisma.portfolio.findFirst.mockResolvedValue(
      makePortfolio({ availableBalance: new Prisma.Decimal('9799.8') }),
    );
    prisma.position.findFirst.mockResolvedValue(
      makePosition({ pnl: new Prisma.Decimal(1), pnlPct: new Prisma.Decimal(99) }),
    );

    const result = await service.closePosition({ positionId: POSITION_ID });

    expect(prisma.simulatedTrade.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { positionId: POSITION_ID, type: 'BUY' } }),
    );
    expect(prisma.position.update).toHaveBeenCalledWith({
      where: { id: POSITION_ID },
      data: expect.objectContaining({
        status: 'CLOSED',
        currentPrice: new Prisma.Decimal(120),
        pnl: new Prisma.Decimal('39.56'),
        pnlPct: new Prisma.Decimal('19.78'),
      }),
    });
    expect(prisma.portfolio.update).toHaveBeenCalledWith({
      where: { id: PORTFOLIO_ID },
      data: { availableBalance: new Prisma.Decimal('10039.56') },
    });
    expect(prisma.simulatedTrade.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: 'SELL',
        price: new Prisma.Decimal(120),
        totalValue: new Prisma.Decimal(240),
        fee: new Prisma.Decimal('0.24'),
      }),
    });
    expect(result.position).toMatchObject({ status: 'CLOSED', pnl: '39.56', pnlPct: '19.78' });
    expect(result.trade).toMatchObject({ id: 'trade-1', type: 'SELL', fee: '0.24' });
  });

  it('falls back to the configured fee rate when the entry trade has no recorded fee', async () => {
    const { service, prisma } = setup({ price: 120 });
    prisma.simulatedTrade.findFirst.mockResolvedValue(null);

    const result = await service.closePosition({ positionId: POSITION_ID });

    expect(result.position.pnl).toBe('39.56');
    expect(result.position.pnlPct).toBe('19.78');
  });

  it('applies stop loss and take profit levels instead of the raw market price', async () => {
    const stop = setup({
      price: 80,
      position: makePosition({ stopLoss: new Prisma.Decimal(90) }),
    });
    const stopped = await stop.service.closePosition({ positionId: POSITION_ID });
    expect(stop.prisma.simulatedTrade.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ price: new Prisma.Decimal(90) }),
    });
    expect(stopped.position).toMatchObject({ pnl: '-20.38', pnlPct: '-10.19' });
    expect(stopped.trade.price).toBe('90');

    const target = setup({
      price: 150,
      position: makePosition({ takeProfit: new Prisma.Decimal(130) }),
    });
    const taken = await target.service.closePosition({ positionId: POSITION_ID });
    expect(target.prisma.simulatedTrade.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ price: new Prisma.Decimal(130) }),
    });
    expect(taken.position).toMatchObject({ pnl: '59.54', pnlPct: '29.77' });
    expect(taken.trade.price).toBe('130');
  });

  it('refreshes prices, unrealized PnL and percentages for open positions', async () => {
    const { service, prisma } = setup({ price: 120 });
    prisma.position.findMany.mockResolvedValue([
      makePosition({ currentPrice: new Prisma.Decimal(110) }),
    ]);

    const result = await service.updatePositionPrices(USER_ID);

    expect(prisma.position.update).toHaveBeenCalledWith({
      where: { id: POSITION_ID },
      data: {
        currentPrice: new Prisma.Decimal(120),
        pnl: new Prisma.Decimal(40),
        pnlPct: new Prisma.Decimal(20),
      },
    });
    expect(result).toEqual({ updated: 1 });
  });
});
