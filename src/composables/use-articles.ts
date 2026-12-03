import { inject, onMounted, ref, shallowRef, type Ref } from 'vue';

import { waldeKey } from '../internal/context';
import { WaldeUsageError } from '../internal/errors';
import { isNativePost } from '../internal/native-post';

export interface Article {
  slug: string;
  name: string;
}

export interface UseArticlesReturn {
  articles: Ref<Article[]>;
  isLoading: Ref<boolean>;
  error: Ref<Error | null>;
}

export function useArticles(): UseArticlesReturn {
  const ctx = inject(waldeKey);
  if (!ctx) {
    throw new WaldeUsageError('Walde plugin not installed. Call app.use(createWalde(...)) before using composables.');
  }

  const articles = shallowRef<Article[]>([]);
  const isLoading = ref(true);
  const error = ref<Error | null>(null);

  onMounted(async () => {
    try {
      const manifest = await ctx.manifestCache.load();
      // Only native posts are articles: a custom-format post (a catalogue, a
      // brand, an agent) carries typed fields and no markdown body.
      articles.value = manifest.filter(isNativePost).map(toArticle);
    } catch (e) {
      error.value = e instanceof Error ? e : new Error(String(e));
    } finally {
      isLoading.value = false;
    }
  });

  return { articles, isLoading, error };
}

function toArticle(entry: { key: string; name: string }): Article {
  return {
    slug: entry.key.split('/').pop() ?? entry.key,
    name: entry.name,
  };
}
