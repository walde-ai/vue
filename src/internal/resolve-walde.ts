import { hasInjectionContext, inject } from 'vue';

import { waldeKey, type Walde } from './context';
import { sharedWalde } from './shared-walde';

/**
 * Returns the SDK instance installed by `createWalde(...)` when reachable in
 * the active Vue injection context, and otherwise the page's shared fallback.
 */
export function resolveWalde(): Walde {
  if (hasInjectionContext()) {
    const context = inject(waldeKey, undefined);
    if (context !== undefined) {
      return context.walde;
    } else {
      return sharedWalde();
    }
  } else {
    return sharedWalde();
  }
}
