import { hasInjectionContext, type Ref } from 'vue';
import { useRouter, type Router } from 'vue-router';

import type {
  AuthFuture,
  DefaultUserPoolName,
  UserPoolName,
  WaldeError,
  WaldeUser,
} from '@walde.ai/sdk/browser';

import { authSessionStoreFor } from '../internal/auth-session-store';
import type { PoolGroupName } from '../internal/auth-types';
import { safeRedirectTarget } from '../internal/redirect-target';
import { resolveWalde } from '../internal/resolve-walde';

const REDIRECT_QUERY_PARAM = 'redirect';
const FALLBACK_REDIRECT_PATH = '/';

export interface UseAuthReturn<P extends string = DefaultUserPoolName> {
  readonly user: Readonly<Ref<WaldeUser<P> | null>>;
  readonly isAuthenticated: Readonly<Ref<boolean>>;
  readonly isLoading: Readonly<Ref<boolean>>;
  readonly error: Readonly<Ref<WaldeError | null>>;
  readonly inGroup: (name: PoolGroupName<P>) => boolean;
  readonly auth: AuthFuture<P>;
  readonly redirectBack: () => Promise<void>;
}

function captureRouter(): Router | null {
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

function currentOrigin(): string {
  if (typeof window !== 'undefined' && window.location !== undefined) {
    return window.location.origin;
  } else {
    return '';
  }
}

function readWindowRedirectParam(): string | readonly string[] | undefined {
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

export function useAuth(): UseAuthReturn<DefaultUserPoolName>;
export function useAuth<P extends UserPoolName>(pool: P): UseAuthReturn<P>;
export function useAuth(pool?: string): UseAuthReturn<any> {
  const walde = resolveWalde();
  const store = authSessionStoreFor<string>(walde, pool);
  const router = captureRouter();

  const inGroup = (name: PoolGroupName<string>): boolean => {
    const currentUser = store.user.value;
    if (currentUser === null) {
      return false;
    } else {
      return (currentUser.groups as readonly string[]).includes(name);
    }
  };

  const redirectBack = async (): Promise<void> => {
    const origin = currentOrigin();
    if (router !== null) {
      const rawRedirect = router.currentRoute.value.query[REDIRECT_QUERY_PARAM];
      const resolved = safeRedirectTarget(rawRedirect, origin);
      const target = resolved.isSome() ? resolved.value : FALLBACK_REDIRECT_PATH;
      await router.replace(target);
    } else {
      const rawRedirect = readWindowRedirectParam();
      const resolved = safeRedirectTarget(rawRedirect, origin);
      const target = resolved.isSome() ? resolved.value : FALLBACK_REDIRECT_PATH;
      if (typeof window !== 'undefined' && window.location !== undefined) {
        window.location.replace(target);
      }
    }
  };

  return {
    user: store.user,
    isAuthenticated: store.isAuthenticated,
    isLoading: store.isLoading,
    error: store.error,
    inGroup,
    auth: store.auth,
    redirectBack,
  };
}
