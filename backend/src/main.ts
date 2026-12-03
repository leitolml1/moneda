import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { AppConfigService } from './config/app-config.service.js';
import type { AppEnv } from './config/env.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));

  const config = app.get(AppConfigService);
  const port = app.get(ConfigService<AppEnv, true>).get('PORT', { infer: true });

  app.use(
    helmet({
      contentSecurityPolicy: false,
    }),
  );

  if (config.get('TRUST_PROXY')) {
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
  }

  app.enableCors({
    origin: config.corsOrigins,
    credentials: true,
  });

  app.setGlobalPrefix('api', {
    exclude: ['health', 'health/(.*)'],
  });

  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Moneda API')
    .setDescription(
      'Autonomous AI market intelligence backend. Deterministic quantitative signals from CoinMarketCap data; scores are not probabilities of profit.',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .addTag('meta')
    .addTag('health')
    .addTag('market')
    .addTag('opportunities')
    .addTag('agent')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs/openapi.json',
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  await app.listen(port, '0.0.0.0');

  const logger = app.get(Logger);
  logger.log(`Moneda API listening on http://localhost:${port}/api`);
  logger.log(`Swagger documentation at http://localhost:${port}/docs`);
  logger.log(`Health checks at http://localhost:${port}/health`);
}

await bootstrap();
