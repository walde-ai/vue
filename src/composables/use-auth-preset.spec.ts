import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, nextTick } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

import {
  WaldeAuthFlowError,
  WaldeConfigurationError,
  err,
  none,
  ok,
  some,
  type Option,
  type Result,
  type WaldeError,
} from '@walde.ai/sdk/browser';

import { waldeKey, type Walde } from '../internal/context';
import type { ManifestCache } from '../internal/manifest-cache';
import { useAuthPreset, type UseAuthPresetReturn } from './use-auth-preset';

type Call = readonly [string, ...unknown[]];

interface FakeAnswers {
  readonly session?: Result<Option<unknown>, WaldeError>;
  readonly hasGoogle?: Result<boolean, WaldeError>;
  readonly signIn?: Result<unknown, WaldeError>;
  readonly signUp?: Result<unknown, WaldeError>;
  readonly confirm?: Result<undefined, WaldeError>;
  readonly forgotPassword?: Result<undefined, WaldeError>;
  readonly resetPassword?: Result<undefined, WaldeError>;
  readonly signOut?: Result<undefined, WaldeError>;
  readonly googleSignIn?: Result<undefined, WaldeError>;
  readonly completeSignIn?: Result<{ readonly user: unknown; readonly redirect: string }, WaldeError>;
}

/**
 * A fake of the SDK's `walde.auth(pool)` chains: each terminal future records
 * its call with the carriers it was built from and resolves to the answer the
 * test set. `gate`, when set, holds `forgotPassword` until released.
 */
function fakeWalde(answers: FakeAnswers, calls: Call[], gate?: { promise: Promise<void> }): Walde {
  const resolvable = <T>(name: string, args: unknown[], answer: Result<T, WaldeError> | undefined) => ({
    async resolve(): Promise<Result<T, WaldeError>> {
      calls.push([name, ...args]);
      if (gate !== undefined && name === 'forgotPassword') {
        await gate.promise;
      }
      return answer ?? (ok(undefined) as unknown as Result<T, WaldeError>);
    },
  });

  const userFuture = (pool: string | undefined, email: string, carriers: Record<string, unknown>): unknown => ({
    password: (value: string) => userFuture(pool, email, { ...carriers, password: value }),
    code: (value: string) => userFuture(pool, email, { ...carriers, code: value }),
    profile: (value: unknown) => userFuture(pool, email, { ...carriers, profile: value }),
    signIn: () => resolvable('signIn', [pool, email, carriers], answers.signIn),
    signUp: () => resolvable('signUp', [pool, email, carriers], answers.signUp),
    confirm: () => resolvable('confirm', [pool, email, carriers], answers.confirm),
    forgotPassword: () => resolvable('forgotPassword', [pool, email, carriers], answers.forgotPassword),
    resetPassword: () => resolvable('resetPassword', [pool, email, carriers], answers.resetPassword),
  });

  const authFor = (pool: string | undefined) => ({
    user: ({ email }: { email: string }) => userFuture(pool, email, {}),
    session: () => ({
      resolve: async () => answers.session ?? ok(none()),
      onChange: () => () => undefined,
      signOut: () => resolvable('signOut', [pool], answers.signOut),
    }),
    google: () => ({
      signIn: (options?: { redirect?: string }) => resolvable('googleSignIn', [pool, options], answers.googleSignIn),
      completeSignIn: () => resolvable('completeSignIn', [pool], answers.completeSignIn),
      available: () => ({
        resolve: async () => {
          calls.push(['available', pool]);
          return answers.hasGoogle ?? ok(false);
        },
      }),
    }),
  });

  return { auth: (pool?: string) => authFor(pool) } as unknown as Walde;
}

