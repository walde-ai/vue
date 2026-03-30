export type {};

declare const self: ServiceWorkerGlobalScope;

const CACHE_NAME = 'walde-content-v1';
const CONTENT_PATH = '/_walde/content/';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event: FetchEvent) => {
  const request: Request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' || !url.pathname.startsWith(CONTENT_PATH)) {
    return;
  }

  event.respondWith(handleContentRequest(event, request));
});

async function handleContentRequest(event: FetchEvent, request: Request): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  const cachedResponse = await cache.match(request);

  const fetchPromise = (async (): Promise<Response> => {
    try {
      const networkResponse = await fetch(request);
      if (networkResponse.status < 400) {
        await cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    } catch (error) {
      console.error('[walde-sw] Background revalidation failed:', error);
      throw error;
    }
  })();

  if (cachedResponse) {
    event.waitUntil(fetchPromise);
    return cachedResponse;
  }

  return fetchPromise;
}
