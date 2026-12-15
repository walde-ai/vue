import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import esbuild from '../sdk/node_modules/esbuild/lib/main.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outDir = path.join(__dirname, 'dist');
const watch = process.argv.includes('--watch');

const shared = {
  bundle: true,
  sourcemap: true,
  target: ['es2022'],
  external: ['vue', 'vue-router', '@walde.ai/sdk'],
  logLevel: 'info',
};

async function buildOnce() {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  await esbuild.build({
    ...shared,
    entryPoints: ['src/index.ts'],
    format: 'esm',
    platform: 'browser',
    outfile: path.join(outDir, 'index.js'),
  });

  await esbuild.build({
    ...shared,
    entryPoints: ['src/index.ts'],
    format: 'cjs',
    platform: 'browser',
    outfile: path.join(outDir, 'index.cjs'),
  });

  await esbuild.build({
    bundle: true,
    sourcemap: false,
    target: ['es2022'],
    entryPoints: ['src/service-worker/walde-sw.ts'],
    format: 'esm',
    platform: 'browser',
    outfile: path.join(outDir, 'walde-sw.js'),
    logLevel: 'info',
  });
}

if (!watch) {
  await buildOnce();
} else {
  const indexContext = await esbuild.context({
    ...shared,
    entryPoints: ['src/index.ts'],
    format: 'esm',
    platform: 'browser',
    outfile: path.join(outDir, 'index.js'),
  });

  const indexCjsContext = await esbuild.context({
    ...shared,
    entryPoints: ['src/index.ts'],
    format: 'cjs',
    platform: 'browser',
    outfile: path.join(outDir, 'index.cjs'),
  });

  const swContext = await esbuild.context({
    bundle: true,
    sourcemap: false,
    target: ['es2022'],
    entryPoints: ['src/service-worker/walde-sw.ts'],
    format: 'esm',
    platform: 'browser',
    outfile: path.join(outDir, 'walde-sw.js'),
    logLevel: 'info',
  });

  await Promise.all([indexContext.watch(), indexCjsContext.watch(), swContext.watch()]);
  process.stdin.resume();
}
