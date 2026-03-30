import { inject, watch, toValue, ref, shallowRef, type Ref, type MaybeRefOrGetter } from 'vue';

import type { FrontendContent } from '@walde.ai/sdk/browser';

import { waldeKey } from '../internal/context';
import { WaldeUsageError, WaldeValidationError } from '../internal/errors';

export interface UseContentReturn {
  content: Ref<FrontendContent | null>;
  isLoading: Ref<boolean>;
  error: Ref<Error | null>;
}

export function useContent(key: MaybeRefOrGetter<string>): UseContentReturn {
  const ctx = inject(waldeKey);
  if (!ctx) {
    throw new WaldeUsageError('Walde plugin not installed. Call app.use(createWalde(...)) before using composables.');
  }

  const content = shallowRef<FrontendContent | null>(null);
  const isLoading = ref(true);
  const error = ref<Error | null>(null);
  let activeRequestId = 0;

  watch(() => toValue(key), async (currentKey) => {
    const requestId = ++activeRequestId;
    isLoading.value = true;
    error.value = null;
    content.value = null;

    try {
      const manifest = await ctx.manifestCache.load();
      if (requestId !== activeRequestId) return;

      const entry = manifest.find(c => c.key === currentKey);

      if (!entry) {
        error.value = new WaldeValidationError(`Content not found for key: ${currentKey}`);
        return;
      }

      const result = await ctx.walde
        .contents()
        .id(entry.id)
        .locale(entry.locales[0])
        .resolve();

      if (requestId !== activeRequestId) return;

      if (result.isErr()) {
        error.value = result.unwrapErr() as Error;
        return;
      }

      content.value = result.unwrap();
    } catch (e) {
      if (requestId !== activeRequestId) return;
      error.value = e instanceof Error ? e : new Error(String(e));
    } finally {
      if (requestId === activeRequestId) {
        isLoading.value = false;
      }
    }
  }, { immediate: true });

  return { content, isLoading, error };
}
