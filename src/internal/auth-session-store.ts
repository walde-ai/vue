import { computed, effectScope, ref, shallowRef, type Ref } from 'vue';

import {
  ok,
  type AuthFuture,
  type DefaultUserPoolName,
  type Option,
  type Result,
  type WaldeError,
  type WaldeUser,
} from '@walde.ai/sdk/browser';

import type { Walde } from './context';
import { gotNoAnswer } from './session-failure';

const DEFAULT_POOL_KEY = Symbol('walde-default-user-pool');

type PoolStoreKey = string | typeof DEFAULT_POOL_KEY;

const STORES_BY_WALDE = new WeakMap<Walde, Map<PoolStoreKey, AuthSessionStore<any>>>();

function openAuthFuture<P extends string>(
  walde: Walde,
  poolName: string | undefined,
): AuthFuture<P> {
  if (poolName === undefined) {
    return walde.auth() as unknown as AuthFuture<P>;
  } else {
    const namedAuth = walde.auth as unknown as (pool: string) => AuthFuture<P>;
    return namedAuth.call(walde, poolName);
  }
}

/**
 * Holds one user pool's reactive authentication session for one SDK instance.
 * Created inside a detached Vue effect scope so its reactive state outlives
 * any individual component that subscribes to it.
 */
export class AuthSessionStore<P extends string = DefaultUserPoolName> {
  readonly user: Readonly<Ref<WaldeUser<P> | null>>;
  readonly isAuthenticated: Readonly<Ref<boolean>>;
  readonly isLoading: Readonly<Ref<boolean>>;
  readonly error: Readonly<Ref<WaldeError | null>>;
  readonly auth: AuthFuture<P>;

  /** The SDK's last answer about the session: a user, nobody (`none`), or `null` while it gave none. */
  private readonly answerState: Ref<Option<WaldeUser<P>> | null>;
  private readonly loadingState: Ref<boolean>;
  private readonly errorState: Ref<WaldeError | null>;
  private changeCounter = 0;

  constructor(walde: Walde, poolName: string | undefined) {
    this.auth = openAuthFuture<P>(walde, poolName);

    const scope = effectScope(true);
    const created = scope.run(() => {
      const answerState = shallowRef<Option<WaldeUser<P>> | null>(null);
      const loadingState = ref<boolean>(true);
      const errorState = ref<WaldeError | null>(null);

      const user = computed<WaldeUser<P> | null>(() => {
        const answer = answerState.value;
        return answer !== null && answer.isSome() ? answer.value : null;
      });
      const isAuthenticated = computed<boolean>(() => user.value !== null);
      const isLoading = computed<boolean>(() => loadingState.value);
      const error = computed<WaldeError | null>(() => errorState.value);

      return { answerState, loadingState, errorState, user, isAuthenticated, isLoading, error };
    });

    if (created === undefined) {
      throw new Error('Failed to initialize detached Vue effect scope for AuthSessionStore.');
    }

    this.answerState = created.answerState;
    this.loadingState = created.loadingState;
    this.errorState = created.errorState;
    this.user = created.user;
    this.isAuthenticated = created.isAuthenticated;
    this.isLoading = created.isLoading;
    this.error = created.error;

    this.auth.session().onChange((nextUser: Option<WaldeUser<P>>) => {
      this.applySessionChange(nextUser);
    });

    void this.runInitialResolution();
  }

  /**
   * Re-reads the pool's session via `session().resolve()`, applies the outcome
   * unless a newer `onChange` event arrived in flight, and returns the result.
   *
   * A check that got no answer, as without a connection, leaves the session as
   * it was: it sets `error`, keeps `user`, and returns the SDK's last answer
   * in place of the error. The error is returned only when this page has had
   * no answer yet.
   */
  async current(): Promise<Result<Option<WaldeUser<P>>, WaldeError>> {
    const startCounter = this.changeCounter;
    const result = await this.auth.session().resolve();
    const isLatest = this.changeCounter === startCounter;

    if (result.isErr() && gotNoAnswer(result.error)) {
      if (isLatest) {
        this.errorState.value = result.error;
      }
      const lastAnswer = this.answerState.value;
      return lastAnswer === null ? result : ok(lastAnswer);
    }

    if (isLatest) {
      if (result.isOk()) {
        this.errorState.value = null;
        this.answerState.value = result.value;
      } else {
        this.errorState.value = result.error;
        this.answerState.value = null;
      }
    }
    return result;
  }

  private applySessionChange(nextUser: Option<WaldeUser<P>>): void {
    this.changeCounter += 1;
    this.errorState.value = null;
    this.answerState.value = nextUser;
  }

  private async runInitialResolution(): Promise<void> {
    try {
      await this.current();
    } finally {
      this.loadingState.value = false;
    }
  }
}

/**
 * Returns the single `AuthSessionStore` for a given SDK instance and pool key,
 * creating it on first access.
 */
export function authSessionStoreFor<P extends string = DefaultUserPoolName>(
  walde: Walde,
  poolName: string | undefined,
): AuthSessionStore<P> {
  let perPool = STORES_BY_WALDE.get(walde);
  if (perPool === undefined) {
    perPool = new Map<PoolStoreKey, AuthSessionStore<any>>();
    STORES_BY_WALDE.set(walde, perPool);
  }

  const key: PoolStoreKey = poolName === undefined ? DEFAULT_POOL_KEY : poolName;
  const existing = perPool.get(key);
  if (existing !== undefined) {
    return existing as AuthSessionStore<P>;
  } else {
    const created = new AuthSessionStore<P>(walde, poolName);
    perPool.set(key, created);
    return created;
  }
}
