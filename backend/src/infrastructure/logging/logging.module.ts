import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import type { AppEnv } from '../../config/env.js';

@Module({
  imports: [
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnv, true>) => {
        const isDevelopment = config.get('NODE_ENV', { infer: true }) === 'development';

        return {
          pinoHttp: {
            level: config.get('LOG_LEVEL', { infer: true }),
            genReqId: (req, res) => {
              const header = req.headers['x-request-id'];
              const requestId =
                typeof header === 'string' && header.trim().length > 0 ? header : randomUUID();
              res.setHeader('x-request-id', requestId);
              return requestId;
            },
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'req.headers["x-cmc_pro_api_key"]',
                'req.headers["x-internal-api-key"]',
                'res.headers["set-cookie"]',
                '*.password',
                '*.passwordHash',
                '*.token',
                '*.apiKey',
                '*.secret',
              ],
              censor: '[redacted]',
            },
            autoLogging: {
              ignore: (req) => req.url === '/health' || req.url === '/health/ready',
            },
            transport: isDevelopment
              ? {
                  target: 'pino-pretty',
                  options: {
                    singleLine: true,
                    colorize: true,
                    translateTime: 'SYS:standard',
                  },
                }
              : undefined,
          },
        };
      },
    }),
  ],
})
export class LoggingModule {}
