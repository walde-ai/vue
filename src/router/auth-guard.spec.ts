import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h } from 'vue';
import { RouterView, createMemoryHistory, createRouter, type Router } from 'vue-router';

import { WaldeAuthFlowError, WaldeConfigurationError, WaldeNetworkError } from '@walde.ai/sdk/browser';

import { useAuth, type UseAuthReturn } from '../composables/use-auth';
import { createWalde } from '../plugin';
import { authGuard } from './auth-guard';

/**
 * Issue #1962. The specs run the SDK's own client over a faked `fetch` and
 * `localStorage`, so every error is the one the SDK really answers.
 */

const SITE = 'https://site.example';
const MANIFEST_URL = `${SITE}/_walde/manifests/user-pools.json`;
const COGNITO_URL = 'https://cognito-idp.eu-central-1.amazonaws.com/';
const SESSION_KEY = 'walde.auth.members';

const MANIFEST = {
  apiVersion: '2026-12-12',
  pools: [
    {
      name: 'members',
      default: true,
      region: 'eu-central-1',
      userPoolId: 'eu-central-1_members',
      clientId: 'members-client',
      endpoint: COGNITO_URL,
      selfSignUp: false,
      mfa: 'off',
      attributes: [],
    },
  ],
  apis: {},
};

type Answer = () => Promise<Response>;

const json = (body: unknown, status = 200): Answer => async () =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const page = (status: number): Answer => async () =>
  new Response('<!DOCTYPE html>', { status, headers: { 'Content-Type': 'text/html' } });
const offline: Answer = async () => {
  throw new TypeError('Failed to fetch');
};

/** What the site and the identity provider answer; a test replaces it as the connection comes and goes. */
let network: { manifest: Answer; identityProvider: Answer };
const ONLINE = { manifest: json(MANIFEST), identityProvider: json({}) };
const OFFLINE = { manifest: offline, identityProvider: offline };

let storage: Map<string, string>;

function idToken(groups: readonly string[]): string {
  const claims = {
    sub: 'user-1',
    email: 'ada@example.com',
    email_verified: true,
    'cognito:username': 'ada@example.com',
    'cognito:groups': groups,
  };
  return `header.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature`;
}

/** Stores a session as a sign-in of an earlier page load left it. */
function storeSession(options: { readonly groups?: readonly string[]; readonly expiresInMs?: number } = {}): void {
  storage.set(
    SESSION_KEY,
    JSON.stringify({
      apiVersion: '2026-12-12',
      userPoolId: 'eu-central-1_members',
      clientId: 'members-client',
      idToken: idToken(options.groups ?? []),
      accessToken: 'access',
      refreshToken: 'refresh',
      expiresAt: Date.now() + (options.expiresInMs ?? 3_600_000),
    }),
  );
  storage.set('walde.default-user-pool', JSON.stringify({ apiVersion: '2026-12-22', pool: 'members' }));
}

/** Makes the stored access due for a refresh, which needs the identity provider. */
function expireSession(): void {
  const stored = JSON.parse(storage.get(SESSION_KEY) ?? '{}') as Record<string, unknown>;
  storage.set(SESSION_KEY, JSON.stringify({ ...stored, expiresAt: Date.now() }));
}

interface Page {
  readonly auth: UseAuthReturn;
  readonly router: Router;
  /** Navigates and answers where the guard let the visitor arrive. */
  readonly visit: (path: string) => Promise<string>;
}

