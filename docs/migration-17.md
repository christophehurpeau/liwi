# Migrating from liwi 16 to 17

Most apps have three things to do:

1. [Decide what happens when mongo is unreachable at startup](#a-failed-mongo-connection-no-longer-exits-the-process): the process no longer exits.
2. [Handle `null` in components showing a single item](#a-deleted-single-item-is-now-null).
3. [Review the websocket client options you pass](#the-websocket-client-now-applies-its-timeouts): `timeout` and `inactivityTimeout` were ignored, they now apply.

Clients and servers of versions 16 and 17 work together, so they can be deployed in any order.

## Breaking changes

### A failed mongo connection no longer exits the process

`MongoConnection` called `process.exit(1)` when its first connection failed. It now logs the error, rejects the operations waiting for the connection, and tries again at the next operation.

If you rely on the exit, for instance to have your orchestrator restart the app, exit yourself before starting anything else:

```ts
const connection = new MongoConnection({ database: "app" });
await connection.getConnection().catch(() => process.exit(1)); // already logged
server.listen(port);
```

Awaiting without the `catch` is not enough when something listens to `uncaughtException`, as `nightingale-app-console` and most error reporters do: the rejection is only logged, and the process ends with the exit code `0`, or stays alive without listening. The same goes for scripts: check that they still fail without mongo.

Without it, the app starts and its requests fail until mongo is back.

These members are removed:

| Removed                                 | Instead                                             |
| --------------------------------------- | --------------------------------------------------- |
| `connection.connect()`                  | nothing: the constructor connects                   |
| `connection.connectionFailed`           | `getConnection()`, which rejects                    |
| `connection._connection`, `_connecting` | `getConnection()`, which resolves the `MongoClient` |

### A deleted single item is now `null`

With `useResource(..., { subscribe: true })` on a query of a single item, the component kept showing the item after it was deleted, or after it stopped matching the criteria. `data` is now `null`, as it already was when the item did not exist at load.

TypeScript does not report it when the query is typed without `null`. Type it with, then handle it:

```diff
 queries: {
-  queryTask: ServiceQuery<Task, { id: string }>;
+  queryTask: ServiceQuery<Task | null, { id: string }>;
 };
```

```diff
 if (task.initialLoading) return null;
 if (task.initialError) return <p>Error</p>;
+if (task.data === null) return <p>This task no longer exists</p>;
 return <h1>{task.data.label}</h1>;
```

### The websocket client now applies its timeouts

`timeout` and `inactivityTimeout` were accepted and ignored. Check the values you pass, or remove them to get the defaults:

| Option              | Default | Effect                                                                                          |
| ------------------- | ------- | ----------------------------------------------------------------------------------------------- |
| `timeout`           | 20 s    | A connection the server has not accepted, or a ping it has not answered, is dropped and retried |
| `inactivityTimeout` | 30 s    | A ping is sent after this long without a message                                                |

`0` disables either, which is the behaviour of version 16. Raise `timeout` if `getAuthenticatedUser` can take longer than 20 s.

When `reconnectionAttempts` is set and reached, the state is now `closed` instead of staying `connecting`: open subscriptions end, and `connect()` starts again. `onConnectionFailure` then receives `willReconnect: false`.

### Unknown resources and queries have their own error code

| Requested        | Version 16              | Version 17           |
| ---------------- | ----------------------- | -------------------- |
| Unknown resource | `INTERNAL_SERVER_ERROR` | `RESOURCE_NOT_FOUND` |
| Unknown query    | `INTERNAL_SERVER_ERROR` | `QUERY_NOT_FOUND`    |

Over HTTP, their status is 400 instead of 500.

### Custom connections and stores

Only if you implement `liwi-store` yourself, or fake it in tests:

- `SubscribeStore` calls `isInTransaction()` and `afterCommit()` on the connection of the store it wraps. A class extending `AbstractConnection` inherits them. A fake store needs a `connection` having them.
- `partialUpdateByKeyWithInfo` may receive an `expectedVersion` option. Ignoring it is fine if your store has no versions.

## Behaviour changes to know about

Nothing to change in most apps.

- **Sorted lists.** `react-liwi` sorts a list again when an update changes a sort field. The sort fields must be in the items: add them to `fields` and to the `transformer` if they are not.
- **Limited lists.** With `limit` or `skip`, an update moving a displayed document in the order fetches the list again, when other documents are out of the page. This is a `find` and a `count` per open subscription of the query: expect more reads on a list sorted by a field written often, such as `updated`.
- **Bulk writes.** While something is subscribed, `partialUpdateMany` and `deleteMany` write up to 20 documents at once instead of one. The order of the documents in the emitted change is no longer the one of the collection. After a failure, the writes already started complete.
- **Logs.** An operation rejecting with an unexpected error is now logged as `do` by `liwi-resources-server`, as queries were. Over HTTP it was not logged at all; over websockets it is now logged twice. Adjust alerts counting these logs.
- **Params changed in a hidden tab** are applied when it becomes visible again, and `queryInfo` and `totalPages` follow the current params.

## New features to adopt

All are optional. The first two protect a server open to the internet, and are worth doing during the migration.

### 1. Validate params

A client can send anything, whatever the types say. Without validation, `{ "owner": { "$ne": null } }` sent as a string param reaches your mongo criteria as an operator. Use any library implementing [Standard Schema](https://standardschema.dev):

```ts
import { z } from "zod";

export const tasksService: ServiceResource<TasksService> = {
  paramsSchemas: {
    queries: { queryTask: z.object({ id: z.string() }) },
    operations: {
      rename: z.object({ id: z.string(), label: z.string().max(1000) }),
    },
  },
  queries: {/* unchanged */},
  operations: {/* unchanged */},
};
```

Refused params are answered `INVALID_PARAMS`. By default zod strips unknown keys: a param missing from the schema no longer reaches the query. See [`paramsSchemas`](../packages/liwi-resources-server#paramsschemas).

### 2. Limit websocket connections

The limits are off by default. Start from these and adjust:

```ts
createWsServer(server, "/ws", resourcesServerService, getAuthenticatedUser, {
  maxPayload: 1024 * 1024,
  maxSubscriptions: 100,
  rateLimit: { maxMessages: 200, intervalMs: 10_000 },
  maxBufferedAmount: 16 * 1024 * 1024,
});
```

`maxMessages` must exceed the number of subscriptions a client has open: it sends them all again when it reconnects. See the [options](../packages/liwi-resources-websocket-server#api).

### 3. Connect with a uri

If you created a `MongoClient` only to use a connection string or driver options:

```diff
-const client = new MongoClient("mongodb+srv://user:password@host/app", {
-  maxPoolSize: 20,
-});
-const connection = new MongoConnection({ client });
+const connection = new MongoConnection({
+  uri: "mongodb+srv://user:password@host/app",
+  options: { maxPoolSize: 20 },
+});
```

The uri must contain the database.

### 4. Transactions

They require a replica set. For a standalone mongod, one member is enough: start it with `--replSet rs0`, run `rs.initiate()` once in `mongosh`, and add `?replicaSet=rs0` to the uri.

```ts
await connection.withTransaction(async () => {
  const task = await tasksStore.partialUpdateByKey(id, {
    $set: { archived: true },
  });
  await archivesStore.insertOne({ taskId: task._id });
});
```

If you already pass sessions through `store.collection`, use the session the callback receives, or the store methods, which join the transaction by themselves. The callback may run several times: move emails and HTTP calls to `connection.afterCommit(callback)`. See [transactions](../packages/liwi-mongo#transactions).

### 5. Refuse concurrent edits

Extend `VersionedModel` and declare the store as versioned:

```ts
interface Article extends MongoBaseModel, VersionedModel {
  title: string;
}

const articlesStore = new MongoStore<Article>(connection, "articles", {
  versioned: true,
});
```

- No data migration: a stored document gets `_version: 1` at its next write. Until then its `_version` is missing, although its type says otherwise.
- Deploy it to **every** process writing the collection at the same time. A process without `versioned` does not increment `_version`, so its writes go unnoticed.
- `replaceOne` and `replaceSeveral` check the version from then on: handle `VersionConflictError` where you call them. Partial updates only check it with `expectedVersion`.

See [concurrent writes](../packages/liwi-mongo#concurrent-writes).

### 6. Also new

- [`insertMany`](../packages/liwi-mongo#writes-and-their-cost) replaces a loop of `insertOne`: one command, and one change for subscriptions.
- [`observer`](../packages/liwi-resources-server#observer) on `ResourcesServerService` reports durations, errors and open subscriptions to your metrics.
- [`ackTimeout`](../packages/liwi-resources-websocket-client#options) rejects a query or an operation the server does not answer in time.
