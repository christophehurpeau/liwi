# Changelog

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [17.0.1](https://github.com/christophehurpeau/liwi/compare/v17.0.0...v17.0.1) (2026-12-27)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo


## [17.0.0](https://github.com/christophehurpeau/liwi/compare/v16.1.0...v17.0.0) (2026-12-27)

### ⚠ BREAKING CHANGES

* **liwi-mongo:** a failed first connection no longer exits the process. It is logged, rejects the operations waiting for it, and the next operation tries again. To keep refusing to start without a database, await connection.getConnection() at startup. connect() and connectionFailed are removed.

### Features

* **liwi-mongo:** accept a uri and driver options, retry a failed connection
* **liwi-resources-server:** validate params with Standard Schema
* **liwi-resources-websocket-server:** add maxSubscriptions, rateLimit and maxBufferedAmount options
* mark all the tasks of the todo example as complete

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [16.1.0](https://github.com/christophehurpeau/liwi/compare/v16.0.0...v16.1.0) (2026-12-27)

Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [16.0.0](https://github.com/christophehurpeau/liwi/compare/v15.4.0...v16.0.0) (2026-12-25)

### ⚠ BREAKING CHANGES

* **deps:** update @pob/root to 30.0.0 ([#842](https://github.com/christophehurpeau/liwi/issues/842))

### Features

* **deps:** update dependency nightingale-app-console to v18.3.0 ([#841](https://github.com/christophehurpeau/liwi/issues/841))

### Miscellaneous Chores

* **deps:** update @pob/root to 30.0.0 ([#842](https://github.com/christophehurpeau/liwi/issues/842))

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [15.4.0](https://github.com/christophehurpeau/liwi/compare/v15.3.1...v15.4.0) (2026-12-25)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-websocket-server


## [15.3.1](https://github.com/christophehurpeau/liwi/compare/v15.3.0...v15.3.1) (2026-12-20)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-websocket-server


## [15.3.0](https://github.com/christophehurpeau/liwi/compare/v15.2.0...v15.3.0) (2026-12-05)

### Bug Fixes

* **deps:** update dependency router-segments to v12.2.2 ([#782](https://github.com/christophehurpeau/liwi/issues/782))

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-websocket-server


## [15.2.0](https://github.com/christophehurpeau/liwi/compare/v15.1.0...v15.2.0) (2026-11-03)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [15.1.0](https://github.com/christophehurpeau/liwi/compare/v15.0.2...v15.1.0) (2026-11-02)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [15.0.2](https://github.com/christophehurpeau/liwi/compare/v15.0.1...v15.0.2) (2026-11-02)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [15.0.0](https://github.com/christophehurpeau/liwi/compare/v14.1.0...v15.0.0) (2026-10-17)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [14.1.0](https://github.com/christophehurpeau/liwi/compare/v14.0.1...v14.1.0) (2026-10-17)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [14.0.0](https://github.com/christophehurpeau/liwi/compare/v13.4.0...v14.0.0) (2026-10-11)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [13.4.0](https://github.com/christophehurpeau/liwi/compare/v13.3.3...v13.4.0) (2026-10-06)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [13.3.3](https://github.com/christophehurpeau/liwi/compare/v13.3.2...v13.3.3) (2026-09-24)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [13.3.0](https://github.com/christophehurpeau/liwi/compare/v13.2.0...v13.3.0) (2026-09-13)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-websocket-server


## [13.2.0](https://github.com/christophehurpeau/liwi/compare/v13.1.1...v13.2.0) (2026-09-13)

### Features

* **deps:** update dependency alp-node to v10.1.1 ([#714](https://github.com/christophehurpeau/liwi/issues/714))
* **deps:** update dependency alp-node to v11 ([#724](https://github.com/christophehurpeau/liwi/issues/724))
* **deps:** update dependency router-segments to v12.2.1 ([#723](https://github.com/christophehurpeau/liwi/issues/723))
* **indexes:** implement index management functionality

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [13.1.1](https://github.com/christophehurpeau/liwi/compare/v13.1.0...v13.1.1) (2026-07-27)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [13.1.0](https://github.com/christophehurpeau/liwi/compare/v13.0.2...v13.1.0) (2026-07-05)

### Features

* remove transformer parameter from createQuerySingleItem and createQueryCollection methods in SubscribeStore

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [13.0.2](https://github.com/christophehurpeau/liwi/compare/v13.0.1...v13.0.2) (2026-07-05)

Version bump for dependency: @todo-example/modules


## [13.0.1](https://github.com/christophehurpeau/liwi/compare/v13.0.0...v13.0.1) (2026-06-30)

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [13.0.0](https://github.com/liwijs/liwi/compare/v12.0.0...v13.0.0) (2026-06-30)

### ⚠ BREAKING CHANGES

* use esbuild instead of pob-babel
* drop node 20
* update dependencies, change config from map to object
* drop node 18

### Features

* **deps:** update nightingale to v16 (major) ([#606](https://github.com/liwijs/liwi/issues/606))
* **deps:** update nightingale to v18 ([#679](https://github.com/liwijs/liwi/issues/679))
* drop node 20
* update
* update dependencies, change config from map to object
* use esbuild instead of pob-babel

### Bug Fixes

* mongoConfig readonly object
* update alp
* update playwright and add missing router-segments

Version bump for dependency: @todo-example/modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## 12.0.0 (2024-03-30)


### ⚠ BREAKING CHANGES

* update dev deps incuding babel which changes supported built files for browser

### Features

* **deps:** update dependency nightingale-app-console to v14.2.1 ([#362](https://github.com/liwijs/liwi/issues/362)) ([0289e84](https://github.com/liwijs/liwi/commit/0289e842033e142d6e74ae52c63c1d095a6c8c47))
* **deps:** update dependency router-segments to v9 ([#402](https://github.com/liwijs/liwi/issues/402)) ([812f8e8](https://github.com/liwijs/liwi/commit/812f8e89a8afa32be61f21f559956649320c88c7))
* **deps:** update nightingale to v15 (major) ([#404](https://github.com/liwijs/liwi/issues/404)) ([f4e3338](https://github.com/liwijs/liwi/commit/f4e33387072b727a08ee095d9f01e41d9d4e7a1e))


### Bug Fixes

* **deps:** update dependency router-segments to v7.0.1 ([#357](https://github.com/liwijs/liwi/issues/357)) ([292d051](https://github.com/liwijs/liwi/commit/292d051bcd4e5a3832710e6630972f4dfe3d28c7))
* update alp-node ([43b6ccf](https://github.com/liwijs/liwi/commit/43b6ccfeb5ceb2ffb3635f4b3c8836d375ef0864))


### Miscellaneous Chores

* update dev deps incuding babel which changes supported built files for browser ([462bf2e](https://github.com/liwijs/liwi/commit/462bf2e0bb3a6b8c9304106bc447bd248e3a61c7))

Version bump for dependency: modules
Version bump for dependency: liwi-mongo
Version bump for dependency: liwi-resources-server
Version bump for dependency: liwi-resources-websocket-server


## [11.0.0](https://github.com/liwijs/liwi/compare/v10.5.0...v11.0.0) (2023-07-29)


### ⚠ BREAKING CHANGES

* drop node 16

### Bug Fixes

* fix modules config ([f34cee8](https://github.com/liwijs/liwi/commit/f34cee860f968b0dcc79b20d55d9e2b08dd1c04a))


### Code Refactoring

* update to node 18 ([e2dcbf8](https://github.com/liwijs/liwi/commit/e2dcbf8f5f6f32da6daa583fe352a453231c0c40))



## [10.5.0](https://github.com/liwijs/liwi/compare/v10.4.0...v10.5.0) (2023-07-28)


### Features

* **deps:** update nightingale to v14 (major) ([#258](https://github.com/liwijs/liwi/issues/258)) ([478f72b](https://github.com/liwijs/liwi/commit/478f72bfaa969d44fbc390a62944568d98bb75cf))



## [10.4.0](https://github.com/liwijs/liwi/compare/v10.3.3...v10.4.0) (2023-07-28)

**Note:** Version bump only for package @todo-example/server





## [10.3.2](https://github.com/liwijs/liwi/compare/v10.3.1...v10.3.2) (2023-01-31)

**Note:** Version bump only for package @todo-example/server





## [10.3.1](https://github.com/liwijs/liwi/compare/v10.3.0...v10.3.1) (2023-01-31)

**Note:** Version bump only for package @todo-example/server





# [10.3.0](https://github.com/liwijs/liwi/compare/v10.2.0...v10.3.0) (2023-01-31)

**Note:** Version bump only for package @todo-example/server





# [10.2.0](https://github.com/liwijs/liwi/compare/v10.1.3...v10.2.0) (2023-01-31)

**Note:** Version bump only for package @todo-example/server





## [10.1.3](https://github.com/liwijs/liwi/compare/v10.1.2...v10.1.3) (2023-01-29)

**Note:** Version bump only for package @todo-example/server





## [10.1.2](https://github.com/liwijs/liwi/compare/v10.1.1...v10.1.2) (2023-01-29)

**Note:** Version bump only for package @todo-example/server





## [10.1.1](https://github.com/liwijs/liwi/compare/v10.1.0...v10.1.1) (2022-12-10)

**Note:** Version bump only for package @todo-example/server





# [10.1.0](https://github.com/liwijs/liwi/compare/v10.0.0...v10.1.0) (2022-11-27)


### Features

* allow async query in server service resource ([e153310](https://github.com/liwijs/liwi/commit/e15331086638176ba45258fda206ea337ccdae0c))





# [10.0.0](https://github.com/liwijs/liwi/compare/v9.2.0...v10.0.0) (2022-11-27)


### Code Refactoring

* drop node 14 and cjs ([b7035bd](https://github.com/liwijs/liwi/commit/b7035bd2289982ef56d3e560f4f3f308e90a555e))


### Features

* **deps:** update nightingale to v13 (major) ([#128](https://github.com/liwijs/liwi/issues/128)) ([f04d7fe](https://github.com/liwijs/liwi/commit/f04d7fe2deba3f20733ff945a35c61098139d8a9))


### BREAKING CHANGES

* dropped node 14 and cjs





# [9.2.0](https://github.com/liwijs/liwi/compare/v9.1.0...v9.2.0) (2022-10-29)

**Note:** Version bump only for package @todo-example/server





# [9.1.0](https://github.com/liwijs/liwi/compare/v9.0.0...v9.1.0) (2022-10-08)


### Bug Fixes

* update dev dependencies, fix ts remix, fix next babel config ([fadb30e](https://github.com/liwijs/liwi/commit/fadb30e9620fbbcb99cfbc6a7db78d9ef2dad5e2))





# [9.0.0](https://github.com/liwijs/liwi/compare/v8.3.1...v9.0.0) (2022-03-05)


### Bug Fixes

* update alp-rollup-plugin-config ([f7a3d39](https://github.com/liwijs/liwi/commit/f7a3d398749000f14006773fac8f4ef52a9b0b11))


### Features

* **deps:** update dependency mongodb to v4 ([#22](https://github.com/liwijs/liwi/issues/22)) ([cdf9204](https://github.com/liwijs/liwi/commit/cdf920461156e5dd6dceaf5bf26b24c206385634))
* refactor and use node 14 ([101c861](https://github.com/liwijs/liwi/commit/101c861063420fc5a83ff5a45322b9529962dcc2))


### BREAKING CHANGES

* **deps:** cursor.count() is removed and replaced by store.count() 
* requires node 14
