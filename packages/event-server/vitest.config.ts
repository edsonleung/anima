import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    include: ['__tests__/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@anima/protocol': path.resolve(__dirname, '../protocol/src/index.ts'),
    },
  },
});
