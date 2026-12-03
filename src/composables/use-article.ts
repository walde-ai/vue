import { inject, watch, toValue, ref, shallowRef, type Ref, type MaybeRefOrGetter } from 'vue';
import { marked } from 'marked';

import type { ManifestContent } from '@walde.ai/sdk/browser';

import { waldeKey } from '../internal/context';
import { WaldeUsageError, WaldeValidationError } from '../internal/errors';
import { isNativePost } from '../internal/native-post';

export interface ArticleContent {
  body: string;
}

export interface UseArticleReturn {
  article: Ref<ArticleContent | null>;
  isLoading: Ref<boolean>;
  error: Ref<Error | null>;
}

export function useArticle(slug: MaybeRefOrGetter<string>): UseArticleReturn {
  const ctx = inject(waldeKey);
  if (!ctx) {
    throw new WaldeUsageError('Walde plugin not installed. Call app.use(createWalde(...)) before using composables.');
  }

  const article = shallowRef<ArticleContent | null>(null);
  const isLoading = ref(true);
  const error = ref<Error | null>(null);
  let activeRequestId = 0;

  watch(() => toValue(slug), async (currentSlug) => {
    const requestId = ++activeRequestId;
    isLoading.value = true;
    error.value = null;
    article.value = null;

    try {
      const manifest = await ctx.manifestCache.load();
      if (requestId !== activeRequestId) return;

      const entry = findBySlug(manifest, currentSlug);

      if (!entry) {
        error.value = new WaldeValidationError(`Content not found for slug: ${currentSlug}`);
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

      const content = result.unwrap();
      const parts = Object.values(content.parts) as Array<{ format: string; data: unknown }>;
      const markdown = parts
        .filter(p => p.format === 'markdown')
        .map(p => String(p.data))
        .join('\n\n');

      article.value = {
        body: marked.parse(markdown) as string,
      };
    } catch (e) {
      if (requestId !== activeRequestId) return;
      error.value = e instanceof Error ? e : new Error(String(e));
    } finally {
      if (requestId === activeRequestId) {
        isLoading.value = false;
      }
    }
  }, { immediate: true });

  return { article, isLoading, error };
}

function findBySlug(manifest: ManifestContent[], slug: string): ManifestContent | undefined {
  // An article slug resolves to a native post only: a custom-format post
  // sharing the slug has no markdown body to render.
  return manifest.find(c => isNativePost(c) && (c.key === slug || c.key.endsWith(`/${slug}`)));
}
