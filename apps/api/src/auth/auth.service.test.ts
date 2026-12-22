import { HttpException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { beforeAll, describe, expect, it } from 'vitest';
import { AuthService } from './auth.service.js';

const NOT_REVEALING = 'Identifiant ou mot de passe incorrect.';
let user: { id: number; householdId: number; username: string; passwordHash: string };

beforeAll(async () => {
  user = {
    id: 7,
    householdId: 3,
    username: 'anna',
    passwordHash: await argon2.hash('correct horse'),
  };
});

function build(now: () => number = () => 0) {
  const users = {
    findOne: async ({ where }: { where: { username?: string; id?: number } }) =>
      where.username === user.username || where.id === user.id ? user : null,
  };
  return new AuthService(users as never, new JwtService(), now);
}

describe('AuthService.login', () => {
  it('returns a token that identifies the user and the household', async () => {
    const service = build();
    const token = await service.login('anna', 'correct horse');
    await expect(service.verify(token)).resolves.toEqual({ userId: 7, householdId: 3 });
  });

  it('gives the same answer for a wrong password and an unknown identifier', async () => {
    const service = build();
    const wrongPassword = await service.login('anna', 'nope').catch((e: unknown) => e);
    const unknownUser = await service.login('ghost', 'nope').catch((e: unknown) => e);
    for (const error of [wrongPassword, unknownUser]) {
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect((error as UnauthorizedException).message).toBe(NOT_REVEALING);
    }
  });

  it('refuses attempts after 5 failures, even with the right password', async () => {
    const service = build();
    for (let i = 0; i < 5; i++) await service.login('anna', 'nope').catch(() => undefined);
    const error = await service.login('anna', 'correct horse').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(429);
    expect((error as { retryAfterSeconds: number }).retryAfterSeconds).toBeGreaterThan(0);
  });

  it('lets the same account hold several sessions at once', async () => {
    const service = build();
    const first = await service.login('anna', 'correct horse');
    const second = await service.login('anna', 'correct horse');
    await expect(service.verify(first)).resolves.toBeTruthy();
    await expect(service.verify(second)).resolves.toBeTruthy();
  });
});

describe('AuthService.verify', () => {
  it('rejects a token signed with another key', async () => {
    const forged = await new JwtService().signAsync({ sub: 7, hid: 3 }, { secret: 'other' });
    await expect(build().verify(forged)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects garbage', async () => {
    await expect(build().verify('not a token')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token after 30 days', async () => {
    const start = 1_700_000_000_000;
    let now = start;
    const service = build(() => now);
    const token = await service.login('anna', 'correct horse');
    now = start + 30 * 24 * 3600 * 1000 + 1000;
    await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
