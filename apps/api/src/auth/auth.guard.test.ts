import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AuthGuard } from './auth.guard.js';
import { IS_PUBLIC } from './public.decorator.js';
import { SESSION_COOKIE } from './session-cookie.js';

function context(request: object, isPublic: boolean) {
  const handler = () => undefined;
  const reflector = { getAllAndOverride: (key: string) => (key === IS_PUBLIC ? isPublic : null) };
  const ctx = {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { ctx, reflector };
}

const auth = {
  verify: async (token: string) => {
    if (token !== 'good') throw new UnauthorizedException();
    return { userId: 1, householdId: 2 };
  },
};

describe('AuthGuard', () => {
  it('lets public routes through without a session', async () => {
    const { ctx, reflector } = context({ cookies: {} }, true);
    await expect(new AuthGuard(reflector as never, auth as never).canActivate(ctx)).resolves.toBe(
      true,
    );
  });

  it('answers 401 when there is no session cookie', async () => {
    const { ctx, reflector } = context({ cookies: {} }, false);
    await expect(
      new AuthGuard(reflector as never, auth as never).canActivate(ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('answers 401 when the token is invalid', async () => {
    const { ctx, reflector } = context({ cookies: { [SESSION_COOKIE]: 'bad' } }, false);
    await expect(
      new AuthGuard(reflector as never, auth as never).canActivate(ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches the user and household to the request', async () => {
    const request: { cookies: object; session?: unknown } = {
      cookies: { [SESSION_COOKIE]: 'good' },
    };
    const { ctx, reflector } = context(request, false);
    await expect(new AuthGuard(reflector as never, auth as never).canActivate(ctx)).resolves.toBe(
      true,
    );
    expect(request.session).toEqual({ userId: 1, householdId: 2 });
  });
});
