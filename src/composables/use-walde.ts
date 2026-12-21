import { hasInjectionContext, inject } from 'vue';

import { waldeKey, type Walde } from '../internal/context';
import { WaldeUsageError } from '../internal/errors';

/**
 * Returns the SDK client that `createWalde(...)` created and provided to the
 * app, so components, stores and adapters share one client and one session.
 *
 * Call it in `setup()`, in another composable, or inside
 * `app.runWithContext(() => useWalde())` when wiring the app outside a
 * component. It throws `WaldeUsageError` outside an injection context and in
 * an app that did not install the plugin.
 */
export function useWalde(): Walde {
  if (!hasInjectionContext()) {
    throw new WaldeUsageError(
      'useWalde() must be called inside setup(), another composable, or app.runWithContext(() => useWalde()).'
    );
  }
  const context = inject(waldeKey, undefined);
  if (context === undefined) {
    throw new WaldeUsageError(
      'useWalde() found no Walde client: call app.use(createWalde({ url })) on this app before calling useWalde().'
    );
  }
  return context.walde;
}
