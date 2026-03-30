import { type App, type Plugin } from 'vue';

import { MakeWalde } from '@walde.ai/sdk/browser';

import { waldeKey, type WaldeContext } from './internal/context';
import { ManifestCache } from './internal/manifest-cache';
import { registerServiceWorker } from './service-worker/register';

export interface WaldePluginOptions {
  url: string;
  serviceWorker?: boolean;
}

export function createWalde(options: WaldePluginOptions): Plugin<[]> {
  const walde = MakeWalde({ url: options.url });
  const manifestCache = new ManifestCache(walde);
  const context: WaldeContext = { walde, manifestCache };
  const serviceWorkerEnabled = options.serviceWorker !== false;

  return {
    install(app: App): void {
      app.provide(waldeKey, context);
      if (serviceWorkerEnabled) {
        registerServiceWorker();
      }
    }
  };
}
