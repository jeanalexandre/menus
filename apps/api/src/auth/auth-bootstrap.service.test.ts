import { describe, expect, it } from 'vitest';
import { AuthBootstrapService } from './auth-bootstrap.service.js';

function build(existing: boolean) {
  const saved: object[] = [];
  const manager = {
    save: async (_entity: unknown, value: object) => {
      saved.push(value);
      return { ...value, id: 1 };
    },
  };
  const dataSource = {
    transaction: async (work: (m: typeof manager) => Promise<void>) => work(manager),
  };
  const users = { existsBy: async () => existing };
  const service = new AuthBootstrapService(users as never, dataSource as never, () => ({
    username: 'anna',
    password: 'secret pass',
  }));
  return { service, saved };
}

describe('AuthBootstrapService', () => {
  it('creates the household and its user on first start, with a hashed password', async () => {
    const { service, saved } = build(false);
    await service.onApplicationBootstrap();
    expect(saved).toHaveLength(2);
    const user = saved[1] as { username: string; passwordHash: string; householdId: number };
    expect(user.username).toBe('anna');
    expect(user.householdId).toBe(1);
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    expect(JSON.stringify(saved)).not.toContain('secret pass');
  });

  it('creates nothing when the account already exists', async () => {
    const { service, saved } = build(true);
    await service.onApplicationBootstrap();
    expect(saved).toEqual([]);
  });
});
