import type {
  WaldeUserPoolClass,
  WaldeUserPoolGroupName,
  WaldeUserPoolRegistry,
} from '@walde.ai/sdk/browser';

/**
 * Union of declared group names for pool `P` in `WaldeUserPoolRegistry`, or
 * `never` when the pool declares no groups or no pools are registered.
 */
export type PoolGroupName<P extends string> = [P] extends [never]
  ? never
  : WaldeUserPoolRegistry extends { pools: infer TPools }
    ? P extends keyof TPools
      ? TPools[P] extends WaldeUserPoolClass
        ? WaldeUserPoolGroupName<TPools[P]>
        : never
      : never
    : never;
