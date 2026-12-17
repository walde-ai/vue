import { computed, effectScope, ref, type Ref } from 'vue';

import type {
  AuthFuture,
  DefaultUserPoolName,
  Result,
  UserPoolName,
  WaldeError,
  WaldeSignInOutcome,
  WaldeUser,
} from '@walde.ai/sdk/browser';

import { authSessionStoreFor } from '../internal/auth-session-store';
import type { Walde } from '../internal/context';
import {
  captureRouter,
  currentOrigin,
  readRedirectQuery,
  replaceLocation,
} from '../internal/navigation';
import { safeRedirectTarget } from '../internal/redirect-target';
import { resolveWalde } from '../internal/resolve-walde';

export interface UseAuthPresetReturn<P extends string = DefaultUserPoolName> {
  readonly user: Readonly<Ref<WaldeUser<P> | null>>;
  readonly isAuthenticated: Readonly<Ref<boolean>>;
  readonly isLoading: Readonly<Ref<boolean>>;
  readonly error: Readonly<Ref<WaldeError | null>>;
  /** Whether the pool offers Google sign-in, from the user-pools manifest; `false` until it is read. */
  readonly hasGoogle: Readonly<Ref<boolean>>;
  readonly signInWithPassword: (email: string, password: string) => Promise<WaldeSignInOutcome<P> | null>;
  readonly signUp: (email: string, password: string, profile: { readonly name: string }) => Promise<boolean>;
  readonly confirmSignUp: (email: string, code: string) => Promise<boolean>;
  readonly signInWithGoogle: (redirect?: string) => Promise<void>;
  readonly completeGoogleSignIn: () => Promise<boolean>;
  readonly requestPasswordReset: (email: string) => Promise<boolean>;
  readonly resetPassword: (email: string, code: string, newPassword: string) => Promise<boolean>;
  readonly signOut: () => Promise<void>;
}

interface Resolvable<T> {
  resolve(): Promise<Result<T, WaldeError>>;
}

const DEFAULT_POOL_KEY = Symbol('walde-default-user-pool');
const HAS_GOOGLE_BY_WALDE = new WeakMap<Walde, Map<string | typeof DEFAULT_POOL_KEY, Ref<boolean>>>();

/**
 * One `hasGoogle` ref per SDK instance and pool, filled by a single manifest
 * read and held in a detached scope so it outlives the asking component.
 */
function hasGoogleFor(walde: Walde, poolName: string | undefined, auth: AuthFuture<any>): Ref<boolean> {
  let perPool = HAS_GOOGLE_BY_WALDE.get(walde);
  if (perPool === undefined) {
    perPool = new Map();
    HAS_GOOGLE_BY_WALDE.set(walde, perPool);
  }
  const key = poolName ?? DEFAULT_POOL_KEY;
  const existing = perPool.get(key);
  if (existing !== undefined) {
    return existing;
  }
  const state = effectScope(true).run(() => ref(false)) as Ref<boolean>;
  perPool.set(key, state);
  void auth
    .google()
    .available()
    .resolve()
    .then((result) => {
      state.value = result.isOk() && result.value;
    });
  return state;
}

/**
 * The headless Vue auth preset: the `useAuth` state of one pool plus every
 * action a sign-in page needs (password sign-in, sign-up and its
 * confirmation, Google sign-in and its callback, password reset, sign-out).
 * Every action clears `error` when it starts, sets `isLoading` while it runs,
 * and on failure sets `error` and resolves to `false` (`null` for
 * `signInWithPassword`). It needs a pool, not the backend preset.
 */
export function useAuthPreset(): UseAuthPresetReturn<DefaultUserPoolName>;
export function useAuthPreset<P extends UserPoolName>(pool: P): UseAuthPresetReturn<P>;
export function useAuthPreset(pool?: string): UseAuthPresetReturn<any> {
  const walde = resolveWalde();
  const store = authSessionStoreFor<string>(walde, pool);
  const router = captureRouter();
  const auth: AuthFuture<any> = store.auth;

  const pendingActions = ref(0);
  const actionError = ref<WaldeError | null>(null);
  const isLoading = computed<boolean>(() => store.isLoading.value || pendingActions.value > 0);
  const error = computed<WaldeError | null>(() => actionError.value ?? store.error.value);
  const googleState = hasGoogleFor(walde, pool, auth);
  const hasGoogle = computed<boolean>(() => googleState.value);

  /** Runs one SDK call as an action: clears the error, counts as loading, and records a failure. */
  const run = async <T>(future: () => Resolvable<T>): Promise<Result<T, WaldeError>> => {
    actionError.value = null;
    pendingActions.value += 1;
    try {
      const result = await future().resolve();
      if (result.isErr()) {
        actionError.value = result.error;
      }
      return result;
    } finally {
      pendingActions.value -= 1;
    }
  };

  const signInWithPassword = async (email: string, password: string): Promise<WaldeSignInOutcome<any> | null> => {
    const result = await run(() => auth.user({ email }).password(password).signIn());
    return result.isOk() ? result.value : null;
  };

  const signUp = async (email: string, password: string, profile: { readonly name: string }): Promise<boolean> => {
    const result = await run(() =>
      auth.user({ email }).password(password).profile({ name: profile.name }).signUp(),
    );
    return result.isOk();
  };

  const confirmSignUp = async (email: string, code: string): Promise<boolean> => {
    const result = await run(() => auth.user({ email }).code(code).confirm());
    return result.isOk();
  };

  const signInWithGoogle = async (redirect?: string): Promise<void> => {
    let target: string | undefined = redirect;
    if (target === undefined) {
      // The router guard's `redirect` query; one that is not a same-origin path is dropped.
      const fromQuery = safeRedirectTarget(readRedirectQuery(router), currentOrigin());
      target = fromQuery.isSome() ? fromQuery.value : undefined;
    }
    await run(() => auth.google().signIn(target === undefined ? undefined : { redirect: target }));
  };

  const completeGoogleSignIn = async (): Promise<boolean> => {
    // Unproven live behaviour 3 (spec, Mocks and live behaviour): whether Cognito fails the first
    // sign-in after the trigger links an account. If it does, this is where to retry it once.
    const result = await run(() => auth.google().completeSignIn());
    if (result.isErr()) {
      return false;
    }
    // The SDK checked the redirect as a same-origin path when the sign-in started.
    await replaceLocation(router, result.value.redirect);
    return true;
  };

  const requestPasswordReset = async (email: string): Promise<boolean> => {
    const result = await run(() => auth.user({ email }).forgotPassword());
    return result.isOk();
  };

  const resetPassword = async (email: string, code: string, newPassword: string): Promise<boolean> => {
    const result = await run(() => auth.user({ email }).code(code).password(newPassword).resetPassword());
    return result.isOk();
  };

  const signOut = async (): Promise<void> => {
    await run(() => auth.session().signOut());
  };

  return {
    user: store.user,
    isAuthenticated: store.isAuthenticated,
    isLoading,
    error,
    hasGoogle,
    signInWithPassword,
    signUp,
    confirmSignUp,
    signInWithGoogle,
    completeGoogleSignIn,
    requestPasswordReset,
    resetPassword,
    signOut,
  };
}
