import { describe, expect, it } from 'vitest';
import { GreetingsService } from './greetings.service.js';

describe('GreetingsService', () => {
  it('returns the greetings stored in the database', async () => {
    const repository = { find: async () => [{ id: 1, message: 'Bonjour depuis la base' }] };
    const service = new GreetingsService(repository as never);
    await expect(service.findAll()).resolves.toEqual([
      { id: 1, message: 'Bonjour depuis la base' },
    ]);
  });
});