async function mountPreset(
  walde: Walde,
  options: { readonly pool?: string; readonly route?: string } = {},
): Promise<{ readonly preset: UseAuthPresetReturn<any>; readonly router: Router }> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: defineComponent({ render: () => null }) },
      { path: '/:rest(.*)*', component: defineComponent({ render: () => null }) },
    ],
  });
  await router.push(options.route ?? '/');
  await router.isReady();

  const app = createApp(defineComponent({ render: () => null }));
  app.use(router);
  app.provide(waldeKey, { walde, manifestCache: {} as ManifestCache });
  const preset = app.runWithContext(() =>
    options.pool === undefined ? useAuthPreset() : useAuthPreset(options.pool as never),
  ) as UseAuthPresetReturn<any>;
  await flush();
  return { preset, router };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 5; i += 1) {
    await Promise.resolve();
    await nextTick();
  }
}

const ADA = { id: 'u-ada', email: 'ada@gmail.com', groups: [] };

describe('useAuthPreset', () => {
  beforeEach(() => {
    // The page the composable runs on; the router reads its own memory history.
    vi.stubGlobal('window', { location: { origin: 'http://app.test', search: '', replace: () => undefined } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the useAuth state of the pool and reads hasGoogle once from the manifest', async () => {
    const calls: Call[] = [];
    const walde = fakeWalde({ session: ok(some(ADA)), hasGoogle: ok(true) }, calls);

    const { preset } = await mountPreset(walde, { pool: 'members' });
    const again = await mountPreset(walde, { pool: 'members' });

    expect(preset.user.value).toEqual(ADA);
    expect(preset.isAuthenticated.value).toBe(true);
    expect(preset.isLoading.value).toBe(false);
    expect(preset.error.value).toBeNull();
    expect(preset.hasGoogle.value).toBe(true);
    expect(again.preset.hasGoogle.value).toBe(true);
    expect(calls.filter(([name]) => name === 'available')).toEqual([['available', 'members']]);
  });

  it('answers hasGoogle false when the manifest has no Google entry or cannot be read', async () => {
    const without = await mountPreset(fakeWalde({ hasGoogle: ok(false) }, []), { pool: 'staff' });
    expect(without.preset.hasGoogle.value).toBe(false);
    const failing = await mountPreset(
      fakeWalde({ hasGoogle: err(new WaldeConfigurationError('no manifest')) }, []),
      { pool: 'staff' },
    );
    expect(failing.preset.hasGoogle.value).toBe(false);
  });

  it('targets the default pool with no argument', async () => {
    const calls: Call[] = [];
    const { preset } = await mountPreset(fakeWalde({}, calls));
    await preset.requestPasswordReset('ada@gmail.com');
    expect(calls).toContainEqual(['forgotPassword', undefined, 'ada@gmail.com', {}]);
  });

  it('calls the matching SDK future for each password action', async () => {
    const calls: Call[] = [];
    const outcome = { status: 'signed-in', user: ADA };
    const { preset } = await mountPreset(fakeWalde({ signIn: ok(outcome) }, calls), { pool: 'members' });

    expect(await preset.signInWithPassword('ada@gmail.com', 'Secret1!')).toBe(outcome);
    expect(await preset.signUp('ada@gmail.com', 'Secret1!', { name: 'Ada' })).toBe(true);
    expect(await preset.confirmSignUp('ada@gmail.com', '123456')).toBe(true);
    expect(await preset.requestPasswordReset('ada@gmail.com')).toBe(true);
    expect(await preset.resetPassword('ada@gmail.com', '654321', 'Next1!')).toBe(true);
    await preset.signOut();

    expect(calls.filter(([name]) => name !== 'available')).toEqual([
      ['signIn', 'members', 'ada@gmail.com', { password: 'Secret1!' }],
      ['signUp', 'members', 'ada@gmail.com', { password: 'Secret1!', profile: { name: 'Ada' } }],
      ['confirm', 'members', 'ada@gmail.com', { code: '123456' }],
      ['forgotPassword', 'members', 'ada@gmail.com', {}],
      ['resetPassword', 'members', 'ada@gmail.com', { code: '654321', password: 'Next1!' }],
      ['signOut', 'members'],
    ]);
    expect(preset.error.value).toBeNull();
  });

  it('sets the SDK error and resolves false or null on failure, and clears it when the next action starts', async () => {
    const refused = new WaldeAuthFlowError('invalid-credentials', 'Incorrect username or password.');
    const exists = new WaldeAuthFlowError('user-exists', 'An account with the given email already exists.');
    const { preset } = await mountPreset(
      fakeWalde({ signIn: err(refused), signUp: err(exists) }, []),
      { pool: 'members' },
    );

    expect(await preset.signInWithPassword('ada@gmail.com', 'wrong')).toBeNull();
    expect(preset.error.value).toBe(refused);

    expect(await preset.signUp('ada@gmail.com', 'Secret1!', { name: 'Ada' })).toBe(false);
    expect(preset.error.value).toBe(exists);

    expect(await preset.confirmSignUp('ada@gmail.com', '123456')).toBe(true);
    expect(preset.error.value).toBeNull();
  });

  it('sets isLoading while an action runs and clears error at its start', async () => {
    let release: () => void = () => undefined;
    const gate = { promise: new Promise<void>((resolve) => (release = resolve)) };
    const refused = new WaldeAuthFlowError('code-mismatch', 'Invalid verification code provided.');
    const gated = fakeWalde({ confirm: err(refused) }, [], gate);
    const second = await mountPreset(gated, { pool: 'members' });
    await second.preset.confirmSignUp('ada@gmail.com', '000000');
    expect(second.preset.error.value).toBe(refused);
    const pending = second.preset.requestPasswordReset('ada@gmail.com');
    await flush();
    expect(second.preset.isLoading.value).toBe(true);
    expect(second.preset.error.value).toBeNull();
    release();
    await pending;
    expect(second.preset.isLoading.value).toBe(false);
  });

  it('signInWithGoogle takes the redirect from its argument, else from the route redirect query', async () => {
    const calls: Call[] = [];
    const { preset } = await mountPreset(fakeWalde({}, calls), {
      pool: 'members',
      route: '/sign-in?redirect=%2Faccount%3Ftab%3D1',
    });

    await preset.signInWithGoogle('/billing');
    await preset.signInWithGoogle();

    expect(calls.filter(([name]) => name === 'googleSignIn')).toEqual([
      ['googleSignIn', 'members', { redirect: '/billing' }],
      ['googleSignIn', 'members', { redirect: '/account?tab=1' }],
    ]);
  });

  it('signInWithGoogle passes no redirect without one, and sets the error when the SDK refuses', async () => {
    const calls: Call[] = [];
    const noGoogle = new WaldeConfigurationError('User pool "staff" has no Google identity provider.');
    const { preset } = await mountPreset(fakeWalde({ googleSignIn: err(noGoogle) }, calls), {
      pool: 'staff',
      route: '/sign-in',
    });
    await preset.signInWithGoogle();
    expect(calls.filter(([name]) => name === 'googleSignIn')).toEqual([['googleSignIn', 'staff', undefined]]);
    expect(preset.error.value).toBe(noGoogle);
  });

  it('completeGoogleSignIn completes the sign-in and navigates to the returned redirect with the router', async () => {
    const calls: Call[] = [];
    const { preset, router } = await mountPreset(
      fakeWalde({ completeSignIn: ok({ user: ADA, redirect: '/account' }) }, calls),
      { pool: 'members', route: '/auth/callback?code=c&state=s' },
    );

    expect(await preset.completeGoogleSignIn()).toBe(true);
    expect(router.currentRoute.value.fullPath).toBe('/account');
    expect(calls).toContainEqual(['completeSignIn', 'members']);
  });

  it('completeGoogleSignIn sets the error, stays on the route, and resolves false on failure', async () => {
    const denied = new WaldeAuthFlowError('oauth-denied', 'The user cancelled the Google sign-in.');
    const { preset, router } = await mountPreset(fakeWalde({ completeSignIn: err(denied) }, []), {
      pool: 'members',
      route: '/auth/callback?error=access_denied',
    });

    expect(await preset.completeGoogleSignIn()).toBe(false);
    expect(preset.error.value).toBe(denied);
    expect(router.currentRoute.value.path).toBe('/auth/callback');
  });
});
