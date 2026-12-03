import type { PaperTradingService } from './paper-trading.service.js';
import { PaperTradingController } from './paper-trading.controller.js';

function setup() {
  const service = {
    getPortfolio: vi.fn().mockResolvedValue({
      portfolio: { id: 'portfolio-1' },
      positions: [{ id: 'position-1' }],
      recentTrades: [{ id: 'trade-1' }],
    }),
    openPosition: vi.fn().mockResolvedValue({ position: { id: 'position-1' }, trade: { id: 'trade-1' } }),
    closePosition: vi.fn().mockResolvedValue({ position: { status: 'CLOSED' } }),
    updatePositionPrices: vi.fn().mockResolvedValue({ updated: 2 }),
  };
  const controller = new PaperTradingController(service as unknown as PaperTradingService);
  return { controller, service };
}

describe('PaperTradingController', () => {
  it('wraps portfolio, positions and trades in a data envelope', async () => {
    const { controller, service } = setup();
    const portfolio = {
      portfolio: { id: 'portfolio-1' },
      positions: [{ id: 'position-1' }],
      recentTrades: [{ id: 'trade-1' }],
    };

    expect(await controller.portfolio()).toEqual({ data: portfolio });
    expect(await controller.positions()).toEqual({ data: [{ id: 'position-1' }] });
    expect(await controller.trades()).toEqual({ data: [{ id: 'trade-1' }] });
    expect(service.getPortfolio).toHaveBeenCalledTimes(3);
  });

  it('forwards create and open payloads to the service', async () => {
    const { controller, service } = setup();
    const open = { symbol: 'BTC', amount: 0.01, stopLoss: 90, takeProfit: 110 };

    expect(await controller.createPortfolio({ name: 'Cartera' })).toEqual({
      data: {
        portfolio: { id: 'portfolio-1' },
        positions: [{ id: 'position-1' }],
        recentTrades: [{ id: 'trade-1' }],
      },
    });
    expect(await controller.openPosition(open)).toEqual({
      data: { position: { id: 'position-1' }, trade: { id: 'trade-1' } },
    });
    expect(service.openPosition).toHaveBeenCalledWith(open);
  });

  it('closes with the body id when present and with the path id otherwise', async () => {
    const { controller, service } = setup();

    await controller.closePosition('path-id', { positionId: 'body-id' });
    expect(service.closePosition).toHaveBeenCalledWith({ positionId: 'body-id' });

    await controller.closePosition('path-id', { positionId: undefined as unknown as string });
    expect(service.closePosition).toHaveBeenLastCalledWith({ positionId: 'path-id' });
  });

  it('exposes price refresh and does not attach a required auth guard', async () => {
    const { controller, service } = setup();

    expect(await controller.updatePrices()).toEqual({ data: { updated: 2 } });
    expect(service.updatePositionPrices).toHaveBeenCalledTimes(1);
    const portfolioHandler = Object.getOwnPropertyDescriptor(
      PaperTradingController.prototype,
      'portfolio',
    )?.value as object;
    const openHandler = Object.getOwnPropertyDescriptor(
      PaperTradingController.prototype,
      'openPosition',
    )?.value as object;

    expect(Reflect.getMetadata('__guards__', portfolioHandler)).toBeUndefined();
    expect(Reflect.getMetadata('__guards__', openHandler)).toBeUndefined();
  });
});
