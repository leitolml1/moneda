import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppConfigModule } from '../../config/app-config.module.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { PrismaModule } from '../../infrastructure/prisma/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { OptionalAuthGuard } from './optional-auth.guard.js';

@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    JwtModule.registerAsync({
      imports: [AppConfigModule],
      useFactory: (config: AppConfigService) => ({
        secret: config.get('JWT_SECRET') ?? 'dev-secret-change-me',
        signOptions: { expiresIn: config.get('JWT_EXPIRES_IN') as any },
      }),
      inject: [AppConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, OptionalAuthGuard],
  exports: [AuthService],
})
export class AuthModule {}
