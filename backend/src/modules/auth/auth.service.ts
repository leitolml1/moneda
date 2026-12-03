import { Injectable, Logger, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/prisma/prisma.service.js';
import { AppConfigService } from '../../config/app-config.service.js';
import * as argon2 from 'argon2';

interface RegisterInput {
  email: string;
  password: string;
}

interface LoginInput {
  email: string;
  password: string;
}

interface TokenPayload {
  sub: string;
  email: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: AppConfigService,
  ) {}

  async register(input: RegisterInput) {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw new ConflictException({ code: 'EMAIL_EXISTS', message: 'Email already registered' });
    }

    const passwordHash = await argon2.hash(input.password);

    const user = await this.prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
      },
    });

    await this.ensurePortfolio(user.id);

    this.logger.log(`User registered: ${user.email}`);

    return {
      user: { id: user.id, email: user.email },
      token: this.signToken({ sub: user.id, email: user.email }),
    };
  }

  async login(input: LoginInput) {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    const valid = await argon2.verify(user.passwordHash, input.password);
    if (!valid) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    await this.ensurePortfolio(user.id);

    this.logger.log(`User logged in: ${user.email}`);

    return {
      user: { id: user.id, email: user.email },
      token: this.signToken({ sub: user.id, email: user.email }),
    };
  }

  async validateUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) return null;
    return { id: user.id, email: user.email };
  }

  signToken(payload: TokenPayload) {
    const secret = this.config.get('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT_SECRET is not configured');
    }
    return this.jwt.sign(payload, { secret, expiresIn: this.config.get('JWT_EXPIRES_IN') as any });
  }

  verifyToken(token: string) {
    const secret = this.config.get('JWT_SECRET');
    if (!secret) throw new Error('JWT_SECRET is not configured');
    return this.jwt.verify<TokenPayload>(token, { secret });
  }

  private async ensurePortfolio(userId: string) {
    const existing = await this.prisma.portfolio.findFirst({ where: { userId } });
    if (existing) return;

    await this.prisma.portfolio.create({
      data: {
        userId,
        name: 'Cartera Principal',
        virtualCapital: new Prisma.Decimal(10_000),
        availableBalance: new Prisma.Decimal(10_000),
      },
    });
  }
}
