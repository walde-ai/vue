import type { DefaultUserPoolName, UserPoolName } from '@walde.ai/sdk/browser';

import type { PoolGroupName } from '../internal/auth-types';

type NonEmptyReadonlyArray<T> = readonly [T, ...T[]];

type DefaultPoolGroupsRouteAuth = {
  readonly pool?: never;
  readonly groups: NonEmptyReadonlyArray<PoolGroupName<DefaultUserPoolName>>;
};

type NamedPoolOnlyRouteAuth<P extends string> = P extends string
  ? {
      readonly pool: P;
      readonly groups?: never;
    }
  : never;

type NamedPoolGroupsRouteAuth<P extends string> = P extends string
  ? {
      readonly pool: P;
      readonly groups: NonEmptyReadonlyArray<PoolGroupName<P>>;
    }
  : never;

export type WaldeRouteAuth =
  | true
  | DefaultPoolGroupsRouteAuth
  | NamedPoolOnlyRouteAuth<UserPoolName>
  | NamedPoolGroupsRouteAuth<UserPoolName>;

declare module 'vue-router' {
  interface RouteMeta {
    auth?: WaldeRouteAuth;
  }
}