/** Loads the page: a new SDK client, the guard, and a component that reads the session. */
async function loadPage(): Promise<Page> {
  const view = (): ReturnType<typeof defineComponent> => defineComponent({ render: () => h('div') });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: view() },
      { path: '/login', component: view() },
      { path: '/forbidden', component: view() },
      { path: '/orders', component: view(), meta: { auth: true } },
      { path: '/account', component: view(), meta: { auth: true } },
      { path: '/admin', component: view(), meta: { auth: { groups: ['admin'] } as never } },
    ],
  });
  router.beforeEach(authGuard({ signIn: '/login', forbidden: '/forbidden' }));

  let auth: UseAuthReturn | null = null;
  const app = createApp(
    defineComponent({
      setup() {
        auth = useAuth();
        return () => h(RouterView);
      },
    }),
  );
  app.use(createWalde({ url: SITE, serviceWorker: false }));
  app.use(router);
  app.runWithContext(() => {
    auth = useAuth();
  });
  const state = auth as unknown as UseAuthReturn;
  await vi.waitFor(() => expect(state.isLoading.value).toBe(false));
  return {
    auth: state,
    router,
    visit: async (path) => {
      await router.push(path);
      return router.currentRoute.value.fullPath;
    },
  };
}

beforeEach(() => {
  network = ONLINE;
  storage = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  });
  vi.stubGlobal('fetch', async (input: RequestInfo | URL): Promise<Response> =>
    String(input) === MANIFEST_URL ? await network.manifest() : await network.identityProvider(),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const refreshed = (): Answer =>
  json({ AuthenticationResult: { IdToken: idToken([]), AccessToken: 'access-2', ExpiresIn: 3600 } });

describe('authGuard and useAuth without a connection (#1962)', () => {
  it('keeps the known user and sets the error when the session cannot be checked', async () => {
    storeSession();
    const { auth, visit } = await loadPage();
    expect(auth.user.value?.email).toBe('ada@example.com');
    expireSession();
    network = OFFLINE;

    expect(await visit('/orders')).toBe('/orders');

    expect(auth.user.value?.email).toBe('ada@example.com');
    expect(auth.isAuthenticated.value).toBe(true);
    expect(auth.error.value).toBeInstanceOf(WaldeNetworkError);
  });

  it.each([
    [['admin'], '/admin'],
    [['editor'], '/forbidden'],
  ])('judges a known user in the groups %j as it does online', async (groups, arrival) => {
    storeSession({ groups });
    const { auth, visit } = await loadPage();
    expireSession();
    network = OFFLINE;

    expect(await visit('/admin')).toBe(arrival);

    expect(auth.error.value).toBeInstanceOf(WaldeNetworkError);
  });

  it.each(['/orders', '/admin'])('lets a first page load through to %s, with the error for the page to show', async (path) => {
    storeSession();
    network = OFFLINE;
    const { auth, visit } = await loadPage();

    expect(await visit(path)).toBe(path);

    expect(auth.user.value).toBeNull();
    expect(auth.isAuthenticated.value).toBe(false);
    expect(auth.error.value).toBeInstanceOf(WaldeNetworkError);
    expect(storage.has(SESSION_KEY)).toBe(true);
  });

  describe('once the connection is back', () => {
    it('clears the error and shows the user at the next navigation', async () => {
      storeSession();
      network = OFFLINE;
      const { auth, visit } = await loadPage();
      await visit('/orders');
      network = ONLINE;

      expect(await visit('/account')).toBe('/account');

      expect(auth.user.value?.email).toBe('ada@example.com');
      expect(auth.error.value).toBeNull();
    });

    it('checks the session again on a forced navigation to the same page', async () => {
      storeSession();
      network = OFFLINE;
      const { auth, router, visit } = await loadPage();
      await visit('/orders?tab=open');
      network = ONLINE;

      const { path, query } = router.currentRoute.value;
      await router.replace({ path, query, force: true });

      expect(router.currentRoute.value.fullPath).toBe('/orders?tab=open');
      expect(auth.user.value?.email).toBe('ada@example.com');
      expect(auth.error.value).toBeNull();
    });

    it('renews an expired session of a page that started offline', async () => {
      storeSession({ expiresInMs: 0 });
      network = OFFLINE;
      const { auth, visit } = await loadPage();
      await visit('/orders');
      network = { ...ONLINE, identityProvider: refreshed() };

      expect(await visit('/account')).toBe('/account');

      expect(auth.user.value?.email).toBe('ada@example.com');
      expect(auth.error.value).toBeNull();
      expect(JSON.parse(storage.get(SESSION_KEY) ?? '{}')).toMatchObject({ accessToken: 'access-2' });
    });

    it('sends a visitor without a session to the sign-in page', async () => {
      network = OFFLINE;
      const { auth, visit } = await loadPage();
      expect(await visit('/orders')).toBe('/orders');
      network = ONLINE;

      expect(await visit('/account')).toBe('/login?redirect=/account');

      expect(auth.error.value).toBeNull();
    });

    it('applies the groups to a visitor it had let through', async () => {
      storeSession({ groups: ['editor'] });
      network = OFFLINE;
      const { visit } = await loadPage();
      expect(await visit('/admin')).toBe('/admin');
      await visit('/');
      network = ONLINE;

      expect(await visit('/admin')).toBe('/forbidden');
    });
  });

  describe('after a sign-out', () => {
    it.each([
      ['knew the user', ONLINE],
      ['started offline', OFFLINE],
    ])('has no user, and sends the visitor to the sign-in page, on a page that %s', async (_, before) => {
      storeSession();
      network = before;
      const { auth, visit } = await loadPage();
      network = OFFLINE;

      const result = await auth.auth.session().signOut().resolve();

      expect(result.isErr() && result.error).toBeInstanceOf(WaldeNetworkError);
      expect(auth.user.value).toBeNull();
      expect(auth.isAuthenticated.value).toBe(false);
      expect(await visit('/orders')).toBe('/login?redirect=/orders');
      expect(auth.user.value).toBeNull();
    });

    it('decides with the sign-out when a check that started before it fails after it', async () => {
      storeSession();
      const { auth, visit } = await loadPage();
      expireSession();
      let drop: () => void = () => {};
      const dropped = new Promise<void>((resolve) => {
        drop = resolve;
      });
      const asked = vi.fn();
      network = {
        manifest: offline,
        identityProvider: async () => {
          asked();
          await dropped;
          return await offline();
        },
      };

      const arrival = visit('/orders');
      await vi.waitFor(() => expect(asked).toHaveBeenCalled());
      const signedOut = auth.auth.session().signOut().resolve();
      drop();
      await signedOut;

      expect(await arrival).toBe('/login?redirect=/orders');
      expect(auth.user.value).toBeNull();
    });
  });
});

describe('authGuard and useAuth with a session error that is an answer', () => {
  it.each([
    ['the manifest answers a 503', page(503), WaldeNetworkError],
    ['the site answers a page in place of the manifest', page(200), WaldeNetworkError],
    ['the site publishes no user pools', page(404), WaldeConfigurationError],
  ])('sends the visitor to the sign-in page when %s', async (_, manifest, errorClass) => {
    storeSession();
    network = { ...ONLINE, manifest };
    const { auth, visit } = await loadPage();

    expect(await visit('/orders')).toBe('/login?redirect=/orders');

    expect(auth.user.value).toBeNull();
    expect(auth.error.value).toBeInstanceOf(errorClass);
  });

  it.each([
    ['answers a 503', page(503), WaldeNetworkError],
    ['refuses with too many requests', json({ __type: 'TooManyRequestsException', message: 'Rate exceeded' }, 400), WaldeAuthFlowError],
  ])('forgets the known user when the identity provider %s', async (_, identityProvider, errorClass) => {
    storeSession();
    const { auth, visit } = await loadPage();
    expireSession();
    network = { ...ONLINE, identityProvider };

    expect(await visit('/orders')).toBe('/login?redirect=/orders');

    expect(auth.user.value).toBeNull();
    expect(auth.error.value).toBeInstanceOf(errorClass);
  });

  it('signs the user out when the identity provider refuses the refresh token', async () => {
    storeSession();
    const { auth, visit } = await loadPage();
    expireSession();
    network = { ...ONLINE, identityProvider: json({ __type: 'NotAuthorizedException', message: 'Refresh Token has expired' }, 400) };

    expect(await visit('/orders')).toBe('/login?redirect=/orders');

    expect(auth.user.value).toBeNull();
    expect(storage.has(SESSION_KEY)).toBe(false);
  });
});
