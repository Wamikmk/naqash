import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  plugins: [preact()],
  // Three.js is one lazy chunk (~140 KB gzipped) loaded only for the 3D reveal (M3).
  build: { chunkSizeWarningLimit: 600 },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
});
