import type { ExecutionContext } from '@nestjs/common';
import type { AuthService } from './auth.service.js';
import { OptionalAuthGuard } from './optional-auth.guard.js';

function contextFor(request: Record<string, unknown>): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
}

function setup() {
  const auth = {
    verifyToken: vi.fn().mockReturnValue({ sub: 'user-1', email: 'user@example.com' }),
    validateUser: vi.fn().mockResolvedValue({ id: 'user-1', email: 'user@example.com' }),
  };
  return { guard: new OptionalAuthGuard(auth as unknown as AuthService), auth };
}

describe('OptionalAuthGuard', () => {
  it('allows requests without a bearer header and sets user to null', async () => {
    const { guard, auth } = setup();
    const request: Record<string, unknown> = { headers: {} };

    expect(await guard.canActivate(contextFor(request))).toBe(true);
    expect(request.user).toBeNull();
    expect(auth.verifyToken).not.toHaveBeenCalled();
  });

  it('ignores non-bearer authorization headers', async () => {
    const { guard, auth } = setup();
    const request: Record<string, unknown> = { headers: { authorization: 'Basic abc' } };

    expect(await guard.canActivate(contextFor(request))).toBe(true);
    expect(request.user).toBeNull();
    expect(auth.verifyToken).not.toHaveBeenCalled();
  });

  it('treats an invalid token as anonymous without throwing', async () => {
    const { guard, auth } = setup();
    auth.verifyToken.mockImplementation(() => {
      throw new Error('bad token');
    });
    const request: Record<string, unknown> = { headers: { authorization: 'Bearer bad-token' } };

    expect(await guard.canActivate(contextFor(request))).toBe(true);
    expect(request.user).toBeNull();
    expect(auth.validateUser).not.toHaveBeenCalled();
  });

  it('sets user to null when the token is valid but the user no longer exists', async () => {
    const { guard, auth } = setup();
    auth.validateUser.mockResolvedValue(null);
    const request: Record<string, unknown> = { headers: { authorization: 'Bearer valid-token' } };

    expect(await guard.canActivate(contextFor(request))).toBe(true);
    expect(auth.verifyToken).toHaveBeenCalledWith('valid-token');
    expect(auth.validateUser).toHaveBeenCalledWith('user-1');
    expect(request.user).toBeNull();
  });

  it('attaches the validated user for a valid bearer token', async () => {
    const { guard } = setup();
    const request: Record<string, unknown> = {
      headers: { authorization: 'Bearer valid-token' },
    };

    expect(await guard.canActivate(contextFor(request))).toBe(true);
    expect(request.user).toEqual({ id: 'user-1', email: 'user@example.com' });
  });
});
