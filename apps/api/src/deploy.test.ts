import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../../../', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, root), 'utf8');

describe('production compose file', () => {
  const compose = read('docker-compose.prod.yml');

  it('publishes no port', () => {
    expect(compose).not.toMatch(/^\s*ports:/m);
  });

  it('declares a health check for the application', () => {
    expect(compose).toMatch(/healthcheck:/);
  });

  it('declares the two named volumes', () => {
    expect(compose).toMatch(/^volumes:\n\s+db-data:\n\s+photos:/m);
    expect(compose).toMatch(/photos:\/data\/photos/);
    expect(compose).toMatch(/db-data:\/var\/lib\/postgresql/);
  });

  it('starts the application only after the migrations are applied', () => {
    expect(compose).toMatch(/service_completed_successfully/);
  });

  it('requires the database password from the environment', () => {
    expect(compose).toMatch(/\$\{DB_PASSWORD:\?/);
  });

  it('relays the household account variables as required', () => {
    expect(compose).toMatch(/AUTH_USERNAME: \$\{AUTH_USERNAME:\?/);
    expect(compose).toMatch(/AUTH_PASSWORD: \$\{AUTH_PASSWORD:\?/);
  });
});

describe('production image', () => {
  const dockerfile = read('Dockerfile');

  it('runs as a non-root user', () => {
    expect(dockerfile).toMatch(/^USER node$/m);
  });

  it('owns the photos directory so the named volume is writable', () => {
    expect(dockerfile).toMatch(/chown node:node \/data\/photos/);
  });
});
