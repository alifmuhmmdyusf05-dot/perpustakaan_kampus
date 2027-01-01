import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/tests/integration/**/*.test.ts'],
    passWithNoTests: true,
    setupFiles: ['src/tests/setup.ts'],
    // T16: satu MySQL test DB dipakai bersama; file integration dijalankan serial agar
    // reconcile overdue / clock test tidak saling memengaruhi.
    fileParallelism: false,
    sequence: { concurrent: false },
  },
});
