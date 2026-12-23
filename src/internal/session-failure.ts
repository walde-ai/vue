import { WaldeNetworkError, type WaldeError } from '@walde.ai/sdk/browser';

/** `details.reason` of the SDK's error for a site that answers a page in place of its user pools manifest. */
const NOT_A_MANIFEST_REASON = 'not-a-manifest';

/**
 * Whether a session check failed because no answer came back, as without a
 * connection. Such a failure says nothing about the session, while every other
 * one does. The class alone does not tell: `WaldeNetworkError` is also the
 * error of an answer with a failing status, which carries `statusCode`, and of
 * a site that serves no manifest but a page.
 */
export function gotNoAnswer(error: WaldeError): boolean {
  return (
    error instanceof WaldeNetworkError &&
    error.details?.statusCode === undefined &&
    error.details?.reason !== NOT_A_MANIFEST_REASON
  );
}
