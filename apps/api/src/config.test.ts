import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('reads the database settings and the port from the environment', () => {
    const config = loadConfig({
      API_PORT: '4000',
      DB_HOST: 'db',
      DB_PORT: '5433',
      DB_NAME: 'm',
      DB_USER: 'u',
      DB_PASSWORD: 'p',
    });
    expect(config.port).toBe(4000);
    expect(config.db).toEqual({
      host: 'db',
      port: 5433,
      database: 'm',
      username: 'u',
      password: 'p',
    });
  });

  it('stores photos under /data/photos unless PHOTOS_DIR says otherwise', () => {
    const env = { DB_NAME: 'm', DB_USER: 'u', DB_PASSWORD: 'p' };
    expect(loadConfig(env).photosDir).toBe('/data/photos');
    expect(loadConfig({ ...env, PHOTOS_DIR: '/tmp/p' }).photosDir).toBe('/tmp/p');
  });

  it('allows no cross-origin caller by default', () => {
    expect(loadConfig({ DB_NAME: 'm', DB_USER: 'u', DB_PASSWORD: 'p' }).corsOrigins).toEqual([]);
  });

  it('splits the allowed origins on commas', () => {
    const config = loadConfig({
      CORS_ORIGINS: 'http://a.test, http://b.test',
      DB_NAME: 'm',
      DB_USER: 'u',
      DB_PASSWORD: 'p',
    });
    expect(config.corsOrigins).toEqual(['http://a.test', 'http://b.test']);
  });

  it('fails when a required variable is missing', () => {
    expect(() => loadConfig({})).toThrow(/DB_NAME/);
  });
});

describe('loadConfig with several missing variables', () => {
  it('names every missing required variable in one message', () => {
    expect(() => loadConfig({})).toThrow(/DB_NAME.*DB_USER.*DB_PASSWORD/);
  });
});
