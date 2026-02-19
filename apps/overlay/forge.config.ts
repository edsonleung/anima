import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerDMG } from '@electron-forge/maker-dmg';
import { MakerZIP } from '@electron-forge/maker-zip';

const config: ForgeConfig = {
  packagerConfig: {
    name: 'Anima',
    executableName: 'anima',
    asar: false, // Disable asar — workspace deps need flat access in pnpm monorepo
    prune: false, // Disable flora-colossus dependency walker — doesn't work with pnpm symlinks
    // Instead, we filter manually via ignore function
    ignore: (path: string) => {
      // Always include the root
      if (!path) return false;

      // Include compiled output
      if (path.startsWith('/dist')) return false;

      // Include package.json
      if (path === '/package.json') return false;

      // Include renderer HTML + assets
      if (path.startsWith('/src/renderer')) return false;
      if (path.startsWith('/assets')) return false;

      // Include node_modules — but only production deps
      if (path.startsWith('/node_modules')) {
        // Exclude @types — not needed at runtime
        if (path.includes('/@types/')) return true;
        // Exclude dev tools
        if (path.includes('/@electron-forge/')) return true;
        if (path.includes('/typescript/')) return true;
        if (path.includes('/electron/')) return true;
        // Include everything else
        return false;
      }

      // Exclude everything else (src/, tsconfig, forge.config, etc.)
      return true;
    },
  },
  makers: [
    new MakerZIP({}, ['darwin', 'linux']),
    new MakerDMG({
      format: 'ULFO',
    }),
  ],
};

export default config;
