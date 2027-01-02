import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import esbuild from '../sdk/node_modules/esbuild/lib/main.js';
import { noticesOf } from '../../tools/scripts/lib/bundle-notices.mjs';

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

  const results = [];
  results.push(await esbuild.build({
    ...shared,
    metafile: true,
    entryPoints: ['src/index.ts'],
    format: 'esm',
    platform: 'browser',
    outfile: path.join(outDir, 'index.js'),
  }));

  results.push(await esbuild.build({
    ...shared,
    metafile: true,
    entryPoints: ['src/index.ts'],
    format: 'cjs',
    platform: 'browser',
    outfile: path.join(outDir, 'index.cjs'),
  }));

  results.push(await esbuild.build({
    bundle: true,
    metafile: true,
    sourcemap: false,
    target: ['es2022'],
    entryPoints: ['src/service-worker/walde-sw.ts'],
    format: 'esm',
    platform: 'browser',
    outfile: path.join(outDir, 'walde-sw.js'),
    logLevel: 'info',
  }));

  // The licences of what the bundles contain, for the package that we publish.
  // tools/scripts/check-licence-notices.mjs compares them with the metafile,
  // which is not published (docs/meta/third-party-licences.md).
  const metafile = { outputs: Object.assign({}, ...results.map((result) => result.metafile.outputs)) };
  fs.mkdirSync(path.join(__dirname, 'build'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'build/metafile.json'), JSON.stringify(metafile));
  fs.writeFileSync(path.join(outDir, 'THIRD_PARTY_NOTICES.txt'), noticesOf(metafile, { base: process.cwd(), file: 'This package' }));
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
