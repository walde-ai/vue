import { MakeWalde } from '@walde.ai/sdk/browser';

import type { Walde } from './context';

let cachedWalde: Walde | null = null;

/**
 * Lazily creates and returns one shared `MakeWalde()` instance for the page,
 * used when `useAuth` or `authGuard` runs outside a `createWalde(...)` plugin.
 */
export function sharedWalde(): Walde {
  if (cachedWalde === null) {
    cachedWalde = MakeWalde();
  }
  return cachedWalde;
}
