// Plugin
export { createWalde } from './plugin';
export type { WaldePluginOptions } from './plugin';
export { useWalde } from './composables/use-walde';
export type { Walde } from './internal/context';

// Generic composables
export { useContent } from './composables/use-content';
export type { UseContentReturn } from './composables/use-content';
export { useContentList } from './composables/use-content-list';
export type { UseContentListReturn } from './composables/use-content-list';

// Opinionated article composables
export { useArticle } from './composables/use-article';
export type { ArticleContent, UseArticleReturn } from './composables/use-article';
export { useArticles } from './composables/use-articles';
export type { Article, UseArticlesReturn } from './composables/use-articles';

// Authentication composable and router guard
export { useAuth } from './composables/use-auth';
export type { UseAuthReturn } from './composables/use-auth';
export { useAuthPreset } from './composables/use-auth-preset';
export type { UseAuthPresetReturn } from './composables/use-auth-preset';
export { authGuard } from './router/auth-guard';
export type { AuthGuardOptions } from './router/auth-guard';
export type { WaldeRouteAuth } from './router/route-meta';

// Feed composable
export { useFeed } from './composables/use-feed';
export type { UseFeedArguments, UseFeedListeners, UseFeedOptions, UseFeedReturn } from './composables/use-feed';

// Re-exports of relevant SDK types
export type { FrontendContent, ManifestContent, ContentPart } from '@walde.ai/sdk/browser';

// Error types
export { WaldeUsageError, WaldeValidationError } from './internal/errors';
