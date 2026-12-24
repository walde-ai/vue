import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, createSSRApp, defineComponent, effectScope, h, nextTick, ref, type EffectScope } from 'vue';
import { renderToString } from 'vue/server-renderer';

import { WaldeFeedError, type WaldeFeedMessageInfo, type WaldeFeedState, type WaldeFeedSync } from '@walde.ai/sdk/browser';

import { waldeKey, type Walde } from '../internal/context';
import type { ManifestCache } from '../internal/manifest-cache';
import { useFeed, type UseFeedReturn } from './use-feed';

type Params = Readonly<Record<string, string>>;

/** One subscription, with the listeners the composable attached. */
interface FakeSubscription {
  readonly feed: string;
  readonly params: Params;
  active: boolean;
  onSync: (sync: WaldeFeedSync) => void;
  onState: (state: WaldeFeedState) => void;
  onError: (error: WaldeFeedError) => void;
  onMessage: (message: unknown, info: WaldeFeedMessageInfo) => void;
}

/** A client that records what a page subscribes to. */
class FakeWalde {
  readonly subscriptions: FakeSubscription[] = [];

  feed(feed: string, params: Params): unknown {
    const listeners: Partial<FakeSubscription> = {};
    const chain = {
      onSync: (listener: FakeSubscription['onSync']) => { listeners.onSync = listener; return chain; },
      onState: (listener: FakeSubscription['onState']) => { listeners.onState = listener; return chain; },
      onError: (listener: FakeSubscription['onError']) => { listeners.onError = listener; return chain; },
      subscribe: (onMessage: FakeSubscription['onMessage']) => {
        const subscription = { feed, params, active: true, onMessage, ...listeners } as FakeSubscription;
        this.subscriptions.push(subscription);
        return { unsubscribe: () => { subscription.active = false; } };
      },
    };
    return chain;
  }

  get active(): FakeSubscription[] {
    return this.subscriptions.filter((subscription) => subscription.active);
  }
}

/** The composable without the types of a project's registry, which this package has none of. */
const useAnyFeed = useFeed as unknown as (name: string, options?: Record<string, unknown>) => UseFeedReturn<never>;

const INFO: WaldeFeedMessageInfo = { id: 'm-1', publishedAt: '2026-12-22T10:15:30.123Z' };

describe('useFeed', () => {
  let walde: FakeWalde;
  let scope: EffectScope;

  beforeEach(() => {
    vi.stubGlobal('window', {});
    walde = new FakeWalde();
    scope = effectScope();
  });

  afterEach(() => {
    scope.stop();
    vi.unstubAllGlobals();
  });

  function use(name: string, options?: Record<string, unknown>): UseFeedReturn<never> {
    const app = createApp(defineComponent({ render: () => null }));
    app.provide(waldeKey, { walde: walde as unknown as Walde, manifestCache: {} as ManifestCache });
    return app.runWithContext(() => scope.run(() => useAnyFeed(name, options))) as UseFeedReturn<never>;
  }

  it('listens to a feed without parameters', () => {
    const { latest, state, error } = use('announcements');

    expect(walde.active).toMatchObject([{ feed: 'announcements', params: {} }]);
    expect([latest.value, state.value, error.value]).toEqual([null, 'disconnected', null]);
  });

  it('keeps the last message, the state and the error, and calls the listeners', () => {
    const onSync = vi.fn();
    const onMessage = vi.fn();
    const { latest, state, error } = use('order-status', { params: { orderId: 'o-1' }, onSync, onMessage });
    const [subscription] = walde.subscriptions;

    subscription.onState('connected');
    subscription.onSync({ reason: 'first' });
    const message = { status: 'shipped' };
    subscription.onMessage(message, INFO);
    expect(state.value).toBe('connected');
    expect(latest.value).toBe(message);
    expect(onSync).toHaveBeenCalledWith({ reason: 'first' });
    expect(onMessage).toHaveBeenCalledWith(message, INFO);

    const refused = new WaldeFeedError('refused', 'The feed "order-status" refused this user or these parameters.', { feed: 'order-status' });
    subscription.onState('disconnected');
    subscription.onError(refused);
    expect(state.value).toBe('disconnected');
    expect(error.value).toBe(refused);
    expect(latest.value).toBe(message);
  });

  it('works without listeners', () => {
    const { latest } = use('announcements');
    walde.subscriptions[0].onSync({ reason: 'first' });
    walde.subscriptions[0].onMessage({ text: 'Hello' }, INFO);

    expect(latest.value).toEqual({ text: 'Hello' });
  });

  it('moves to the new stream when the parameters change, and forgets the old one', async () => {
    const orderId = ref('o-1');
    const { latest, error } = use('order-status', { params: () => ({ orderId: orderId.value }) });
    const [first] = walde.subscriptions;
    first.onMessage({ status: 'paid' }, INFO);
    first.onError(new WaldeFeedError('refused', 'refused', { feed: 'order-status' }));

    orderId.value = 'o-2';
    await nextTick();

    expect(first.active).toBe(false);
    expect(walde.active).toMatchObject([{ params: { orderId: 'o-2' } }]);
    expect(latest.value).toBeNull();
    expect(error.value).toBeNull();
  });

  it('keeps the subscription when the getter answers an equal object, in any order', async () => {
    const version = ref(0);
    use('order-status', {
      params: () => (version.value % 2 === 0 ? { orderId: 'o-1', region: 'eu' } : { region: 'eu', orderId: 'o-1' }),
    });

    version.value = 1;
    await nextTick();
    version.value = 2;
    await nextTick();

    expect(walde.subscriptions).toHaveLength(1);
    expect(walde.active).toHaveLength(1);
  });

  it('waits while the parameters are null, and leaves when they become null', async () => {
    const params = ref<Params | null>(null);
    const { state } = use('order-status', { params });
    expect(walde.subscriptions).toHaveLength(0);
    expect(state.value).toBe('disconnected');

    params.value = { orderId: 'o-1' };
    await nextTick();
    expect(walde.active).toHaveLength(1);
    walde.subscriptions[0].onState('connected');

    params.value = null;
    await nextTick();
    expect(walde.active).toHaveLength(0);
    expect(state.value).toBe('disconnected');
  });

  it('unsubscribes when its scope ends, and does not come back', async () => {
    const params = ref<Params>({ orderId: 'o-1' });
    use('order-status', { params });
    scope.stop();
    expect(walde.active).toHaveLength(0);

    params.value = { orderId: 'o-2' };
    await nextTick();
    expect(walde.subscriptions).toHaveLength(1);
  });

  it('subscribes to nothing while a server renders the page', async () => {
    vi.unstubAllGlobals();
    let answered: UseFeedReturn<never> | undefined;
    const Child = defineComponent({
      setup() {
        answered = useAnyFeed('announcements');
        return () => h('p', answered?.state.value);
      },
    });
    const app = createSSRApp(defineComponent({ render: () => h(Child) }));
    app.provide(waldeKey, { walde: walde as unknown as Walde, manifestCache: {} as ManifestCache });

    expect(await renderToString(app)).toBe('<p>disconnected</p>');
    expect(walde.subscriptions).toHaveLength(0);
    expect(answered?.latest.value).toBeNull();
  });
});
