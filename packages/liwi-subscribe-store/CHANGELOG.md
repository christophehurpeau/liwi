# Changelog

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [17.0.0](https://github.com/christophehurpeau/liwi/compare/v16.1.0...v17.0.0) (2026-12-27)

### Features

* **liwi-mongo:** add insertMany and speed up bulk writes
* **liwi-mongo:** add transactions

Version bump for dependency: liwi-store


## [16.0.0](https://github.com/christophehurpeau/liwi/compare/v15.4.0...v16.0.0) (2026-12-25)

### ⚠ BREAKING CHANGES

* **deps:** update @pob/root to 30.0.0 ([#842](https://github.com/christophehurpeau/liwi/issues/842))

### Miscellaneous Chores

* **deps:** update @pob/root to 30.0.0 ([#842](https://github.com/christophehurpeau/liwi/issues/842))

Version bump for dependency: liwi-store


## [15.1.0](https://github.com/christophehurpeau/liwi/compare/v15.0.2...v15.1.0) (2026-11-02)

### Features

* add allowNotFound option to replaceOne and partial updates by key

Version bump for dependency: liwi-store


## [15.0.2](https://github.com/christophehurpeau/liwi/compare/v15.0.1...v15.0.2) (2026-11-02)

### Bug Fixes

* add extensions to type imports

Version bump for dependency: liwi-store


## [15.0.0](https://github.com/christophehurpeau/liwi/compare/v14.1.0...v15.0.0) (2026-10-17)

### ⚠ BREAKING CHANGES

* relay store writes from another process (#766)

### Features

* relay store writes from another process ([#766](https://github.com/christophehurpeau/liwi/issues/766))

## [14.1.0](https://github.com/christophehurpeau/liwi/compare/v14.0.1...v14.1.0) (2026-10-17)

Version bump for dependency: liwi-store


## [14.0.0](https://github.com/christophehurpeau/liwi/compare/v13.4.0...v14.0.0) (2026-10-11)

### ⚠ BREAKING CHANGES

* `updated` now moves on partial updates and replace. Replace ignores
the caller's `created` and no longer mutates the object. Partial updates touching
`created`, or `updated` with an operator other than $set / $currentDate / $max,
throw ProtectedFieldUpdateError. Requires MongoDB >= 4.2.
* MongoStore and SubscribeStore replaceOne, replaceSeveral,
partialUpdateByKey and partialUpdateOne throw NotFoundError when the key does not
exist instead of silently resolving. SubscribeStore deleteByKey / deleteOne on a
missing key no longer emit a deleted action.

### Features

* emit stored prev in subscribe store writes, throw NotFoundError on missing keys
* stamp updated on every write, protect created/updated, exact bulk emits

Version bump for dependency: liwi-store


## [13.4.0](https://github.com/christophehurpeau/liwi/compare/v13.3.3...v13.4.0) (2026-10-06)

Version bump for dependency: liwi-store


## [13.3.3](https://github.com/christophehurpeau/liwi/compare/v13.3.2...v13.3.3) (2026-09-24)

### Bug Fixes

* support update in upsert functionality with detailed result structure and tests

Version bump for dependency: liwi-store


## [13.2.0](https://github.com/christophehurpeau/liwi/compare/v13.1.1...v13.2.0) (2026-09-13)

### Features

* **indexes:** implement index management functionality

Version bump for dependency: liwi-store


## [13.1.1](https://github.com/christophehurpeau/liwi/compare/v13.1.0...v13.1.1) (2026-07-27)

Version bump for dependency: liwi-store


## [13.1.0](https://github.com/christophehurpeau/liwi/compare/v13.0.2...v13.1.0) (2026-07-05)

### Features

* remove transformer parameter from createQuerySingleItem and createQueryCollection methods in SubscribeStore

Version bump for dependency: liwi-store


## [13.0.1](https://github.com/christophehurpeau/liwi/compare/v13.0.0...v13.0.1) (2026-06-30)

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
* drop node 20
* update
* update dependencies, change config from map to object
* use esbuild instead of pob-babel

### Miscellaneous Chores

* require node 22

Version bump for dependency: liwi-store


## 12.0.0 (2024-03-30)


### ⚠ BREAKING CHANGES

* update dev deps incuding babel which changes supported built files for browser

### Miscellaneous Chores

* update dev deps incuding babel which changes supported built files for browser ([462bf2e](https://github.com/liwijs/liwi/commit/462bf2e0bb3a6b8c9304106bc447bd248e3a61c7))

Version bump for dependency: liwi-store


## [11.0.0](https://github.com/liwijs/liwi/compare/v10.5.0...v11.0.0) (2023-07-29)


### ⚠ BREAKING CHANGES

* drop node 16

### Code Refactoring

* update to node 18 ([e2dcbf8](https://github.com/liwijs/liwi/commit/e2dcbf8f5f6f32da6daa583fe352a453231c0c40))



## [10.4.0](https://github.com/liwijs/liwi/compare/v10.3.3...v10.4.0) (2023-07-28)


### Bug Fixes

* add types in exports for typescript 5 ([0630185](https://github.com/liwijs/liwi/commit/0630185dee33a72b43b29848d6001bb54cb4c4b9))



## [10.3.2](https://github.com/liwijs/liwi/compare/v10.3.1...v10.3.2) (2023-01-31)

**Note:** Version bump only for package liwi-subscribe-store





## [10.3.1](https://github.com/liwijs/liwi/compare/v10.3.0...v10.3.1) (2023-01-31)

**Note:** Version bump only for package liwi-subscribe-store





# [10.3.0](https://github.com/liwijs/liwi/compare/v10.2.0...v10.3.0) (2023-01-31)

**Note:** Version bump only for package liwi-subscribe-store





# [10.2.0](https://github.com/liwijs/liwi/compare/v10.1.3...v10.2.0) (2023-01-31)

**Note:** Version bump only for package liwi-subscribe-store





## [10.1.2](https://github.com/liwijs/liwi/compare/v10.1.1...v10.1.2) (2023-01-29)

**Note:** Version bump only for package liwi-subscribe-store





## [10.1.1](https://github.com/liwijs/liwi/compare/v10.1.0...v10.1.1) (2022-12-10)

**Note:** Version bump only for package liwi-subscribe-store





# [10.0.0](https://github.com/liwijs/liwi/compare/v9.2.0...v10.0.0) (2022-11-27)


### Code Refactoring

* drop node 14 and cjs ([b7035bd](https://github.com/liwijs/liwi/commit/b7035bd2289982ef56d3e560f4f3f308e90a555e))


### BREAKING CHANGES

* dropped node 14 and cjs





# [9.2.0](https://github.com/liwijs/liwi/compare/v9.1.0...v9.2.0) (2022-10-29)

**Note:** Version bump only for package liwi-subscribe-store





# [9.1.0](https://github.com/liwijs/liwi/compare/v9.0.0...v9.1.0) (2022-10-08)


### Bug Fixes

* update dev dependencies, fix ts remix, fix next babel config ([fadb30e](https://github.com/liwijs/liwi/commit/fadb30e9620fbbcb99cfbc6a7db78d9ef2dad5e2))





# [9.0.0](https://github.com/liwijs/liwi/compare/v8.3.1...v9.0.0) (2022-03-05)


### Features

* **deps:** update dependency mongodb to v4 ([#22](https://github.com/liwijs/liwi/issues/22)) ([cdf9204](https://github.com/liwijs/liwi/commit/cdf920461156e5dd6dceaf5bf26b24c206385634))
* refactor and use node 14 ([101c861](https://github.com/liwijs/liwi/commit/101c861063420fc5a83ff5a45322b9529962dcc2))


### BREAKING CHANGES

* **deps:** cursor.count() is removed and replaced by store.count() 
* requires node 14





## [8.3.1](https://github.com/liwijs/liwi/compare/v8.3.0...v8.3.1) (2021-11-28)

**Note:** Version bump only for package liwi-subscribe-store





# [8.3.0](https://github.com/liwijs/liwi/compare/v8.2.1...v8.3.0) (2021-11-22)


### Bug Fixes

* update pob-babel and bring back webpack 4 compat ([135caf3](https://github.com/liwijs/liwi/commit/135caf3c2d1693ae39d33e7527f16392720865a5))





# [8.1.0](https://github.com/liwijs/liwi/compare/v8.0.4...v8.1.0) (2021-03-28)

**Note:** Version bump only for package liwi-subscribe-store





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


### Bug Fixes

* setOnInsertPartialObject type ([310d869](https://github.com/liwijs/liwi/commit/310d86990080668344a5c71c014bf6507111315f))





# [8.0.0](https://github.com/liwijs/liwi/compare/v7.6.2...v8.0.0) (2021-01-10)


### Code Refactoring

* update dev dependencies ([#12](https://github.com/liwijs/liwi/issues/12)) ([c75bfdc](https://github.com/liwijs/liwi/commit/c75bfdcbe5404f5e09679a336edf4bf12b95c57a))


### Features

* add setOnInsertPartialObject in upsertOne and upsertOneWithInfo ([bf5b844](https://github.com/liwijs/liwi/commit/bf5b844e87a1e848eedfa7151709a4e89f5d99b9))


### BREAKING CHANGES

* drop node 10





## [7.2.3](https://github.com/liwijs/liwi/compare/v7.2.2...v7.2.3) (2020-08-08)

**Note:** Version bump only for package liwi-subscribe-store





## [7.2.1](https://github.com/liwijs/liwi/compare/v7.2.0...v7.2.1) (2020-08-08)


### Bug Fixes

* params type ([bf54f7b](https://github.com/liwijs/liwi/commit/bf54f7b))





# [7.0.0](https://github.com/liwijs/liwi/compare/v0.18.8...v7.0.0) (2020-08-08)


### Bug Fixes

* fixes ([482c388](https://github.com/liwijs/liwi/commit/482c388))
* improve ServiceResource definitions ([92a1c3b](https://github.com/liwijs/liwi/commit/92a1c3b))
* subscribe-store param createQuery ([74f4fd7](https://github.com/liwijs/liwi/commit/74f4fd7))


### Features

* add criteria un findByKey and deleteByKey ([2adfaba](https://github.com/liwijs/liwi/commit/2adfaba))
* add optional critieria in partialUpdateByKey ([6bd5578](https://github.com/liwijs/liwi/commit/6bd5578))
* add transformer ([76861ae](https://github.com/liwijs/liwi/commit/76861ae))
* add transformer in createQuery ([1826413](https://github.com/liwijs/liwi/commit/1826413))
* big refactor ([#5](https://github.com/liwijs/liwi/issues/5)) ([a4629c4](https://github.com/liwijs/liwi/commit/a4629c4))
* drop node 8 ([2fb6528](https://github.com/liwijs/liwi/commit/2fb6528))
* update deps and improve typescript dev ([b42eefb](https://github.com/liwijs/liwi/commit/b42eefb))
* **liwi-subscribe-store:** implement deleteMany ([a7cb28e](https://github.com/liwijs/liwi/commit/a7cb28e))
* **liwi-subscribe-store:** implement partialUpdateMany ([b15b003](https://github.com/liwijs/liwi/commit/b15b003))
* liwi-subscribe-store ([53b18a3](https://github.com/liwijs/liwi/commit/53b18a3))
* resource operations ([9ddd3b7](https://github.com/liwijs/liwi/commit/9ddd3b7))


### BREAKING CHANGES

* drop node 8
* added Transformer, query model is now value in query description





# [2.5.0](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@2.4.0...liwi-subscribe-store@2.5.0) (2019-10-12)


### Features

* add criteria un findByKey and deleteByKey ([2adfaba](https://github.com/liwijs/liwi/commit/2adfaba))





# [2.4.0](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@2.3.0...liwi-subscribe-store@2.4.0) (2019-09-13)


### Features

* **liwi-subscribe-store:** implement deleteMany ([a7cb28e](https://github.com/liwijs/liwi/commit/a7cb28e))





# [2.3.0](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@2.2.2...liwi-subscribe-store@2.3.0) (2019-09-13)


### Features

* **liwi-subscribe-store:** implement partialUpdateMany ([b15b003](https://github.com/liwijs/liwi/commit/b15b003))





## [2.2.2](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@2.2.1...liwi-subscribe-store@2.2.2) (2019-09-08)


### Bug Fixes

* improve ServiceResource definitions ([92a1c3b](https://github.com/liwijs/liwi/commit/92a1c3b))





## [2.2.1](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@2.2.0...liwi-subscribe-store@2.2.1) (2019-05-05)

**Note:** Version bump only for package liwi-subscribe-store





# [2.2.0](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@2.1.0...liwi-subscribe-store@2.2.0) (2019-04-19)


### Features

* add optional critieria in partialUpdateByKey ([6bd5578](https://github.com/liwijs/liwi/commit/6bd5578))





# [2.1.0](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@2.0.0...liwi-subscribe-store@2.1.0) (2019-02-17)


### Features

* add transformer in createQuery ([1826413](https://github.com/liwijs/liwi/commit/1826413))





# [2.0.0](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@1.1.3...liwi-subscribe-store@2.0.0) (2019-02-17)


### Features

* add transformer ([76861ae](https://github.com/liwijs/liwi/commit/76861ae))


### BREAKING CHANGES

* added Transformer, query model is now value in query description





## [1.1.3](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@1.1.2...liwi-subscribe-store@1.1.3) (2019-02-16)

**Note:** Version bump only for package liwi-subscribe-store





## [1.1.2](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@1.1.1...liwi-subscribe-store@1.1.2) (2019-02-11)

**Note:** Version bump only for package liwi-subscribe-store





## [1.1.1](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@1.1.0...liwi-subscribe-store@1.1.1) (2019-02-09)

**Note:** Version bump only for package liwi-subscribe-store





# [1.1.0](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@1.0.2...liwi-subscribe-store@1.1.0) (2019-02-09)


### Bug Fixes

* subscribe-store param createQuery ([74f4fd7](https://github.com/liwijs/liwi/commit/74f4fd7))


### Features

* resource operations ([9ddd3b7](https://github.com/liwijs/liwi/commit/9ddd3b7))





## [1.0.2](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@1.0.1...liwi-subscribe-store@1.0.2) (2019-02-05)

**Note:** Version bump only for package liwi-subscribe-store





## [1.0.1](https://github.com/liwijs/liwi/compare/liwi-subscribe-store@1.0.0...liwi-subscribe-store@1.0.1) (2019-02-04)

**Note:** Version bump only for package liwi-subscribe-store





# 1.0.0 (2019-01-20)


### Bug Fixes

* fixes ([482c388](https://github.com/liwijs/liwi/commit/482c388))


### Features

* liwi-subscribe-store ([53b18a3](https://github.com/liwijs/liwi/commit/53b18a3))





# [2.1.0](https://github.com/liwijs/liwi/compare/liwi-store@2.0.0...liwi-store@2.1.0) (2018-11-23)


### Features

* add and export mongo types ([aec6dba](https://github.com/liwijs/liwi/commit/aec6dba))





<a name="2.0.0"></a>
# [2.0.0](https://github.com/liwijs/liwi/compare/liwi-store@1.0.0...liwi-store@2.0.0) (2018-08-26)


### Code Refactoring

* typescript ([5ec81a1](https://github.com/liwijs/liwi/commit/5ec81a1))


### BREAKING CHANGES

* major rewrite in typescript





<a name="1.0.0"></a>
# 1.0.0 (2018-03-30)


### Code Refactoring

* use lerna ([88b2a3c](https://github.com/liwijs/liwi/commit/88b2a3c))


### BREAKING CHANGES

* liwi package splitted
