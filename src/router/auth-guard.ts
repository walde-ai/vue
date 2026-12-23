import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router';

import { authSessionStoreFor } from '../internal/auth-session-store';
import { WaldeUsageError } from '../internal/errors';
import { resolveWalde } from '../internal/resolve-walde';
import { gotNoAnswer } from '../internal/session-failure';
import type { WaldeRouteAuth } from './route-meta';

const REDIRECT_QUERY_PARAM = 'redirect';

export interface AuthGuardOptions {
  readonly signIn: string;
  readonly forbidden: string;
}

interface ParsedRouteAuthRule {
  readonly poolName: string | undefined;
  readonly requiredGroups: readonly string[] | null;
}

function assertSingleLeadingSlash(memberName: 'signIn' | 'forbidden', value: string): void {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.startsWith('/\\')
  ) {
    throw new WaldeUsageError(
      `authGuard option "${memberName}" must start with a single "/".`,
    );
  }
}

function parseRouteAuthRule(rule: WaldeRouteAuth, routePath: string): ParsedRouteAuthRule {
  if (rule === true) {
    return { poolName: undefined, requiredGroups: null };
  } else if (typeof rule === 'object' && rule !== null) {
    const candidate = rule as { readonly pool?: unknown; readonly groups?: unknown };
    const poolName = typeof candidate.pool === 'string' ? candidate.pool : undefined;
    if ('groups' in candidate && candidate.groups !== undefined) {
      if (!Array.isArray(candidate.groups) || candidate.groups.length === 0) {
        throw new WaldeUsageError(
          `Route "${routePath}" declares an empty meta.auth.groups array.`,
        );
      } else {
        return {
          poolName,
          requiredGroups: candidate.groups as readonly string[],
        };
      }
    } else {
      return { poolName, requiredGroups: null };
    }
  } else {
    throw new WaldeUsageError(
      `Route "${routePath}" declares an invalid meta.auth value.`,
    );
  }
}

export function authGuard(
  options: AuthGuardOptions,
): (to: RouteLocationNormalized) => Promise<boolean | RouteLocationRaw> {
  if (options === null || options === undefined || typeof options !== 'object') {
    throw new WaldeUsageError('authGuard requires an options object with "signIn" and "forbidden".');
  }
  assertSingleLeadingSlash('signIn', options.signIn);
  assertSingleLeadingSlash('forbidden', options.forbidden);

  const signInPath = options.signIn;
  const forbiddenPath = options.forbidden;

  return async (to: RouteLocationNormalized): Promise<boolean | RouteLocationRaw> => {
    const rule = to.meta.auth;
    if (rule === undefined) {
      return true;
    }

    if (to.path === signInPath || to.path === forbiddenPath) {
      return true;
    }

    const parsed = parseRouteAuthRule(rule, to.path);
    const walde = resolveWalde();
    const store = authSessionStoreFor<string>(walde, parsed.poolName);
    const result = await store.current();

    if (result.isErr()) {
      if (gotNoAnswer(result.error)) {
        // Whether anybody is signed in is unknown, and the sign-in page needs the network too:
        // the page renders and shows `error` from `useAuth`.
        return true;
      }
      return {
        path: signInPath,
        query: { [REDIRECT_QUERY_PARAM]: to.fullPath },
      };
    }

    const maybeUser = result.value;
    if (maybeUser.isNone()) {
      return {
        path: signInPath,
        query: { [REDIRECT_QUERY_PARAM]: to.fullPath },
      };
    }

    if (parsed.requiredGroups !== null) {
      const userGroups = maybeUser.value.groups as readonly string[];
      const hasAnyGroup = parsed.requiredGroups.some((group) => userGroups.includes(group));
      if (!hasAnyGroup) {
        return forbiddenPath;
      }
    }

    return true;
  };
}
