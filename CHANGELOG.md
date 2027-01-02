# Changelog

## [0.14.0](https://github.com/accelerates-it/walde/compare/v0.13.0...v0.14.0) (2027-01-02)


### Features

* **sdk,api,cdk,billing,contracts,docs:** a task calls Stripe with Stripe's own client ([#2090](https://github.com/accelerates-it/walde/issues/2090), 2 of 5) ([#2511](https://github.com/accelerates-it/walde/issues/2511)) ([1278e50](https://github.com/accelerates-it/walde/commit/1278e5082bc45e0eb2724d3dcb180e108c11607a))


### Bug Fixes

* locked installs, licence notices, own fonts in the hubs, clearer deploy failures, steadier tests ([#2485](https://github.com/accelerates-it/walde/issues/2485)) ([3d6dcf1](https://github.com/accelerates-it/walde/commit/3d6dcf15693cf74e7ba971f5105b1c67fd607492)), closes [#2136](https://github.com/accelerates-it/walde/issues/2136) [#2170](https://github.com/accelerates-it/walde/issues/2170) [#2324](https://github.com/accelerates-it/walde/issues/2324) [#2337](https://github.com/accelerates-it/walde/issues/2337) [#2471](https://github.com/accelerates-it/walde/issues/2471) [#2473](https://github.com/accelerates-it/walde/issues/2473)

## [0.13.0](https://github.com/accelerates-it/walde/compare/v0.12.1...v0.13.0) (2026-12-28)


### Miscellaneous Chores

* **vue:** released in lockstep with the walde group (no changes of its own)

## [0.12.1](https://github.com/accelerates-it/walde/compare/v0.12.0...v0.12.1) (2026-12-27)


### Bug Fixes

* **cli,sdk,vue,ws-protocol,tools,docs:** no public package ships tests, and a check refuses the name of a known customer ([#2211](https://github.com/accelerates-it/walde/issues/2211)) ([#2292](https://github.com/accelerates-it/walde/issues/2292)) ([ea06cef](https://github.com/accelerates-it/walde/commit/ea06cefe06d191c7a916a35770a966ff2585239b))

## [0.12.0](https://github.com/accelerates-it/walde/compare/v0.11.0...v0.12.0) (2026-12-26)


### Features

* **workflows,cases,sdk,api,cdk,hub,cli,em,docs:** Walde's agent starts a workflow for a person, versions can be blocked, cases can be deleted, and `walde dev` runs workflows ([#2063](https://github.com/accelerates-it/walde/issues/2063), [#2064](https://github.com/accelerates-it/walde/issues/2064), [#2065](https://github.com/accelerates-it/walde/issues/2065), [#2066](https://github.com/accelerates-it/walde/issues/2066), [#2074](https://github.com/accelerates-it/walde/issues/2074), [#2076](https://github.com/accelerates-it/walde/issues/2076), [#2077](https://github.com/accelerates-it/walde/issues/2077), [#2118](https://github.com/accelerates-it/walde/issues/2118), [#2126](https://github.com/accelerates-it/walde/issues/2126), [#2128](https://github.com/accelerates-it/walde/issues/2128), [#2161](https://github.com/accelerates-it/walde/issues/2161)) ([#2172](https://github.com/accelerates-it/walde/issues/2172)) ([f829bf3](https://github.com/accelerates-it/walde/commit/f829bf3cfcd6fccd0d96f9dae9c9f54dd1d82dfe))

## [0.11.0](https://github.com/accelerates-it/walde/compare/v0.10.0...v0.11.0) (2026-12-24)


### Features

* **sdk,api,cdk,cli,vue,billing,docs:** a page receives a site's messages live through feeds ([#1963](https://github.com/accelerates-it/walde/issues/1963), [#1964](https://github.com/accelerates-it/walde/issues/1964), [#1965](https://github.com/accelerates-it/walde/issues/1965)) ([#2086](https://github.com/accelerates-it/walde/issues/2086)) ([6a3890e](https://github.com/accelerates-it/walde/commit/6a3890ea72f7c4f3bb103c630df897c291823c92))

## [0.10.0](https://github.com/accelerates-it/walde/compare/v0.9.1...v0.10.0) (2026-12-23)


### Bug Fixes

* **vue,docs:** an offline signed-in person stays signed in, and authGuard renders the page with the error ([#1982](https://github.com/accelerates-it/walde/issues/1982)) ([7ffcf0a](https://github.com/accelerates-it/walde/commit/7ffcf0af26657783d8e66918db5c3d1916d8b04b)), closes [#1962](https://github.com/accelerates-it/walde/issues/1962)

## [0.9.1](https://github.com/accelerates-it/walde/compare/v0.9.0...v0.9.1) (2026-12-21)


### Miscellaneous Chores

* **vue:** released in lockstep with the walde group (no changes of its own)

## [0.9.0](https://github.com/accelerates-it/walde/compare/v0.8.0...v0.9.0) (2026-12-21)


### Features

* **files:** native file storage: private stores, uploads and public files, developer tools ([#1855](https://github.com/accelerates-it/walde/issues/1855), [#1853](https://github.com/accelerates-it/walde/issues/1853), [#1854](https://github.com/accelerates-it/walde/issues/1854)) ([06c97fc](https://github.com/accelerates-it/walde/commit/06c97fced975331b98087634e883f77341f039fc))
* scheduled and event-driven Task execution — schedule and event triggers, their alarms, telemetry and staff operations (issues [#1737](https://github.com/accelerates-it/walde/issues/1737) to [#1740](https://github.com/accelerates-it/walde/issues/1740)) ([2696c08](https://github.com/accelerates-it/walde/commit/2696c08b60de1e13c25969ff64248a61f4cad35f))
* **vue,skills,docs:** useWalde() returns the plugin's SDK client so components and adapters share one client and session ([#1883](https://github.com/accelerates-it/walde/issues/1883)) ([#1895](https://github.com/accelerates-it/walde/issues/1895)) ([75cf757](https://github.com/accelerates-it/walde/commit/75cf7574cdb34474fb483ea7bb622547e75e73f1))


### Bug Fixes

* **cdk:** move the file admin routes into their own SiteFilesApi stack, and sync the lockfiles with the SDK's new dependency ([c44a8ed](https://github.com/accelerates-it/walde/commit/c44a8edd63310ce587f4bcd5842d9b74b4ec7b37))

## [0.8.0](https://github.com/accelerates-it/walde/compare/v0.7.0...v0.8.0) (2026-12-18)


### Miscellaneous Chores

* **vue:** released in lockstep with the walde group (no changes of its own)

## [0.7.0](https://github.com/accelerates-it/walde/compare/v0.6.0...v0.7.0) (2026-12-17)


### Miscellaneous Chores

* **vue:** released in lockstep with the walde group (no changes of its own)

## [0.6.0](https://github.com/accelerates-it/walde/compare/v0.5.0...v0.6.0) (2026-12-17)


### Features

* **sdk,api,cli,vue,docs:** presets and Google sign-in for user pools ([#1818](https://github.com/accelerates-it/walde/issues/1818)) ([ba82625](https://github.com/accelerates-it/walde/commit/ba826258c25e81c580fa370d3122b9a295fb6ed2))

## [0.5.0](https://github.com/accelerates-it/walde/compare/v0.4.0...v0.5.0) (2026-12-15)


### Features

* **api,cdk,sdk,cli,agent-harness,skills:** Walde stores — the native document store: one table per store, access per handler, a schema version per document (spec issues/2026-12-05-walde-store) ([#1694](https://github.com/accelerates-it/walde/issues/1694)) ([efafbc5](https://github.com/accelerates-it/walde/commit/efafbc52ecc478fb58e29e7c05c7499e9b458aea))
* site environment variables and secrets ([#1700](https://github.com/accelerates-it/walde/issues/1700)) ([f0545cb](https://github.com/accelerates-it/walde/commit/f0545cb380b11e8b3f8536dea0e171122139ff38))
* Walde user pools (spec issues/2026-12-12-walde-user-pools, parts 1-6) ([#1721](https://github.com/accelerates-it/walde/issues/1721)) ([511ac15](https://github.com/accelerates-it/walde/commit/511ac15701babacfe2eaa2d8b1ac654d90b36a08))

## [0.4.0](https://github.com/accelerates-it/walde/compare/v0.3.2...v0.4.0) (2026-12-02)


### Bug Fixes

* **vue:** the article composables list native posts only — a custom-format post is not an article ([#1627](https://github.com/accelerates-it/walde/issues/1627)) ([10baf53](https://github.com/accelerates-it/walde/commit/10baf53aeeee07365938afc2a1462fe7aec702cc))
