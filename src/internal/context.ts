import { type InjectionKey } from 'vue';

import { MakeWalde } from '@walde.ai/sdk/browser';
import type { ManifestCache } from './manifest-cache';

export type Walde = ReturnType<typeof MakeWalde>;

export interface WaldeContext {
  walde: Walde;
  manifestCache: ManifestCache;
}

export const waldeKey: InjectionKey<WaldeContext> = Symbol('walde');
