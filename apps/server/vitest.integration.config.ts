import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/tests/integration/**/*.test.ts'],
    passWithNoTests: true,
    setupFiles: ['src/tests/setup.ts'],
  },
});
