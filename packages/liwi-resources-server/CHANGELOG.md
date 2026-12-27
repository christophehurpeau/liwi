# Changelog

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [17.0.0](https://github.com/christophehurpeau/liwi/compare/v16.1.0...v17.0.0) (2026-12-27)

### Features

* **liwi-resources-server:** add an observer for metrics
* **liwi-resources-server:** validate params with Standard Schema
* **liwi-resources-websocket-client:** detect lost connections and time out
* **liwi-resources-websocket-server:** add maxSubscriptions, rateLimit and maxBufferedAmount options

### Bug Fixes

* **liwi-resources-server:** log unexpected errors of async operations

Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [16.1.0](https://github.com/christophehurpeau/liwi/compare/v16.0.0...v16.1.0) (2026-12-27)

### Bug Fixes

* **liwi-resources-server:** do not subscribe once the connection is closed
* **liwi-resources-server:** refuse invalid subscription ids

## [16.0.0](https://github.com/christophehurpeau/liwi/compare/v15.4.0...v16.0.0) (2026-12-25)

### ⚠ BREAKING CHANGES

* **deps:** update @pob/root to 30.0.0 ([#842](https://github.com/christophehurpeau/liwi/issues/842))

### Features

* **deps:** update nightingale-logger to ^19.0.0 ([#846](https://github.com/christophehurpeau/liwi/issues/846))

### Miscellaneous Chores

* **deps:** update @pob/root to 30.0.0 ([#842](https://github.com/christophehurpeau/liwi/issues/842))

Version bump for dependency: extended-json
Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [15.2.0](https://github.com/christophehurpeau/liwi/compare/v15.1.0...v15.2.0) (2026-11-03)

Version bump for dependency: liwi-resources


## [15.1.0](https://github.com/christophehurpeau/liwi/compare/v15.0.2...v15.1.0) (2026-11-02)

Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [15.0.2](https://github.com/christophehurpeau/liwi/compare/v15.0.1...v15.0.2) (2026-11-02)

### Bug Fixes

* add extensions to type imports

Version bump for dependency: extended-json
Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [15.0.0](https://github.com/christophehurpeau/liwi/compare/v14.1.0...v15.0.0) (2026-10-17)

### ⚠ BREAKING CHANGES

* relay store writes from another process (#766)

### Features

* relay store writes from another process ([#766](https://github.com/christophehurpeau/liwi/issues/766))

Version bump for dependency: liwi-resources


## [14.1.0](https://github.com/christophehurpeau/liwi/compare/v14.0.1...v14.1.0) (2026-10-17)

### Features

* add http transport for fetch and do

Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [14.0.0](https://github.com/christophehurpeau/liwi/compare/v13.4.0...v14.0.0) (2026-10-11)

Version bump for dependency: extended-json
Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [13.4.0](https://github.com/christophehurpeau/liwi/compare/v13.3.3...v13.4.0) (2026-10-06)

Version bump for dependency: extended-json
Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [13.3.3](https://github.com/christophehurpeau/liwi/compare/v13.3.2...v13.3.3) (2026-09-24)

Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [13.2.0](https://github.com/christophehurpeau/liwi/compare/v13.1.1...v13.2.0) (2026-09-13)

### Features

* **indexes:** implement index management functionality

Version bump for dependency: extended-json
Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [13.1.1](https://github.com/christophehurpeau/liwi/compare/v13.1.0...v13.1.1) (2026-07-27)

Version bump for dependency: extended-json
Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [13.1.0](https://github.com/christophehurpeau/liwi/compare/v13.0.2...v13.1.0) (2026-07-05)

Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [13.0.1](https://github.com/christophehurpeau/liwi/compare/v13.0.0...v13.0.1) (2026-06-30)

Version bump for dependency: extended-json
Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## [13.0.0](https://github.com/liwijs/liwi/compare/v12.0.0...v13.0.0) (2026-06-30)

### ⚠ BREAKING CHANGES

* use esbuild instead of pob-babel
* drop node 20
* update dependencies, change config from map to object
* require node 22
* drop node 18

### Features

* **deps:** update dependency next to v14.2.10 [security] ([#532](https://github.com/liwijs/liwi/issues/532))
* **deps:** update nightingale to v16 (major) ([#606](https://github.com/liwijs/liwi/issues/606))
* **deps:** update nightingale to v18 ([#679](https://github.com/liwijs/liwi/issues/679))
* drop node 20
* update
* update dependencies, change config from map to object
* use esbuild instead of pob-babel

### Bug Fixes

* remove unwanted import pob-babel

### Miscellaneous Chores

* require node 22

Version bump for dependency: extended-json
Version bump for dependency: liwi-resources
Version bump for dependency: liwi-store


## 12.0.0 (2024-03-30)


### ⚠ BREAKING CHANGES

* update dev deps incuding babel which changes supported built files for browser

### Features

* **deps:** update nightingale to v15 (major) ([#404](https://github.com/liwijs/liwi/issues/404)) ([f4e3338](https://github.com/liwijs/liwi/commit/f4e33387072b727a08ee095d9f01e41d9d4e7a1e))


### Miscellaneous Chores

* update dev deps incuding babel which changes supported built files for browser ([462bf2e](https://github.com/liwijs/liwi/commit/462bf2e0bb3a6b8c9304106bc447bd248e3a61c7))

Version bump for dependency: extended-json
Version bump for dependency: liwi-resources


## [11.0.0](https://github.com/liwijs/liwi/compare/v10.5.0...v11.0.0) (2023-07-29)


### ⚠ BREAKING CHANGES

* drop node 16

### Code Refactoring

* update to node 18 ([e2dcbf8](https://github.com/liwijs/liwi/commit/e2dcbf8f5f6f32da6daa583fe352a453231c0c40))



## [10.5.0](https://github.com/liwijs/liwi/compare/v10.4.0...v10.5.0) (2023-07-28)


### Features

* **deps:** update nightingale to v14 (major) ([#258](https://github.com/liwijs/liwi/issues/258)) ([478f72b](https://github.com/liwijs/liwi/commit/478f72bfaa969d44fbc390a62944568d98bb75cf))



## [10.4.0](https://github.com/liwijs/liwi/compare/v10.3.3...v10.4.0) (2023-07-28)


### Features

* rename connectedUser to loggedInUser ([83bb095](https://github.com/liwijs/liwi/commit/83bb095c5d9dfafef2d59b1fe1f32cac26c4fd6a))


### Bug Fixes

* add types in exports for typescript 5 ([0630185](https://github.com/liwijs/liwi/commit/0630185dee33a72b43b29848d6001bb54cb4c4b9))



## [10.3.2](https://github.com/liwijs/liwi/compare/v10.3.1...v10.3.2) (2023-01-31)

**Note:** Version bump only for package liwi-resources-server





## [10.3.1](https://github.com/liwijs/liwi/compare/v10.3.0...v10.3.1) (2023-01-31)

**Note:** Version bump only for package liwi-resources-server





# [10.3.0](https://github.com/liwijs/liwi/compare/v10.2.0...v10.3.0) (2023-01-31)

**Note:** Version bump only for package liwi-resources-server





# [10.2.0](https://github.com/liwijs/liwi/compare/v10.1.3...v10.2.0) (2023-01-31)

**Note:** Version bump only for package liwi-resources-server





## [10.1.2](https://github.com/liwijs/liwi/compare/v10.1.1...v10.1.2) (2023-01-29)

**Note:** Version bump only for package liwi-resources-server





## [10.1.1](https://github.com/liwijs/liwi/compare/v10.1.0...v10.1.1) (2022-12-10)

**Note:** Version bump only for package liwi-resources-server





# [10.1.0](https://github.com/liwijs/liwi/compare/v10.0.0...v10.1.0) (2022-11-27)


### Features

* allow async query in server service resource ([e153310](https://github.com/liwijs/liwi/commit/e15331086638176ba45258fda206ea337ccdae0c))





# [10.0.0](https://github.com/liwijs/liwi/compare/v9.2.0...v10.0.0) (2022-11-27)


### Bug Fixes

* log expected ResourcesServerError as info, not as error ([508caf7](https://github.com/liwijs/liwi/commit/508caf7c6053427effb6e7c82f99862f2e10a997))


### Code Refactoring

* drop node 14 and cjs ([b7035bd](https://github.com/liwijs/liwi/commit/b7035bd2289982ef56d3e560f4f3f308e90a555e))


### Features

* **deps:** update nightingale to v13 (major) ([#128](https://github.com/liwijs/liwi/issues/128)) ([f04d7fe](https://github.com/liwijs/liwi/commit/f04d7fe2deba3f20733ff945a35c61098139d8a9))


### BREAKING CHANGES

* dropped node 14 and cjs





# [9.2.0](https://github.com/liwijs/liwi/compare/v9.1.0...v9.2.0) (2022-10-29)

**Note:** Version bump only for package liwi-resources-server





# [9.1.0](https://github.com/liwijs/liwi/compare/v9.0.0...v9.1.0) (2022-10-08)


### Bug Fixes

* update dev dependencies, fix ts remix, fix next babel config ([fadb30e](https://github.com/liwijs/liwi/commit/fadb30e9620fbbcb99cfbc6a7db78d9ef2dad5e2))





# [9.0.0](https://github.com/liwijs/liwi/compare/v8.3.1...v9.0.0) (2022-03-05)


### Features

* refactor and use node 14 ([101c861](https://github.com/liwijs/liwi/commit/101c861063420fc5a83ff5a45322b9529962dcc2))


### BREAKING CHANGES

* requires node 14





## [8.3.1](https://github.com/liwijs/liwi/compare/v8.3.0...v8.3.1) (2021-11-28)

**Note:** Version bump only for package liwi-resources-server





# [8.3.0](https://github.com/liwijs/liwi/compare/v8.2.1...v8.3.0) (2021-11-22)


### Bug Fixes

* update pob-babel and bring back webpack 4 compat ([135caf3](https://github.com/liwijs/liwi/commit/135caf3c2d1693ae39d33e7527f16392720865a5))





## [8.1.2](https://github.com/liwijs/liwi/compare/v8.1.1...v8.1.2) (2021-03-29)

**Note:** Version bump only for package liwi-resources-server





# [8.1.0](https://github.com/liwijs/liwi/compare/v8.0.4...v8.1.0) (2021-03-28)


### Features

* update nightingale ([ede1ef6](https://github.com/liwijs/liwi/commit/ede1ef66f10f3b631bcbf09687faed56e62f47ca))





## [8.0.4](https://github.com/liwijs/liwi/compare/v8.0.3...v8.0.4) (2021-01-18)


### Bug Fixes

* update pob-babel for better support ([4cb684e](https://github.com/liwijs/liwi/commit/4cb684e2abc21ffb0d8b0e738da36c0f3c5ea1c2))





## [8.0.3](https://github.com/liwijs/liwi/compare/v8.0.2...v8.0.3) (2021-01-18)


### Bug Fixes

* import browser path ([e42b0b8](https://github.com/liwijs/liwi/commit/e42b0b817f6c4ce56a09f398b58aadfc520ee0c9))





## [8.0.2](https://github.com/liwijs/liwi/compare/v8.0.1...v8.0.2) (2021-01-18)


### Bug Fixes

* bring back support for webpack 4 ([f2b5583](https://github.com/liwijs/liwi/commit/f2b5583ebfb21c66673b269ed22a9d4a9ffc126d))





## [8.0.1](https://github.com/liwijs/liwi/compare/v8.0.0...v8.0.1) (2021-01-10)

**Note:** Version bump only for package liwi-resources-server





# [8.0.0](https://github.com/liwijs/liwi/compare/v7.6.2...v8.0.0) (2021-01-10)


### Code Refactoring

* update dev dependencies ([#12](https://github.com/liwijs/liwi/issues/12)) ([c75bfdc](https://github.com/liwijs/liwi/commit/c75bfdcbe5404f5e09679a336edf4bf12b95c57a))


### BREAKING CHANGES

* drop node 10





## [7.4.3](https://github.com/liwijs/liwi/compare/v7.4.2...v7.4.3) (2020-08-14)


### Bug Fixes

* return result ([ec33b4e](https://github.com/liwijs/liwi/commit/ec33b4e))





# [7.4.0](https://github.com/liwijs/liwi/compare/v7.3.0...v7.4.0) (2020-08-09)


### Features

* prepare liwi-resources-direct-client ([8b3f681](https://github.com/liwijs/liwi/commit/8b3f681))





## [7.2.3](https://github.com/liwijs/liwi/compare/v7.2.2...v7.2.3) (2020-08-08)


### Bug Fixes

* better type ServiceInterface ([34b57b1](https://github.com/liwijs/liwi/commit/34b57b1))





## [7.2.1](https://github.com/liwijs/liwi/compare/v7.2.0...v7.2.1) (2020-08-08)

**Note:** Version bump only for package liwi-resources-server





# [7.2.0](https://github.com/liwijs/liwi/compare/v7.1.0...v7.2.0) (2020-08-08)


### Bug Fixes

* set ConnectedUser to unknown if not specified ([1b8773a](https://github.com/liwijs/liwi/commit/1b8773a))


### Features

* allow to not pass params when undefined ([6a6bf76](https://github.com/liwijs/liwi/commit/6a6bf76))





# [7.0.0](https://github.com/liwijs/liwi/compare/v0.18.8...v7.0.0) (2020-08-08)


### Bug Fixes

* add missing document.removeEventListener for visibilitychange ([3277950](https://github.com/liwijs/liwi/commit/3277950))
* exported ServiceResource second arg is optional ([d6c282f](https://github.com/liwijs/liwi/commit/d6c282f))
* improve ServiceResource definitions ([92a1c3b](https://github.com/liwijs/liwi/commit/92a1c3b))
* queries definition ([ad3cfa4](https://github.com/liwijs/liwi/commit/ad3cfa4))
* typescript def queries allow Promise ([60a893e](https://github.com/liwijs/liwi/commit/60a893e))
* unsubscribe and add subscribeHook ([d6e3d5a](https://github.com/liwijs/liwi/commit/d6e3d5a))


### Features

* add connected user ([c43685c](https://github.com/liwijs/liwi/commit/c43685c))
* add Operations default in ServiceResource ([d60fb38](https://github.com/liwijs/liwi/commit/d60fb38))
* add transformer ([76861ae](https://github.com/liwijs/liwi/commit/76861ae))
* add transformer in createQuery ([1826413](https://github.com/liwijs/liwi/commit/1826413))
* allow to get params in subscribe hooks ([49e40cf](https://github.com/liwijs/liwi/commit/49e40cf))
* big refactor ([#5](https://github.com/liwijs/liwi/issues/5)) ([a4629c4](https://github.com/liwijs/liwi/commit/a4629c4))
* drop node 8 ([2fb6528](https://github.com/liwijs/liwi/commit/2fb6528))
* pass object to ResourcesServerService instead of 2 param ([e3f3225](https://github.com/liwijs/liwi/commit/e3f3225))
* queries as fn with result ([1a1abcb](https://github.com/liwijs/liwi/commit/1a1abcb))
* queryInfo in applyChanges and liwi-mongo ([ecfdc3f](https://github.com/liwijs/liwi/commit/ecfdc3f))
* resource operations ([9ddd3b7](https://github.com/liwijs/liwi/commit/9ddd3b7))
* split liwi-resources into server and client ([df73bf9](https://github.com/liwijs/liwi/commit/df73bf9))
* update deps and improve typescript dev ([b42eefb](https://github.com/liwijs/liwi/commit/b42eefb))


### BREAKING CHANGES

* drop node 8
* added Transformer, query model is now value in query description
* replace new ResourcesServerService(map1, map2) by new ResourcesServerService({serviceResources:map1, cursorResources:map2})
* multiple typescript typings change





## [4.3.5](https://github.com/liwijs/liwi/compare/liwi-resources-server@4.3.4...liwi-resources-server@4.3.5) (2019-10-12)

**Note:** Version bump only for package liwi-resources-server





## [4.3.4](https://github.com/liwijs/liwi/compare/liwi-resources-server@4.3.3...liwi-resources-server@4.3.4) (2019-09-13)

**Note:** Version bump only for package liwi-resources-server





## [4.3.3](https://github.com/liwijs/liwi/compare/liwi-resources-server@4.3.2...liwi-resources-server@4.3.3) (2019-09-13)

**Note:** Version bump only for package liwi-resources-server





## [4.3.2](https://github.com/liwijs/liwi/compare/liwi-resources-server@4.3.1...liwi-resources-server@4.3.2) (2019-09-08)


### Bug Fixes

* add missing document.removeEventListener for visibilitychange ([3277950](https://github.com/liwijs/liwi/commit/3277950))
* improve ServiceResource definitions ([92a1c3b](https://github.com/liwijs/liwi/commit/92a1c3b))





## [4.3.1](https://github.com/liwijs/liwi/compare/liwi-resources-server@4.3.0...liwi-resources-server@4.3.1) (2019-09-01)


### Bug Fixes

* typescript def queries allow Promise ([60a893e](https://github.com/liwijs/liwi/commit/60a893e))





# [4.3.0](https://github.com/liwijs/liwi/compare/liwi-resources-server@4.2.0...liwi-resources-server@4.3.0) (2019-08-30)


### Features

* allow to get params in subscribe hooks ([49e40cf](https://github.com/liwijs/liwi/commit/49e40cf))





# [4.2.0](https://github.com/liwijs/liwi/compare/liwi-resources-server@4.1.1...liwi-resources-server@4.2.0) (2019-05-05)


### Features

* queryInfo in applyChanges and liwi-mongo ([ecfdc3f](https://github.com/liwijs/liwi/commit/ecfdc3f))





## [4.1.1](https://github.com/liwijs/liwi/compare/liwi-resources-server@4.1.0...liwi-resources-server@4.1.1) (2019-04-19)

**Note:** Version bump only for package liwi-resources-server





# [4.1.0](https://github.com/liwijs/liwi/compare/liwi-resources-server@4.0.0...liwi-resources-server@4.1.0) (2019-02-17)


### Features

* add transformer in createQuery ([1826413](https://github.com/liwijs/liwi/commit/1826413))





# [4.0.0](https://github.com/liwijs/liwi/compare/liwi-resources-server@3.0.4...liwi-resources-server@4.0.0) (2019-02-17)


### Features

* add transformer ([76861ae](https://github.com/liwijs/liwi/commit/76861ae))


### BREAKING CHANGES

* added Transformer, query model is now value in query description





## [3.0.4](https://github.com/liwijs/liwi/compare/liwi-resources-server@3.0.3...liwi-resources-server@3.0.4) (2019-02-16)


### Bug Fixes

* unsubscribe and add subscribeHook ([d6e3d5a](https://github.com/liwijs/liwi/commit/d6e3d5a))





## [3.0.3](https://github.com/liwijs/liwi/compare/liwi-resources-server@3.0.2...liwi-resources-server@3.0.3) (2019-02-11)

**Note:** Version bump only for package liwi-resources-server





## [3.0.2](https://github.com/liwijs/liwi/compare/liwi-resources-server@3.0.1...liwi-resources-server@3.0.2) (2019-02-09)

**Note:** Version bump only for package liwi-resources-server





## [3.0.1](https://github.com/liwijs/liwi/compare/liwi-resources-server@3.0.0...liwi-resources-server@3.0.1) (2019-02-09)


### Bug Fixes

* exported ServiceResource second arg is optional ([d6c282f](https://github.com/liwijs/liwi/commit/d6c282f))





# [3.0.0](https://github.com/liwijs/liwi/compare/liwi-resources-server@2.2.0...liwi-resources-server@3.0.0) (2019-02-09)


### Bug Fixes

* queries definition ([ad3cfa4](https://github.com/liwijs/liwi/commit/ad3cfa4))


### Features

* add connected user ([c43685c](https://github.com/liwijs/liwi/commit/c43685c))
* add Operations default in ServiceResource ([d60fb38](https://github.com/liwijs/liwi/commit/d60fb38))
* pass object to ResourcesServerService instead of 2 param ([e3f3225](https://github.com/liwijs/liwi/commit/e3f3225))
* queries as fn with result ([1a1abcb](https://github.com/liwijs/liwi/commit/1a1abcb))
* resource operations ([9ddd3b7](https://github.com/liwijs/liwi/commit/9ddd3b7))


### BREAKING CHANGES

* replace new ResourcesServerService(map1, map2) by new ResourcesServerService({serviceResources:map1, cursorResources:map2})
* multiple typescript typings change





# 2.2.0 (2019-02-05)


### Features

* split liwi-resources into server and client ([df73bf9](https://github.com/liwijs/liwi/commit/df73bf9))
