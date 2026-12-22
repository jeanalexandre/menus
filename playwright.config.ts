import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

// The tests run against the local docker compose stack (npm run e2e starts it).
export default defineConfig({
  testDir: 'e2e',
  reporter: 'line',
  use: { baseURL: `http://localhost:${process.env.APP_PORT ?? 8080}` },
});
