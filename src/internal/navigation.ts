import { hasInjectionContext } from 'vue';
import { useRouter, type Router } from 'vue-router';

export const REDIRECT_QUERY_PARAM = 'redirect';
export const FALLBACK_REDIRECT_PATH = '/';

/** The active router when called in an injection context with one installed, otherwise `null`. */
export function captureRouter(): Router | null {
  if (!hasInjectionContext()) {
    return null;
  } else {
    const router = useRouter() as Router | undefined;
    if (router !== undefined && typeof router.replace === 'function') {
      return router;
    } else {
      return null;
    }
  }
}

export function currentOrigin(): string {
  if (typeof window !== 'undefined' && window.location !== undefined) {
    return window.location.origin;
  } else {
    return '';
  }
}

/** The `redirect` query of the page URL, as the router would read it. */
export function readWindowRedirectParam(): string | readonly string[] | undefined {
  if (typeof window === 'undefined' || window.location === undefined) {
    return undefined;
  } else {
    const values = new URLSearchParams(window.location.search).getAll(REDIRECT_QUERY_PARAM);
    if (values.length === 0) {
      return undefined;
    } else if (values.length === 1) {
      return values[0];
    } else {
      return values;
    }
  }
}

/** The current route's raw `redirect` query, through the router when one is installed. */
export function readRedirectQuery(router: Router | null): unknown {
  if (router !== null) {
    return router.currentRoute.value.query[REDIRECT_QUERY_PARAM];
  } else {
    return readWindowRedirectParam();
  }
}

/**
 * Replaces the current history entry with `target`, through the router when
 * one is installed and `window.location.replace` otherwise.
 */
export async function replaceLocation(router: Router | null, target: string): Promise<void> {
  if (router !== null) {
    await router.replace(target);
  } else if (typeof window !== 'undefined' && window.location !== undefined) {
    window.location.replace(target);
  }
}
