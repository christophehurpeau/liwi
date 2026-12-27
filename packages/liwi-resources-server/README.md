<h1 align="center">
  liwi-resources-server
</h1>

<p align="center">
  resources server for liwi
</p>

<p align="center">
  <a href="https://npmjs.org/package/liwi-resources-server"><img src="https://img.shields.io/npm/v/liwi-resources-server.svg?style=flat-square" alt="npm version"></a>
  <a href="https://npmjs.org/package/liwi-resources-server"><img src="https://img.shields.io/npm/dw/liwi-resources-server.svg?style=flat-square" alt="npm downloads"></a>
  <a href="https://npmjs.org/package/liwi-resources-server"><img src="https://img.shields.io/node/v/liwi-resources-server.svg?style=flat-square" alt="node version"></a>
  <a href="https://npmjs.org/package/liwi-resources-server"><img src="https://img.shields.io/npm/types/liwi-resources-server.svg?style=flat-square" alt="types"></a>
</p>

## About

Server side of the liwi resources layer: you register resources (queries and operations backed by a store) and it produces the message handler a transport feeds client messages into.

Transports on top of it: [`liwi-resources-websocket-server`](../liwi-resources-websocket-server) (network) and [`liwi-resources-direct-client`](../liwi-resources-direct-client) (in-process).

## Install

```bash
npm install --save liwi-resources-server
```

## Usage

Implement the service interface shared with the client, backed by a store:

```ts
import type { ServiceResource } from "liwi-resources-server";
import type { TasksService } from "@todo-example/modules";
import { tasksStore } from "../stores/tasksStores.ts";

export const tasksService: ServiceResource<TasksService> = {
  queries: {
    queryAll: ({ completed, limit, page }) => {
      const securedLimit = Math.min(200, limit);
      return tasksStore.createQueryCollection({
        criteria: completed == null ? {} : { completed },
        sort: { created: 1 },
        limit: securedLimit,
        skip: (page - 1) * securedLimit,
      });
    },
  },
  operations: {
    create: ({ task }) => tasksStore.insertOne(task),
    clearCompleted: () => tasksStore.deleteMany({ completed: true }),
  },
};
```

Register it:

```ts
import { ResourcesServerService } from "liwi-resources-server";
import type { ServiceResource } from "liwi-resources-server";

export const resourcesServerService = new ResourcesServerService({
  serviceResources: new Map<string, ServiceResource<any, any>>([
    ["tasks", tasksService],
  ]),
});
```

Then hand it to a transport — with websockets:

```ts
import { createWsServer } from "liwi-resources-websocket-server";

createWsServer(httpServer, "/ws", resourcesServerService, getAuthenticatedUser);
```

## API

### `ServiceResource<ClientService, LoggedInUser>`

Server-side counterpart of the client `ServiceInterface`. Each query and operation receives the client params plus the authenticated user:

```ts
queries: { [key]: (params, loggedInUser) => Query | Promise<Query> }
operations: { [key]: (params, loggedInUser) => Promise<Result> }
subscribeHooks?: { [queryKey]: { subscribed(user, params), unsubscribed(user, params) } }
```

Query implementations may be async, and return a query built by the store (`createQueryCollection` / `createQuerySingleItem`). Query keys must start with `query`; other keys are rejected.

`subscribeHooks` are called when a client opens and closes a subscription for that query — useful for presence, metrics, or waking external sources. `unsubscribed` also runs when the connection closes.

#### `paramsSchemas`

