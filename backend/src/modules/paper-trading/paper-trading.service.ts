import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/prisma/prisma.service.js';
import { MarketDataService } from '../market-data/market-data.service.js';

const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';
const FEE_RATE = new Prisma.Decimal('0.001');

interface CreatePortfolioDto {
  name?: string;
  virtualCapital?: number;
}

interface OpenPositionDto {
  symbol: string;
  amount: number;
  stopLoss?: number;
  takeProfit?: number;
}

interface ClosePositionDto {
  positionId: string;
}

@Injectable()
export class PaperTradingService {
  private readonly logger = new Logger(PaperTradingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly marketData: MarketDataService,
  ) {}

  private async ensureUserPortfolio(userId: string = DEFAULT_USER_ID) {
    let portfolio = await this.prisma.portfolio.findFirst({ where: { userId } });

    if (!portfolio) {
      portfolio = await this.prisma.portfolio.create({
        data: {
          userId,
          name: 'Cartera Principal',
          virtualCapital: new Prisma.Decimal(10_000),
          availableBalance: new Prisma.Decimal(10_000),
        },
      });
    }

    return portfolio;
  }

  async getPortfolio(userId: string = DEFAULT_USER_ID) {
    const portfolio = await this.ensureUserPortfolio(userId);

    const positions = await this.prisma.position.findMany({
      where: { portfolioId: portfolio.id, status: 'OPEN' },
      include: { cryptocurrency: true },
      orderBy: { openedAt: 'desc' },
    });

    const trades = await this.prisma.simulatedTrade.findMany({
      where: { portfolioId: portfolio.id },
      orderBy: { executedAt: 'desc' },
      take: 50,
    });

    let totalInvested = new Prisma.Decimal(0);
    let totalCurrentValue = new Prisma.Decimal(0);
    let totalPnL = new Prisma.Decimal(0);

    for (const pos of positions) {
      const invested = new Prisma.Decimal(pos.amount).mul(new Prisma.Decimal(pos.entryPrice));
      const currentValue = new Prisma.Decimal(pos.amount).mul(new Prisma.Decimal(pos.currentPrice));
      const pnl = currentValue.sub(invested);

      totalInvested = totalInvested.add(invested);
      totalCurrentValue = totalCurrentValue.add(currentValue);
      totalPnL = totalPnL.add(pnl);
    }

    const availableBalance = new Prisma.Decimal(portfolio.availableBalance);
    const totalEquity = availableBalance.add(totalCurrentValue);

    return {
      portfolio: {
        id: portfolio.id,
        name: portfolio.name,
        virtualCapital: portfolio.virtualCapital.toString(),
        availableBalance: availableBalance.toString(),
        totalEquity: totalEquity.toString(),
        totalInvested: totalInvested.toString(),
        totalCurrentValue: totalCurrentValue.toString(),
        totalPnL: totalPnL.toString(),
        totalPnLpct: totalInvested.greaterThan(0)
          ? totalPnL.div(totalInvested).mul(100).toString()
          : '0',
        createdAt: portfolio.createdAt,
        updatedAt: portfolio.updatedAt,
      },
      positions: positions.map((pos) => {
        const invested = new Prisma.Decimal(pos.amount).mul(new Prisma.Decimal(pos.entryPrice));
        const currentValue = new Prisma.Decimal(pos.amount).mul(new Prisma.Decimal(pos.currentPrice));
        const pnl = currentValue.sub(invested);
        return {
          id: pos.id,
          symbol: pos.symbol,
          amount: pos.amount.toString(),
          entryPrice: pos.entryPrice.toString(),
          currentPrice: pos.currentPrice.toString(),
          stopLoss: pos.stopLoss?.toString() ?? null,
          takeProfit: pos.takeProfit?.toString() ?? null,
          status: pos.status,
          pnl: pnl.toString(),
          pnlPct: invested.greaterThan(0) ? pnl.div(invested).mul(100).toString() : '0',
          openedAt: pos.openedAt,
          closedAt: pos.closedAt,
          asset: pos.cryptocurrency,
        };
      }),
      recentTrades: trades.map((t) => ({
        id: t.id,
        type: t.type,
        symbol: t.symbol,
        price: t.price.toString(),
        amount: t.amount.toString(),
        totalValue: t.totalValue.toString(),
        fee: t.fee?.toString() ?? null,
        executedAt: t.executedAt,
      })),
    };
  }

