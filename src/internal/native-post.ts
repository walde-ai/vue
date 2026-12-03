import type { ManifestContent } from '@walde.ai/sdk/browser';

/**
 * The format id of a native post — the markdown article a composable can
 * render. Custom-format posts (catalogues, brands, agents…) carry their own
 * typed fields and no markdown body.
 */
export const NATIVE_POST_FORMAT_ID = 'native:post:v01';

/**
 * Whether a manifest entry is a native post. The manifest carries each
 * entry's format since the reference-fields rollout; an entry read back
 * with the empty format id comes from a document written before the
 * attribute existed, which only ever held native posts, so it is kept.
 */
export function isNativePost(entry: Pick<ManifestContent, 'formatId'>): boolean {
  return entry.formatId === NATIVE_POST_FORMAT_ID || entry.formatId === '';
}
