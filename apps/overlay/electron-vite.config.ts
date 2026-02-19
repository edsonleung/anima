import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import path from 'path';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@anima/protocol': path.resolve(__dirname, '../../packages/protocol/src/index.ts'),
        '@anima/state-machine': path.resolve(__dirname, '../../packages/state-machine/src/index.ts'),
        '@anima/event-server': path.resolve(__dirname, '../../packages/event-server/src/index.ts'),
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
  },
  renderer: {
    resolve: {
      alias: {
        '@anima/protocol': path.resolve(__dirname, '../../packages/protocol/src/index.ts'),
        '@anima/state-machine': path.resolve(__dirname, '../../packages/state-machine/src/index.ts'),
      },
    },
  },
});