  async openPosition(dto: OpenPositionDto, userId: string = DEFAULT_USER_ID) {
    const portfolio = await this.ensureUserPortfolio(userId);

    const assetResult = await this.marketData.getTopAssets();
    const asset = assetResult.value.find((a) => a.symbol === dto.symbol.toUpperCase());

    if (!asset) {
      throw new NotFoundException({ code: 'ASSET_NOT_FOUND', message: `Asset ${dto.symbol} not found` });
    }

    const price = new Prisma.Decimal(asset.price);
    const amount = new Prisma.Decimal(dto.amount);
    const totalValue = price.mul(amount);
    const fee = totalValue.mul(FEE_RATE);

    const availableBalance = new Prisma.Decimal(portfolio.availableBalance);
    const required = totalValue.add(fee);

    if (availableBalance.lessThan(required)) {
      throw new BadRequestException({
        code: 'INSUFFICIENT_BALANCE',
        message: 'Insufficient available balance to open this position',
      });
    }

    // Asegurar que el cripto exista en la base de datos
    const crypto = await this.prisma.cryptocurrency.upsert({
      where: { cmcId: asset.cmcId },
      create: {
        cmcId: asset.cmcId,
        name: asset.name,
        symbol: asset.symbol,
        slug: asset.slug,
        rank: asset.rank,
        isActive: true,
        lastSeenAt: new Date(),
      },
      update: {
        name: asset.name,
        symbol: asset.symbol,
        lastSeenAt: new Date(),
      },
    });

    const newAvailable = availableBalance.sub(required);

    // Crear posición
    const position = await this.prisma.position.create({
      data: {
        portfolioId: portfolio.id,
        cryptocurrencyId: crypto.id,
        symbol: asset.symbol,
        amount,
        entryPrice: price,
        currentPrice: price,
        stopLoss: dto.stopLoss ? new Prisma.Decimal(dto.stopLoss) : undefined,
        takeProfit: dto.takeProfit ? new Prisma.Decimal(dto.takeProfit) : undefined,
        status: 'OPEN',
      },
    });

    // Actualizar balance del portfolio
    await this.prisma.portfolio.update({
      where: { id: portfolio.id },
      data: { availableBalance: newAvailable },
    });

    // Crear trade BUY
    const trade = await this.prisma.simulatedTrade.create({
      data: {
        portfolioId: portfolio.id,
        positionId: position.id,
        type: 'BUY',
        symbol: asset.symbol,
        price,
        amount,
        totalValue,
        fee,
      },
    });

    this.logger.log(`Opened position ${position.id} for ${dto.symbol} at ${price}`);

    return {
      position: {
        id: position.id,
        symbol: position.symbol,
        amount: position.amount.toString(),
        entryPrice: position.entryPrice.toString(),
        currentPrice: position.currentPrice.toString(),
        status: position.status,
      },
      trade: {
        id: trade.id,
        type: 'BUY',
        symbol: asset.symbol,
        price: price.toString(),
        amount: amount.toString(),
        totalValue: totalValue.toString(),
        fee: fee.toString(),
      },
      availableBalance: newAvailable.toString(),
    };
  }

