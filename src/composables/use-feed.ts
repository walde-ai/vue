import { onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue';

import {
  canonicalFeedParams,
  type FrontendFeed,
  type WaldeFeedError,
  type WaldeFeedMessage,
  type WaldeFeedMessageInfo,
  type WaldeFeedName,
  type WaldeFeedParams,
  type WaldeFeedState,
  type WaldeFeedSubscription,
  type WaldeFeedSync,
} from '@walde.ai/sdk/browser';

import { resolveWalde } from '../internal/resolve-walde';

/** What a page does with a feed. Both listeners may be left out. */
export interface UseFeedListeners<TName extends WaldeFeedName> {
  /** Load the page's data here: it is called when messages start to arrive, and again after any may have been missed. */
  readonly onSync?: (sync: WaldeFeedSync) => void;
  /** Called for each message, once per id, possibly out of order. */
  readonly onMessage?: (message: WaldeFeedMessage<TName>, info: WaldeFeedMessageInfo) => void;
}

/**
 * The options of `useFeed`. `params` is required for a feed that declares
 * parameters, and takes a value, a ref or a getter. While it is `null`
 * nothing is subscribed.
 */
export type UseFeedOptions<TName extends WaldeFeedName> = UseFeedListeners<TName> &
  ([WaldeFeedParams<TName>] extends [undefined]
    ? { readonly params?: MaybeRefOrGetter<undefined | null> }
    : { readonly params: MaybeRefOrGetter<WaldeFeedParams<TName> | null> });

/** The options argument: it can be left out for a feed without parameters. */
export type UseFeedArguments<TName extends WaldeFeedName> =
  [WaldeFeedParams<TName>] extends [undefined] ? [options?: UseFeedOptions<TName>] : [options: UseFeedOptions<TName>];

export interface UseFeedReturn<TName extends WaldeFeedName> {
  /** The last message of the stream, or `null` before the first. */
  readonly latest: Readonly<Ref<WaldeFeedMessage<TName> | null>>;
  readonly state: Readonly<Ref<WaldeFeedState>>;
  /** Why the subscription ended by itself, or `null`. */
  readonly error: Readonly<Ref<WaldeFeedError | null>>;
}

/** The options without the types of one feed, which the signature of `useFeed` checked. */
interface AnyFeedOptions {
  readonly params?: MaybeRefOrGetter<Readonly<Record<string, string | number | boolean>> | undefined | null>;
  readonly onSync?: (sync: WaldeFeedSync) => void;
  readonly onMessage?: (message: unknown, info: WaldeFeedMessageInfo) => void;
}

/** What `useFeed` answers, without the type of the feed's message. */
interface AnyFeedReturn {
  readonly latest: Readonly<Ref<unknown>>;
  readonly state: Readonly<Ref<WaldeFeedState>>;
  readonly error: Readonly<Ref<WaldeFeedError | null>>;
}

/** `walde.feed` without the names of the project's registry. */
type AnyFeedMethod = (name: string, params: Readonly<Record<string, string | number | boolean>>) => FrontendFeed<unknown>;

/**
 * Listens to one stream of a feed for the life of the component, and moves
 * to another stream when the parameters change. During server-side
 * rendering it subscribes to nothing.
 */
export function useFeed<TName extends WaldeFeedName>(name: TName, ...[options]: UseFeedArguments<TName>): UseFeedReturn<TName> {
  return listenToFeed(name, (options ?? {}) as AnyFeedOptions) as UseFeedReturn<TName>;
}

function listenToFeed(name: string, options: AnyFeedOptions): AnyFeedReturn {
  const latest = shallowRef<unknown>(null);
  const state = shallowRef<WaldeFeedState>('disconnected');
  const error = shallowRef<WaldeFeedError | null>(null);
  if (typeof window === 'undefined') {
    return { latest, state, error };
  }

  const walde = resolveWalde();
  let subscription: WaldeFeedSubscription | null = null;
  const leave = (): void => {
    subscription?.unsubscribe();
    subscription = null;
  };

  // Equal parameters share one canonical form, so a getter that answers a new object each time changes nothing.
  const stream = (): string | null => {
    const params = toValue(options.params);
    return params === null ? null : canonicalFeedParams(params ?? {});
  };
  watch(stream, (current) => {
    leave();
    latest.value = null;
    state.value = 'disconnected';
    error.value = null;
    if (current === null) {
      return;
    }
    const feed = (walde.feed as unknown as AnyFeedMethod).call(walde, name, toValue(options.params) ?? {});
    subscription = feed
      .onSync((sync) => options.onSync?.(sync))
      .onState((next) => { state.value = next; })
      .onError((ended) => { error.value = ended; })
      .subscribe((message, info) => {
        latest.value = message;
        options.onMessage?.(message, info);
      });
  }, { immediate: true });
  onScopeDispose(leave);
  return { latest, state, error };
}
