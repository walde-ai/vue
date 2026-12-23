# Walde Vue
Vue integration for [Walde](https://walde.ai), a powerful platform to create and manage beautiful
and performant online content.

This package provides Vue 3 composables and a plugin for seamlessly integrating Walde content into
your Vue application, with built-in caching, service worker support, and reactive content loading.


## Installation
```bash
npm i @walde.ai/vue
```

`@walde.ai/vue` requires `@walde.ai/sdk`, `vue` and `vue-router` (`^4.2.0 || ^5.0.0`) as peer dependencies:
```bash
npm i @walde.ai/sdk vue vue-router
```

## Quick Start

### 1. Install the Plugin
```ts
import { createApp } from 'vue';
import { createWalde } from '@walde.ai/vue';
import App from './App.vue';

const app = createApp(App);
app.use(createWalde({ url: window.location.origin, serviceWorker: false }));
app.mount('#app');
```

### 2. Use Composables
```vue
<script setup lang="ts">
import { useContentList } from '@walde.ai/vue';

const { contents, loading } = useContentList();
</script>

<template>
  <div v-if="loading">Loading...</div>
  <ul v-else>
    <li v-for="item in contents" :key="item.id">{{ item.name }}</li>
  </ul>
</template>
```

## Composables

- **`useContentList()`** — Reactively loads and returns the full content manifest.
- **`useContent(key)`** — Loads a single content item by key, with locale support.
- **`useArticle(key)`** — Loads and renders a Markdown content item as HTML.
- **`useAuth()`** / **`useAuth('<pool>')`** — The user-pool session as reactive state: `user`,
  `isAuthenticated`, `isLoading`, `error`, `inGroup(name)`, the SDK's `auth` chain, and
  `redirectBack()`. Works without the plugin through one shared SDK instance per page.

## Authentication

Declare who may see a route in `meta.auth` and register one guard:
```ts
import { authGuard } from '@walde.ai/vue';

const routes = [
  { path: '/login', component: SignIn },
  { path: '/orders', component: Orders, meta: { auth: true } },
  { path: '/admin', component: Admin, meta: { auth: { groups: ['admin'] } } },
  { path: '/support', component: Support, meta: { auth: { pool: 'staff', groups: ['support'] } } },
];
router.beforeEach(authGuard({ signIn: '/login', forbidden: '/forbidden' }));
```

A signed-out visitor is sent to `/login?redirect=<path>`; after signing in, `redirectBack()` returns
to that path (only same-site paths are accepted, otherwise `/`). Group and pool names are checked at
compile time against your project's user pools. Route guards only shape the interface: protect the
data with the Cloud API's `auth` member.

Without a connection a signed-in user stays signed in: `useAuth()` keeps `user` and sets `error`, and
the guard decides with that user. On a first page load offline nobody is known yet, so the guard lets
the navigation through and the page renders with `user` `null` and `error` set, for you to show an
offline state. The next guarded navigation with a connection checks the session again.

## Service Worker

The package includes a service worker (`walde-sw.js`) for offline content caching. Copy it to your
public directory:
```bash
cp node_modules/@walde.ai/vue/dist/walde-sw.js public/walde-sw.js
```

## Documentation
For full documentation, visit [docs.walde.ai](https://docs.walde.ai).

## License
MIT — see [LICENSE](./LICENSE).
