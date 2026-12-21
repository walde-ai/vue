import { describe, expect, it } from 'vitest';
import { createApp, createSSRApp, defineComponent, h } from 'vue';
import { renderToString } from 'vue/server-renderer';

import { none, ok } from '@walde.ai/sdk/browser';

import { waldeKey, type Walde } from '../internal/context';
import type { ManifestCache } from '../internal/manifest-cache';

import { WaldeUsageError } from '../internal/errors';
import { createWalde } from '../plugin';
import { useAuth } from './use-auth';
import { useWalde } from './use-walde';

const ORIGIN = 'https://site.example.com';

function appWithPlugin() {
  const app = createApp(defineComponent({ render: () => null }));
  app.use(createWalde({ url: ORIGIN, serviceWorker: false }));
  return app;
}

describe('useWalde', () => {
  it('returns the client the plugin created, the same one on every call', () => {
    const app = appWithPlugin();

    const first = app.runWithContext(() => useWalde());
    const second = app.runWithContext(() => useWalde());

    expect(first).toBe(second);
    expect(typeof first.cloud).toBe('function');
  });

  it('gives each app its own plugin client', () => {
    const one = appWithPlugin().runWithContext(() => useWalde());
    const other = appWithPlugin().runWithContext(() => useWalde());

    expect(one).not.toBe(other);
  });

  it('returns the plugin client to components in setup()', async () => {
    let seen: unknown;
    const Child = defineComponent({
      setup() {
        seen = useWalde();
        return () => null;
      },
    });
    const app = createSSRApp(defineComponent({ render: () => h(Child) }));
    app.use(createWalde({ url: ORIGIN, serviceWorker: false }));
    const expected = app.runWithContext(() => useWalde());

    await renderToString(app);

    expect(seen).toBe(expected);
  });

  it('returns the instance useAuth() reads, so both share one session', () => {
    const app = createApp(defineComponent({ render: () => null }));
    const fakeAuth = {
      session: () => ({ resolve: async () => ok(none()), onChange: () => () => undefined }),
    };
    const walde = { auth: () => fakeAuth } as unknown as Walde;
    app.provide(waldeKey, { walde, manifestCache: {} as ManifestCache });

    expect(app.runWithContext(() => useWalde())).toBe(walde);
    expect(app.runWithContext(() => useAuth()).auth).toBe(fakeAuth);
  });

  it('throws WaldeUsageError naming the plugin when the app did not install it', () => {
    const app = createApp(defineComponent({ render: () => null }));

    expect(() => app.runWithContext(() => useWalde())).toThrow(WaldeUsageError);
    expect(() => app.runWithContext(() => useWalde())).toThrow(/app\.use\(createWalde/);
  });

  it('throws WaldeUsageError outside an injection context', () => {
    expect(() => useWalde()).toThrow(WaldeUsageError);
    expect(() => useWalde()).toThrow(/runWithContext/);
  });
});
