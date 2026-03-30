// Plugin
export { createWalde } from './plugin';
export type { WaldePluginOptions } from './plugin';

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

// Re-exports of relevant SDK types
export type { FrontendContent, ManifestContent, ContentPart } from '@walde.ai/sdk/browser';

// Error types
export { WaldeUsageError, WaldeValidationError } from './internal/errors';