  async closePosition(dto: ClosePositionDto, userId: string = DEFAULT_USER_ID) {
    const portfolio = await this.ensureUserPortfolio(userId);

    const position = await this.prisma.position.findFirst({
      where: { id: dto.positionId, portfolioId: portfolio.id, status: 'OPEN' },
    });

    if (!position) {
      throw new NotFoundException({ code: 'POSITION_NOT_FOUND', message: 'Open position not found' });
    }

    const assetResult = await this.marketData.getTopAssets();
    const asset = assetResult.value.find((a) => a.symbol === position.symbol);

    if (!asset) {
      throw new NotFoundException({ code: 'ASSET_NOT_FOUND', message: `Asset ${position.symbol} not found` });
    }

    const marketPrice = new Prisma.Decimal(asset.price);
    const stopLoss = position.stopLoss ? new Prisma.Decimal(position.stopLoss) : null;
    const takeProfit = position.takeProfit ? new Prisma.Decimal(position.takeProfit) : null;
    const currentPrice =
      stopLoss && marketPrice.lessThanOrEqualTo(stopLoss)
        ? stopLoss
        : takeProfit && marketPrice.greaterThanOrEqualTo(takeProfit)
          ? takeProfit
          : marketPrice;

    const amount = new Prisma.Decimal(position.amount);
    const entryPrice = new Prisma.Decimal(position.entryPrice);
    const totalValue = currentPrice.mul(amount);
    const fee = totalValue.mul(FEE_RATE);
    const invested = entryPrice.mul(amount);
    const entryTrade = await this.prisma.simulatedTrade.findFirst({
      where: { positionId: position.id, type: 'BUY' },
    });
    const entryFee = entryTrade?.fee
      ? new Prisma.Decimal(entryTrade.fee)
      : invested.mul(FEE_RATE);
    const pnl = totalValue.sub(invested).sub(entryFee).sub(fee);
    const pnlPct = invested.greaterThan(0) ? pnl.div(invested).mul(100) : null;

    // Cerrar posición
    await this.prisma.position.update({
      where: { id: position.id },
      data: {
        status: 'CLOSED',
        currentPrice,
        closedAt: new Date(),
        pnl,
        pnlPct,
      },
    });

    // Devolver capital al portfolio (totalValue - fee)
    const proceeds = totalValue.sub(fee);
    await this.prisma.portfolio.update({
      where: { id: portfolio.id },
      data: {
        availableBalance: portfolio.availableBalance.add(proceeds),
      },
    });

    // Crear trade SELL
    const trade = await this.prisma.simulatedTrade.create({
      data: {
        portfolioId: portfolio.id,
        positionId: position.id,
        type: 'SELL',
        symbol: position.symbol,
        price: currentPrice,
        amount,
        totalValue,
        fee,
      },
    });

    this.logger.log(`Closed position ${position.id} for ${position.symbol} at ${currentPrice}`);

    return {
      position: {
        id: position.id,
        symbol: position.symbol,
        status: 'CLOSED',
        pnl: pnl.toString(),
        pnlPct: pnlPct?.toString() ?? '0',
      },
      trade: {
        id: trade.id,
        type: 'SELL',
        symbol: position.symbol,
        price: currentPrice.toString(),
        amount: amount.toString(),
        totalValue: totalValue.toString(),
        fee: fee.toString(),
      },
    };
  }

  async updatePositionPrices(userId: string = DEFAULT_USER_ID) {
    const portfolio = await this.ensureUserPortfolio(userId);

    const positions = await this.prisma.position.findMany({
      where: { portfolioId: portfolio.id, status: 'OPEN' },
    });

    const assetResult = await this.marketData.getTopAssets();
    const assetsBySymbol = new Map(assetResult.value.map((a) => [a.symbol, a]));

    for (const pos of positions) {
      const asset = assetsBySymbol.get(pos.symbol);
      if (!asset) continue;

      const currentPrice = new Prisma.Decimal(asset.price);
      const entryPrice = new Prisma.Decimal(pos.entryPrice);
      const amount = new Prisma.Decimal(pos.amount);
      const currentValue = currentPrice.mul(amount);
      const invested = entryPrice.mul(amount);
      const pnl = currentValue.sub(invested);

      await this.prisma.position.update({
        where: { id: pos.id },
        data: {
          currentPrice,
          pnl,
          pnlPct: invested.greaterThan(0) ? pnl.div(invested).mul(100) : null,
        },
      });
    }

    return { updated: positions.length };
  }
}
