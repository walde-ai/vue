import { ref } from 'vue';

import { WaldeAuth, WaldeFeed, WaldeInput, WaldeUserPool, type WaldeFeedError, type WaldeFeedState, type WaldeInputSchema } from '@walde.ai/sdk';

import { useFeed } from '../../index';

/** A schema of a known output, in the place of the project's zod schema. */
declare function schemaOf<T>(): WaldeInputSchema<T>;

class CustomersUserPool extends WaldeUserPool {}

class Announcements extends WaldeFeed {
  readonly params = WaldeInput.none();
  readonly message = schemaOf<{ text: string }>();
  readonly auth = WaldeAuth.public();
}

class OrderStatus extends WaldeFeed {
  readonly params = schemaOf<{ orderId: string }>();
  readonly message = schemaOf<{ status: 'paid' | 'shipped' }>();
  readonly auth = WaldeAuth.pool(CustomersUserPool);
}

declare module '@walde.ai/sdk' {
  interface WaldeFeedsRegistry {
    feeds: {
      'announcements': typeof Announcements;
      'order-status': typeof OrderStatus;
    };
  }
}

const orderId = ref<string | null>('o-1');

// A value, a ref, a getter, and `null` while the page waits.
const { latest, state, error } = useFeed('order-status', {
  params: () => (orderId.value === null ? null : { orderId: orderId.value }),
  onSync: ({ reason }) => { const known: 'first' | 'gap' = reason; void known; },
  onMessage: (message, info) => { const status: 'paid' | 'shipped' = message.status; void [status, info.publishedAt]; },
});
const status: 'paid' | 'shipped' | undefined = latest.value?.status;
const current: WaldeFeedState = state.value;
const ended: WaldeFeedError | null = error.value;
void [status, current, ended];
useFeed('order-status', { params: { orderId: 'o-1' } });
useFeed('order-status', { params: ref({ orderId: 'o-1' }) });

// A feed without parameters needs no options, and can wait too.
useFeed('announcements');
useFeed('announcements', { onMessage: (message) => { void message.text.toUpperCase(); } });
useFeed('announcements', { params: () => (orderId.value === null ? null : undefined) });

// @ts-expect-error -- the registry names no such feed.
useFeed('order-statuz', { params: { orderId: 'o-1' } });
// @ts-expect-error -- the feed has parameters.
useFeed('order-status');
// @ts-expect-error -- the feed has parameters.
useFeed('order-status', {});
// @ts-expect-error -- the parameter is a string.
useFeed('order-status', { params: { orderId: 5 } });
// @ts-expect-error -- the feed takes no parameters.
useFeed('announcements', { params: { orderId: 'o-1' } });
// @ts-expect-error -- the refs are read-only.
state.value = 'connected';
