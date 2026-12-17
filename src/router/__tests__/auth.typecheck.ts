/**
 * Compile-time pins for `@walde.ai/vue` authentication (`npm run test:types`):
 * - `useAuth()` targets the default pool (`users`), `useAuth('staff')` targets `staff`,
 *   and `useAuth('nope')` is refused.
 * - `inGroup(...)` accepts declared groups (protected and unprotected alike) and
 *   refuses typos or another pool's groups.
 * - `user`, `isAuthenticated`, `isLoading`, and `error` are read-only refs with exact
 *   pool-parameterised `WaldeUser` and `WaldeError` types.
 * - `vue-router` `RouteMeta` augmentation checks `meta.auth` against all four shapes,
 *   distributing `groups` per pool and refusing empty arrays or wrong-pool groups.
 * - `authGuard(...)` requires both `signIn` and `forbidden` and is assignable to
 *   `router.beforeEach(...)`.
 * - `useAuthPreset()` follows `useAuth()`'s pool typing and types its actions.
 */
import type { Component } from 'vue';
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router';

import {
  WaldeUserAttribute,
  WaldeUserGroup,
  WaldeUserPool,
  type AuthFuture,
  type Option,
  type WaldeError,
  type WaldeUser,
} from '@walde.ai/sdk/browser';

import {
  authGuard,
  useAuth,
  useAuthPreset,
  type AuthGuardOptions,
  type UseAuthPresetReturn,
  type UseAuthReturn,
  type WaldeRouteAuth,
} from '../../index';

class UsersUserPool extends WaldeUserPool {
  static readonly default = true;
  static readonly groups = {
    admin: WaldeUserGroup.group(),
    editor: WaldeUserGroup.group(),
    legacy: WaldeUserGroup.group().unprotected(),
  };
  static readonly attributes = {
    plan: WaldeUserAttribute.string().optional(),
  };
}

class StaffUserPool extends WaldeUserPool {
  static readonly groups = {
    support: WaldeUserGroup.group(),
  };
  static readonly attributes = {
    department: WaldeUserAttribute.string(),
  };
}

declare module '@walde.ai/sdk' {
  interface WaldeUserPoolRegistry {
    pools: {
      users: typeof UsersUserPool;
      staff: typeof StaffUserPool;
    };
    default: typeof UsersUserPool;
  }
}

const StubView = {} as Component;

function pinUseAuthTypes(): void {
  const defaultState: UseAuthReturn<'users'> = useAuth();
  const staffState: UseAuthReturn<'staff'> = useAuth('staff');

  // @ts-expect-error — undeclared pool name is refused
  useAuth('nope');

  // Exact ref value types
  const defaultUser: WaldeUser<'users'> | null = defaultState.user.value;
  const staffUser: WaldeUser<'staff'> | null = staffState.user.value;
  const authenticated: boolean = defaultState.isAuthenticated.value;
  const loading: boolean = defaultState.isLoading.value;
  const sessionError: WaldeError | null = defaultState.error.value;
  const defaultAuthFuture: AuthFuture<'users'> = defaultState.auth;
  const staffAuthFuture: AuthFuture<'staff'> = staffState.auth;
  const backPromise: Promise<void> = defaultState.redirectBack();

  if (defaultUser !== null) {
    const plan: Option<string> = defaultUser.attributes.plan;
    const groups: readonly ('admin' | 'editor' | 'legacy')[] = defaultUser.groups;
    void plan;
    void groups;
  }

  if (staffUser !== null) {
    const department: string = staffUser.attributes.department;
    const groups: readonly 'support'[] = staffUser.groups;
    void department;
    void groups;
  }

  // @ts-expect-error — staff user is not assignable to default pool user
  const wrongPoolUser: WaldeUser<'users'> | null = staffState.user.value;

  // Refs are read-only
  // @ts-expect-error — user ref is read-only
  defaultState.user.value = null;
  // @ts-expect-error — isAuthenticated ref is read-only
  defaultState.isAuthenticated.value = true;
  // @ts-expect-error — isLoading ref is read-only
  defaultState.isLoading.value = false;
  // @ts-expect-error — error ref is read-only
  defaultState.error.value = null;

  // inGroup accepts protected and unprotected groups of the pool only
  const isAdmin: boolean = defaultState.inGroup('admin');
  const isEditor: boolean = defaultState.inGroup('editor');
  const isLegacy: boolean = defaultState.inGroup('legacy');
  const isSupport: boolean = staffState.inGroup('support');

  // @ts-expect-error — misspelled group name is refused
  defaultState.inGroup('admn');
  // @ts-expect-error — staff group is refused on default pool
  defaultState.inGroup('support');
  // @ts-expect-error — default pool group is refused on staff pool
  staffState.inGroup('admin');

  void authenticated;
  void loading;
  void sessionError;
  void defaultAuthFuture;
  void staffAuthFuture;
  void backPromise;
  void wrongPoolUser;
  void isAdmin;
  void isEditor;
  void isLegacy;
  void isSupport;
}

