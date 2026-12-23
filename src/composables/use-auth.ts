import type { Ref } from 'vue';

import type {
  AuthFuture,
  DefaultUserPoolName,
  UserPoolName,
  WaldeError,
  WaldeUser,
} from '@walde.ai/sdk/browser';

import { authSessionStoreFor } from '../internal/auth-session-store';
import type { PoolGroupName } from '../internal/auth-types';
import {
  FALLBACK_REDIRECT_PATH,
  captureRouter,
  currentOrigin,
  readRedirectQuery,
  replaceLocation,
} from '../internal/navigation';
import { safeRedirectTarget } from '../internal/redirect-target';
import { resolveWalde } from '../internal/resolve-walde';

export interface UseAuthReturn<P extends string = DefaultUserPoolName> {
  readonly user: Readonly<Ref<WaldeUser<P> | null>>;
  readonly isAuthenticated: Readonly<Ref<boolean>>;
  readonly isLoading: Readonly<Ref<boolean>>;
  /** The error of the last session check, or `null`. A check without a connection sets it and keeps `user`. */
  readonly error: Readonly<Ref<WaldeError | null>>;
  readonly inGroup: (name: PoolGroupName<P>) => boolean;
  readonly auth: AuthFuture<P>;
  readonly redirectBack: () => Promise<void>;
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
    const resolved = safeRedirectTarget(readRedirectQuery(router), currentOrigin());
    await replaceLocation(router, resolved.isSome() ? resolved.value : FALLBACK_REDIRECT_PATH);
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