Params come from the client, which can send anything whatever the types say: `{ owner: { $ne: null } }` where a string is expected becomes a mongo operator in a criteria. Give each query and operation taking params a schema, from any library implementing [Standard Schema](https://standardschema.dev) (zod, valibot, arktype...):

```ts
import { z } from "zod";

export const tasksService: ServiceResource<TasksService> = {
  paramsSchemas: {
    queries: {
      queryAll: z.object({
        completed: z.boolean().optional(),
        limit: z.int().positive().max(200),
        page: z.int().positive(),
      }),
    },
    operations: {
      create: z.object({
        task: z.object({ completed: z.boolean(), label: z.string() }),
      }),
    },
  },
  queries: {/* ... */},
  operations: {/* ... */},
};
```

The query, its subscribe hooks or the operation receive the output of the schema, so defaults, coercions and stripped keys apply. Params it refuses are answered `INVALID_PARAMS`, with the path and message of each issue. A query or operation without a schema receives the params as sent.

### `ResourcesServerService`

```ts
new ResourcesServerService({ serviceResources: Map<string, ServiceResource>, observer?: ResourcesServerObserver });
service.addResource(key, resource);
service.getServiceResource(key); // throws RESOURCE_NOT_FOUND on unknown key
```

#### `observer`

Told what the clients do, whatever the transport, for metrics and traces:

```ts
const resourcesServerService = new ResourcesServerService({
  serviceResources,
  observer: {
    onRequest: ({ type, resourceName, key, durationMs, error }) => {
      const status = error === undefined ? "ok" : "error";
      requestDuration.observe({ type, resourceName, key, status }, durationMs);
    },
    onSubscriptionOpened: ({ resourceName, key }) => {
      openSubscriptions.inc({ resourceName, key });
    },
    onSubscriptionClosed: ({ resourceName, key }) => {
      openSubscriptions.dec({ resourceName, key });
    },
    onSubscriptionError: ({ resourceName, key, error }) => {
      reportError(error, { resourceName, key });
    },
  },
});
```

- `onRequest`: every query fetched or subscribed to and every operation, once settled. `error` is what was thrown, a `ResourcesServerError` for an expected refusal. `resourceName` and `key` are `undefined` when they do not exist, so a client can not create metric labels.
- `onSubscriptionOpened` / `onSubscriptionClosed`: the second is called once per first, also when the connection closes.
- `onSubscriptionError`: an open subscription failed to compute a change.

Params, results and users are not passed. An observer which throws is logged, and does not fail the request. Requests refused by the transport itself (rate limit, invalid message) are not reported.

### `createMessageHandler(resourcesServerService, authenticatedUser, allowSubscriptions, options?)`

Returns `{ messageHandler, close }` for one client connection.

- `messageHandler(message, subscriptionCallback)` handles a `ToServerMessage` and resolves the value to ack. `subscriptionCallback(subscriptionId, error, result)` is called for every subscription push.
- `allowSubscriptions: false` rejects `subscribe` / `fetchAndSubscribe` (used by the direct client).
- `options.maxSubscriptions` refuses more subscriptions open at once with `TOO_MANY_SUBSCRIPTIONS`. Unlimited by default.
- `close()` stops every subscription opened by that connection and runs the matching `unsubscribed` hooks. A subscription whose query is still being created is refused. Always call it when the connection ends.

Transports own encoding, ids and auth; this handler is transport-agnostic.

### Store relay

`createStoreRelayResource({ stores, authorize, heartbeatIntervalMs })` exposes the writes of this process to another one, which applies them to its own subscribe stores with [`connectStoreRelay`](../liwi-resources-client#store-relay). Use it when two processes write the same collections and only one serves the subscriptions:

```ts
import { createStoreRelayResource } from "liwi-resources-server";
import { createWsServer } from "liwi-resources-websocket-server";

const relayService = new ResourcesServerService({
  serviceResources: new Map([
    [
      "storeRelay",
      createStoreRelayResource({
        stores: { tasks: tasksStore, users: usersStore },
        authorize: (user) => user === "relay",
      }),
    ],
  ]),
});

// on a listener the other process alone can reach
createWsServer(internalServer, "/relay", relayService, (request) =>
  request.headers.authorization === `Bearer ${secret}` ? "relay" : null,
);
```

- `stores`: subscribe stores (anything with `subscribeChangedKeys`), by name. The consumer uses the same names.
- `authorize(loggedInUser)`: the resources server accepts unauthenticated connections, so the relay checks who reads it; a refusal throws `ResourcesServerError("FORBIDDEN")`.
- `heartbeatIntervalMs` (default 15 s): an empty batch is sent this often, so the consumer can tell a quiet producer from a dead one by its `lastMessageAt`.

Its query, `queryChanges`, sends an empty `initial` once it listens, then an `inserted` change per flush whose result is the list of `{ store, keys }` written since the previous one (deduplicated, flushed once per macrotask). Each key is `JSON.stringify`-ed, so that `extended-json` does not revive a date-like string key as a `Date`.

Only keys are sent: the consumer re-reads the documents. Subscribing makes every write to `stores` read its `prev`, like any [`SubscribeStore`](../liwi-subscribe-store#without-listeners) listener: a partial update costs two round trips instead of one, `partialUpdateMany` and `deleteMany` one plus two per document.

Writes made while the consumer is disconnected are not replayed: it resyncs on reconnection. One producer per consumer: several instances on either side need a broker.

### Errors

```ts
import { ResourcesServerError } from "liwi-resources-server";

throw new ResourcesServerError("TASK_NOT_FOUND", "Invalid task");
```

`ResourcesServerError` reaches the client with its `code` and `message`. The server itself uses `RESOURCE_NOT_FOUND`, `QUERY_NOT_FOUND`, `OPERATION_NOT_FOUND` and `INVALID_PARAMS`. Any other error is logged (`nightingale-logger`) and returned as `INTERNAL_SERVER_ERROR`; payloads are redacted from logs when `NODE_ENV=production`.