function pinRouteMetaAndGuardTypes(): void {
  const validRoutes: RouteRecordRaw[] = [
    { path: '/public', component: StubView },
    { path: '/login', component: StubView },
    { path: '/forbidden', component: StubView },
    { path: '/orders', component: StubView, meta: { auth: true } },
    { path: '/admin', component: StubView, meta: { auth: { groups: ['admin', 'legacy'] } } },
    { path: '/staff', component: StubView, meta: { auth: { pool: 'staff' } } },
    {
      path: '/support',
      component: StubView,
      meta: { auth: { pool: 'staff', groups: ['support'] } },
    },
  ];

  // Invalid meta.auth rules refused via vue-router's augmented RouteMeta
  const badDefaultGroup: RouteRecordRaw = {
    path: '/bad-default-group',
    component: StubView,
    // @ts-expect-error — 'support' belongs to staff, not the default pool
    meta: { auth: { groups: ['support'] } },
  };

  const badStaffGroup: RouteRecordRaw = {
    path: '/bad-staff-group',
    component: StubView,
    // @ts-expect-error — 'admin' belongs to users, not staff
    meta: { auth: { pool: 'staff', groups: ['admin'] } },
  };

  const emptyDefaultGroups: RouteRecordRaw = {
    path: '/empty-default-groups',
    component: StubView,
    // @ts-expect-error — empty groups array is refused
    meta: { auth: { groups: [] } },
  };

  const emptyStaffGroups: RouteRecordRaw = {
    path: '/empty-staff-groups',
    component: StubView,
    // @ts-expect-error — empty groups array on a named pool is refused
    meta: { auth: { pool: 'staff', groups: [] } },
  };

  const unknownPoolRoute: RouteRecordRaw = {
    path: '/unknown-pool',
    component: StubView,
    // @ts-expect-error — undeclared pool name is refused
    meta: { auth: { pool: 'nope' } },
  };

  const falseRule: RouteRecordRaw = {
    path: '/false-auth',
    component: StubView,
    // @ts-expect-error — false is not part of WaldeRouteAuth
    meta: { auth: false },
  };

  const emptyObjectRule: RouteRecordRaw = {
    path: '/empty-object',
    component: StubView,
    // @ts-expect-error — empty object is not part of WaldeRouteAuth
    meta: { auth: {} },
  };

  const validRule: WaldeRouteAuth = { pool: 'staff', groups: ['support'] };
  const validOptions: AuthGuardOptions = { signIn: '/login', forbidden: '/forbidden' };

  const router = createRouter({
    history: createMemoryHistory(),
    routes: validRoutes,
  });

  router.beforeEach(authGuard(validOptions));

  // @ts-expect-error — forbidden is required
  authGuard({ signIn: '/login' });
  // @ts-expect-error — signIn is required
  authGuard({ forbidden: '/forbidden' });

  void badDefaultGroup;
  void badStaffGroup;
  void emptyDefaultGroups;
  void emptyStaffGroups;
  void unknownPoolRoute;
  void falseRule;
  void emptyObjectRule;
  void validRule;
}

void pinUseAuthTypes;
void pinRouteMetaAndGuardTypes;

function pinUseAuthPresetTypes(): void {
  const defaultPreset: UseAuthPresetReturn<'users'> = useAuthPreset();
  const staffPreset: UseAuthPresetReturn<'staff'> = useAuthPreset('staff');

  // @ts-expect-error — undeclared pool name is refused
  useAuthPreset('nope');

  const staffUser: WaldeUser<'staff'> | null = staffPreset.user.value;
  const hasGoogle: boolean = defaultPreset.hasGoogle.value;
  const signedIn = defaultPreset.signInWithPassword('ada@example.com', 'secret');
  const signedUp: Promise<boolean> = defaultPreset.signUp('ada@example.com', 'secret', { name: 'Ada' });
  const google: Promise<void> = defaultPreset.signInWithGoogle('/account');
  const completed: Promise<boolean> = defaultPreset.completeGoogleSignIn();
  // @ts-expect-error — the profile carries a name
  defaultPreset.signUp('ada@example.com', 'secret', {});

  void signedIn.then((outcome) => {
    if (outcome !== null && outcome.status === 'signed-in') {
      const user: WaldeUser<'users'> = outcome.user;
      void user;
    }
  });
  void staffUser;
  void hasGoogle;
  void signedUp;
  void google;
  void completed;
}

void pinUseAuthPresetTypes;
