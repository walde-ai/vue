import { computed, effectScope, ref, shallowRef, type Ref } from 'vue';

import type {
  AuthFuture,
  DefaultUserPoolName,
  Option,
  Result,
  WaldeError,
  WaldeUser,
} from '@walde.ai/sdk/browser';

import type { Walde } from './context';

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

  private readonly userState: Ref<WaldeUser<P> | null>;
  private readonly loadingState: Ref<boolean>;
  private readonly errorState: Ref<WaldeError | null>;
  private changeCounter = 0;

  constructor(walde: Walde, poolName: string | undefined) {
    this.auth = openAuthFuture<P>(walde, poolName);

    const scope = effectScope(true);
    const created = scope.run(() => {
      const userState = shallowRef<WaldeUser<P> | null>(null);
      const loadingState = ref<boolean>(true);
      const errorState = ref<WaldeError | null>(null);

      const user = computed<WaldeUser<P> | null>(() => userState.value);
      const isAuthenticated = computed<boolean>(() => userState.value !== null);
      const isLoading = computed<boolean>(() => loadingState.value);
      const error = computed<WaldeError | null>(() => errorState.value);

      return { userState, loadingState, errorState, user, isAuthenticated, isLoading, error };
    });

    if (created === undefined) {
      throw new Error('Failed to initialize detached Vue effect scope for AuthSessionStore.');
    }

    this.userState = created.userState;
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
   */
  async current(): Promise<Result<Option<WaldeUser<P>>, WaldeError>> {
    const startCounter = this.changeCounter;
    const result = await this.auth.session().resolve();

    if (this.changeCounter === startCounter) {
      if (result.isOk()) {
        this.errorState.value = null;
        if (result.value.isSome()) {
          this.userState.value = result.value.value;
        } else {
          this.userState.value = null;
        }
      } else {
        this.userState.value = null;
        this.errorState.value = result.error;
      }
    }

    return result;
  }

  private applySessionChange(nextUser: Option<WaldeUser<P>>): void {
    this.changeCounter += 1;
    this.errorState.value = null;
    if (nextUser.isSome()) {
      this.userState.value = nextUser.value;
    } else {
      this.userState.value = null;
    }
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
