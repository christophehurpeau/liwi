<h1 align="center">
  liwi-resources-websocket-server
</h1>

<p align="center">
  liwi resources server implementation for websocket
</p>

<p align="center">
  <a href="https://npmjs.org/package/liwi-resources-websocket-server"><img src="https://img.shields.io/npm/v/liwi-resources-websocket-server.svg?style=flat-square" alt="npm version"></a>
  <a href="https://npmjs.org/package/liwi-resources-websocket-server"><img src="https://img.shields.io/npm/dw/liwi-resources-websocket-server.svg?style=flat-square" alt="npm downloads"></a>
  <a href="https://npmjs.org/package/liwi-resources-websocket-server"><img src="https://img.shields.io/node/v/liwi-resources-websocket-server.svg?style=flat-square" alt="node version"></a>
  <a href="https://npmjs.org/package/liwi-resources-websocket-server"><img src="https://img.shields.io/npm/types/liwi-resources-websocket-server.svg?style=flat-square" alt="types"></a>
</p>

## About

Exposes a [`ResourcesServerService`](../liwi-resources-server) over websockets ([ws](https://github.com/websockets/ws)), for [`liwi-resources-websocket-client`](../liwi-resources-websocket-client). Each connection gets its own message handler, authenticated user and set of subscriptions.

## Install

```bash
npm install --save liwi-resources-websocket-server
```

## Usage

```ts
import http from "node:http";
import { createWsServer } from "liwi-resources-websocket-server";
import { resourcesServerService } from "./resources/index.ts";

const server = http.createServer(app);

const wss = createWsServer(
  server,
  "/ws",
  resourcesServerService,
  (request) => getUserFromCookies(request), // sync, async, or null
);

const cleanup = (): void => {
  server.close();
  wss.close();
};
process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);
```

## API

### `createWsServer(server, path, resourcesServerService, getAuthenticatedUser, options?)`

- `server` — the `http.Server` to attach to; upgrades on other paths are left to the other `upgrade` listeners, so it coexists with other websocket servers, and get a 404 when there is none.
- `path` — exact request path handled (e.g. `/ws`).
- `resourcesServerService` — the registered resources.
- `getAuthenticatedUser(request)` — returns the user (or a promise, or `null`) for the upgrade request; it is passed to every query and operation as `loggedInUser`. It resolves before the handshake completes. If it throws, the user is `null`.
- `options.requireAuthenticatedUser` — answers 401 to the upgrade when there is no user. Default `false`: anonymous connections are accepted, and each resource checks `loggedInUser`. Enable it when no resource is public.
- `options.maxPayload` — largest accepted message in bytes; a larger one closes the connection. Default: 100 MiB, the default of `ws`. Set it to the largest message your clients send.
- `options.maxSubscriptions` — subscriptions a connection can have open at once. One more is refused with `TOO_MANY_SUBSCRIPTIONS`. Unlimited by default.
- `options.rateLimit` — `{ maxMessages, intervalMs }`: requests a connection can send at once, and per interval on average. One more is not run and is answered `TOO_MANY_REQUESTS`. Unlimited by default. A client opens all its subscriptions again when it reconnects, so `maxMessages` must cover them. The limit is per connection: limit the connections themselves in front of the server.
- `options.maxBufferedAmount` — bytes waiting for a client which reads slower than it is sent to. Past it the connection is terminated, so that it does not fill the memory of the server; the client reconnects and fetches the current state. Unlimited by default. Set it well above your largest result.

The limits are off by default, since the right values depend on the app. For a server open to the internet, start from:

```ts
createWsServer(server, "/ws", resourcesServerService, getAuthenticatedUser, {
  maxPayload: 1024 * 1024,
  maxSubscriptions: 100,
  rateLimit: { maxMessages: 200, intervalMs: 10_000 },
  maxBufferedAmount: 16 * 1024 * 1024,
});
```

Returns `{ wss, close, closeUserConnections }`.

- `close()` shuts the server down, terminates open clients, removes the `upgrade` listener and clears the ping interval.
- `closeUserConnections(isConcernedUser)` terminates the connections whose user, as resolved by `getAuthenticatedUser`, matches the predicate. Connections still authenticating are included; anonymous ones never match.

```ts
await revokeSessions(userId);
wss.closeUserConnections((user) => user.id === userId);
```

Revoke first: clients reconnect on their own, and only `getAuthenticatedUser` can then refuse them (with `requireAuthenticatedUser`) or treat them as anonymous. Only the connections of the current process are closed: with several instances, call it on each. An operation already running is not interrupted, and its ack is lost.

## Behaviour

- On connection, the server sends `connection-ack`; that is what flips the client to the `connected` state.
- Messages are `extended-json`-encoded tuples `[type, id, payload]`; responses are `[type, id, error, result]` with `type` `"ack"` or `"subscription"`. Binary frames, messages that are not valid JSON and messages whose id is neither a positive number nor `null` are ignored.
- Every message with an id is acked, with either the result or an error.
- `ResourcesServerError` is forwarded with its `code` and `message`. Any other error is logged and sent as `{ code: "INTERNAL_SERVER_ERROR", message: "Internal Server Error" }`, so internals never leak to clients.
- Subscriptions are allowed on this transport. Closing the socket stops every subscription it opened and runs the matching `unsubscribed` hooks.
- Dead connections are detected with a ping every 60s; clients that miss a pong are terminated (and, if they support it, reconnect).
- Logging goes through `nightingale-logger` under `liwi:resources-websocket-server`.
