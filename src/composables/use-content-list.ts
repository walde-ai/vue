import { inject, onMounted, ref, shallowRef, type Ref } from 'vue';

import type { ManifestContent } from '@walde.ai/sdk/browser';

import { waldeKey } from '../internal/context';
import { WaldeUsageError } from '../internal/errors';

export interface UseContentListReturn {
  contents: Ref<ManifestContent[]>;
  isLoading: Ref<boolean>;
  error: Ref<Error | null>;
}

export function useContentList(): UseContentListReturn {
  const ctx = inject(waldeKey);
  if (!ctx) {
    throw new WaldeUsageError('Walde plugin not installed. Call app.use(createWalde(...)) before using composables.');
  }

  const contents = shallowRef<ManifestContent[]>([]);
  const isLoading = ref(true);
  const error = ref<Error | null>(null);

  onMounted(async () => {
    try {
      const manifest = await ctx.manifestCache.load();
      contents.value = manifest;
    } catch (e) {
      error.value = e instanceof Error ? e : new Error(String(e));
    } finally {
      isLoading.value = false;
    }
  });

  return { contents, isLoading, error };
}
