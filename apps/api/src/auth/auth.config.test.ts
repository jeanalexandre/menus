import { describe, expect, it } from 'vitest';
import { loadAuthConfig } from './auth.config.js';

describe('loadAuthConfig', () => {
  it('reads the identifier and the password', () => {
    expect(loadAuthConfig({ AUTH_USERNAME: 'anna', AUTH_PASSWORD: 'p' })).toEqual({
      username: 'anna',
      password: 'p',
    });
  });

  it('names the missing variable', () => {
    expect(() => loadAuthConfig({ AUTH_USERNAME: 'anna' })).toThrow(/AUTH_PASSWORD/);
    expect(() => loadAuthConfig({ AUTH_PASSWORD: 'p' })).toThrow(/AUTH_USERNAME/);
  });
});
