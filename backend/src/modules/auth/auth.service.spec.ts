import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { Prisma } from '../../generated/prisma/client.js';
import type { AppConfigService } from '../../config/app-config.service.js';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

vi.mock('argon2', () => ({ hash: vi.fn(), verify: vi.fn() }));

const SECRET = 'test-jwt-secret-with-at-least-32-characters';
const USER_ID = 'user-1';

function makeConfig(overrides: Record<string, unknown> = {}): AppConfigService {
  const values: Record<string, unknown> = {
    JWT_SECRET: SECRET,
    JWT_EXPIRES_IN: '1h',
    ...overrides,
  };
  return { get: vi.fn((key: string) => values[key]) } as unknown as AppConfigService;
}

function setup(overrides: Record<string, unknown> = {}) {
  const user = {
    id: USER_ID,
    email: 'user@example.com',
    passwordHash: 'hashed-password',
  };
  const prisma = {
    user: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(user),
    },
    portfolio: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'portfolio-1', userId: USER_ID }),
    },
  };
  const jwt = new JwtService();
  const config = makeConfig(overrides);
  const service = new AuthService(prisma as unknown as PrismaService, jwt, config);

  return { service, prisma, jwt, config, user };
}

beforeEach(() => {
  vi.mocked(argon2.hash).mockReset().mockResolvedValue('hashed-password');
  vi.mocked(argon2.verify).mockReset().mockResolvedValue(true);
});

describe('AuthService', () => {
  it('registers a user, creates a portfolio and signs a verifiable token', async () => {
    const { service, prisma, jwt, user } = setup();

    const result = await service.register({ email: user.email, password: 'password123' });

    expect(argon2.hash).toHaveBeenCalledWith('password123');
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: { email: user.email, passwordHash: 'hashed-password' },
    });
    expect(prisma.portfolio.create).toHaveBeenCalledWith({
      data: {
        userId: USER_ID,
        name: 'Cartera Principal',
        virtualCapital: new Prisma.Decimal(10_000),
        availableBalance: new Prisma.Decimal(10_000),
      },
    });
    expect(result.user).toEqual({ id: USER_ID, email: user.email });
    expect(jwt.verify<{ sub: string; email: string }>(result.token, { secret: SECRET })).toMatchObject(
      { sub: USER_ID, email: user.email },
    );
    expect(service.verifyToken(result.token)).toMatchObject({ sub: USER_ID, email: user.email });
  });

  it('rejects duplicate registrations', async () => {
    const { service, prisma } = setup();
    prisma.user.findUnique.mockResolvedValue({ id: USER_ID, email: 'user@example.com' });

    const error = await service
      .register({ email: 'user@example.com', password: 'password123' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({ code: 'EMAIL_EXISTS' });
    expect(argon2.hash).not.toHaveBeenCalled();
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('logs in with a valid password and keeps the existing portfolio', async () => {
    const { service, prisma, user } = setup();
    prisma.user.findUnique.mockResolvedValue(user);
    prisma.portfolio.findFirst.mockResolvedValue({ id: 'portfolio-1' });

    const result = await service.login({ email: user.email, password: 'password123' });

    expect(argon2.verify).toHaveBeenCalledWith('hashed-password', 'password123');
    expect(prisma.portfolio.create).not.toHaveBeenCalled();
    expect(result.user).toEqual({ id: USER_ID, email: user.email });
    expect(service.verifyToken(result.token).sub).toBe(USER_ID);
  });

  it('rejects unknown emails and wrong passwords', async () => {
    const unknown = setup();
    const unknownError = await unknown.service
      .login({ email: 'missing@example.com', password: 'password123' })
      .catch((caught: unknown) => caught);
    expect(unknownError).toBeInstanceOf(UnauthorizedException);
    expect((unknownError as UnauthorizedException).getResponse()).toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(unknown.prisma.portfolio.create).not.toHaveBeenCalled();

    const { service, prisma, user } = setup();
    prisma.user.findUnique.mockResolvedValue(user);
    vi.mocked(argon2.verify).mockResolvedValue(false);
    const wrongError = await service
      .login({ email: user.email, password: 'wrong-password' })
      .catch((caught: unknown) => caught);
    expect(wrongError).toBeInstanceOf(UnauthorizedException);
    expect((wrongError as UnauthorizedException).getResponse()).toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('validates users by id and requires a configured JWT secret', async () => {
    const { service, prisma, user } = setup();
    prisma.user.findUnique.mockResolvedValue(user);

    expect(await service.validateUser(USER_ID)).toEqual({ id: USER_ID, email: user.email });
    prisma.user.findUnique.mockResolvedValue(null);
    expect(await service.validateUser('missing')).toBeNull();

    const missingSecret = setup({ JWT_SECRET: undefined });
    expect(() => missingSecret.service.signToken({ sub: USER_ID, email: user.email })).toThrow(
      'JWT_SECRET is not configured',
    );
    expect(() => missingSecret.service.verifyToken('token')).toThrow(
      'JWT_SECRET is not configured',
    );
  });
});
