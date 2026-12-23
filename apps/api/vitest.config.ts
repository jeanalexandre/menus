import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Tests read the shared package from its sources: no build needed first.
  resolve: {
    alias: {
      '@menus/shared': fileURLToPath(
        new URL('../../packages/shared/src/index.ts', import.meta.url),
      ),
    },
  },
  test: { name: 'api', environment: 'node' },
});
