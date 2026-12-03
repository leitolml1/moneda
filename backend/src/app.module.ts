import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { AppConfigModule } from './config/app-config.module.js';
import { validateEnv } from './config/env.js';
import { LoggingModule } from './infrastructure/logging/logging.module.js';
import { PrismaModule } from './infrastructure/prisma/prisma.module.js';
import { AgentModule } from './modules/agent/agent.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { MarketDataModule } from './modules/market-data/market-data.module.js';
import { QuantitativeModule } from './modules/quantitative/quantitative.module.js';
import { SchedulerModule } from './modules/scheduler/scheduler.module.js';
import { PaperTradingModule } from './modules/paper-trading/paper-trading.module.js';
import { NotificationModule } from './modules/notifications/notification.module.js';
import { BacktestingModule } from './modules/backtesting/backtesting.module.js';
import { AuthModule } from './modules/auth/auth.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ['.env', '../.env'],
      validate: validateEnv,
    }),
    AppConfigModule,
    LoggingModule,
    PrismaModule,
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 100,
      },
    ]),
    HealthModule,
    MarketDataModule,
    QuantitativeModule,
    AgentModule,
    SchedulerModule,
    PaperTradingModule,
    NotificationModule,
    BacktestingModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
