import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: ['src/index.ts'],
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    external: ['vue', 'vue-router', '@walde.ai/sdk'],
    clean: true,
  },
  {
    entry: ['src/service-worker/walde-sw.ts'],
    format: ['esm'],
    outDir: 'dist',
    sourcemap: false,
    noExternal: [/.*/],
  },
]);
