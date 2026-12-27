import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import type { IncomingMessage, Server } from "node:http";
import { connect } from "node:net";
import type { AddressInfo, Socket } from "node:net";
import {
  after,
  afterEach,
  before,
  beforeEach,
  describe,
  test,
} from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { ResourcesServerService } from "liwi-resources-server";
import type { ServiceResource } from "liwi-resources-server";
import { WebSocket } from "ws";
import type {
  CreateWsServerOptions,
  ResourcesWebsocketServer,
} from "./index.ts";
import { createWsServer } from "./index.ts";

type SubscribeCallback = (error: Error | null, result: unknown) => void;

const ping = '["do",1,{"resourceName":"posts","operationKey":"ping"}]';
const pingAck = '["ack",1,null,"pong"]';

interface DeferredUser {
  promise: Promise<string>;
  resolve: (user: string) => void;
}

const createDeferredUser = (): DeferredUser => {
  let resolve!: DeferredUser["resolve"];
  const promise = new Promise<string>((_resolve) => {
    resolve = _resolve;
  });
  return { promise, resolve };
};

describe("createWsServer", () => {
  // the test runner only warns about the errors thrown from a socket callback
  let uncaughtErrors: unknown[] = [];
  const recordUncaughtError = (error: unknown): void => {
    uncaughtErrors.push(error);
  };
  let httpServer: Server;
  let wsServer: ResourcesWebsocketServer<string>;
  let port: number;
  let emitToSubscriber: SubscribeCallback | undefined;
  let subscriptionStops = { count: 0 };
  const clients: WebSocket[] = [];
  const sockets: Socket[] = [];

  const resource = {
    queries: {
      queryAll: () => ({
        subscribe: (callback: SubscribeCallback) => {
          emitToSubscriber = callback;
          // a client terminated after a test may still be closing in the next one
          const stops = subscriptionStops;
          return Object.assign(Promise.resolve(), {
            stop: () => {
              stops.count++;
            },
          });
        },
      }),
    },
    operations: { ping: () => "pong" },
  } as unknown as ServiceResource<any, any>;

  const start = (
    getAuthenticatedUser: (
      request: IncomingMessage,
    ) => Promise<string | null> | string | null = () => "user",
    options?: CreateWsServerOptions,
  ): void => {
    wsServer = createWsServer(
      httpServer,
      "/ws",
      new ResourcesServerService({
        serviceResources: new Map([["posts", resource]]),
      }),
      getAuthenticatedUser,
      options,
    );
  };

  const createClient = (user?: string): WebSocket => {
    const client = new WebSocket(`ws://127.0.0.1:${port}/ws`, {
      headers: user === undefined ? {} : { "x-user": user },
    });
    clients.push(client);
    return client;
  };

  const connectClient = async (user?: string): Promise<WebSocket> => {
    const client = createClient(user);
    const [message] = await once(client, "message");
    assert.equal(String(message), "connection-ack");
    return client;
  };

  const request = async (
    client: WebSocket,
    message: string,
  ): Promise<string> => {
    const answer = once(client, "message");
    client.send(message);
    const [data] = await answer;
    return String(data);
  };

  const sendRawUpgrade = (path: string): Socket => {
    const socket = connect(port, "127.0.0.1");
    sockets.push(socket);
    socket.on("error", () => {});
    socket.write(
      [
        `GET ${path} HTTP/1.1`,
        "Host: localhost",
        "Connection: Upgrade",
        "Upgrade: websocket",
        "Sec-WebSocket-Version: 13",
        "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==",
        "\r\n",
      ].join("\r\n"),
    );
    return socket;
  };

  before(() => {
    process.on("uncaughtException", recordUncaughtError);
    process.on("unhandledRejection", recordUncaughtError);
  });

  after(() => {
    process.off("uncaughtException", recordUncaughtError);
    process.off("unhandledRejection", recordUncaughtError);
  });

  beforeEach(async () => {
    uncaughtErrors = [];
    emitToSubscriber = undefined;
    subscriptionStops = { count: 0 };
    httpServer = createServer();
    httpServer.listen(0, "127.0.0.1");
    await once(httpServer, "listening");
    ({ port } = httpServer.address() as AddressInfo);
  });

  afterEach(async () => {
    clients.splice(0).forEach((client) => {
      client.terminate();
    });
    sockets.splice(0).forEach((socket) => {
      socket.destroy();
    });
    wsServer.close();
    httpServer.close();
    await once(httpServer, "close");
    assert.deepEqual(uncaughtErrors, []);
  });

  for (const message of [
    "x",
    "null",
    "{}",
    '["x"]',
    '["x",null,{}]',
    '["x",0,{}]',
    '["x","",{}]',
    '["x",{},{}]',
    '["subscribe:close",null]',
  ]) {
    test(`survives the malformed message ${message}`, async () => {
      start();
      const client = await connectClient();

      client.send(message);

      assert.equal(await request(client, ping), pingAck);
    });
  }

  test("refuses a falsy subscriptionId", async () => {
    start();
    const client = await connectClient();

    const answer = await request(
      client,
      '["subscribe",1,{"resourceName":"posts","key":"queryAll","subscriptionId":0}]',
    );

    assert.match(answer, /INVALID_SUBSCRIPTION_ID/);
    assert.equal(emitToSubscriber, undefined);
  });

  test("a result that cannot be sent does not throw into the query", async () => {
    start();
    const client = await connectClient();
    await request(
      client,
      '["subscribe",1,{"resourceName":"posts","key":"queryAll","subscriptionId":1}]',
    );

    assert.doesNotThrow(() => {
      emitToSubscriber!(null, 1n);
    });
    assert.equal(await request(client, ping), pingAck);
  });

  test("survives an invalid frame sent during the authentication", async () => {
    const authentication = createDeferredUser();
    start(() => authentication.promise);
    const socket = sendRawUpgrade("/ws");
    await once(httpServer, "upgrade");
    const unmaskedTextFrame = Buffer.from([0x81, 0x01, 0x78]);
    socket.write(unmaskedTextFrame);
    await delay(20);

    authentication.resolve("user");
    socket.resume();
    await once(socket, "close");

    assert.equal(await request(await connectClient(), ping), pingAck);
  });

  test("emits no closed socket when the client leaves during the authentication", async () => {
    const authentication = createDeferredUser();
    start(() => authentication.promise);
    const openStates: boolean[] = [];
    wsServer.wss.on("connection", (ws) => {
      openStates.push(ws.readyState === WebSocket.OPEN);
    });
    const socket = sendRawUpgrade("/ws");
    await once(httpServer, "upgrade");
    socket.resetAndDestroy();
    await delay(20);

    authentication.resolve("user");
    await connectClient();

    assert.deepEqual(openStates, [true]);
  });

  test("accepts an anonymous client by default, even when getAuthenticatedUser throws", async () => {
    start(() => {
      throw new Error("Invalid cookie");
    });

    assert.equal(await request(await connectClient(), ping), pingAck);
  });

  test("requireAuthenticatedUser answers 401 without a user", async () => {
    start(() => null, { requireAuthenticatedUser: true });

    const [error] = await once(createClient(), "error");

    assert.match(String(error), /Unexpected server response: 401/);
  });

  test("requireAuthenticatedUser accepts a user", async () => {
    start(() => "user", { requireAuthenticatedUser: true });

    assert.equal(await request(await connectClient(), ping), pingAck);
  });

  const getUserFromHeader = (upgradeRequest: IncomingMessage): string | null =>
    (upgradeRequest.headers["x-user"] as string | undefined) ?? null;

  test("closeUserConnections closes every connection of the user, and only those", async () => {
    start(getUserFromHeader);
    const aliceClients = [
      await connectClient("alice"),
      await connectClient("alice"),
    ];
    const bobClient = await connectClient("bob");
    const anonymousClient = await connectClient();
    await request(
      aliceClients[0]!,
      '["subscribe",1,{"resourceName":"posts","key":"queryAll","subscriptionId":1}]',
    );
    const aliceCloses = aliceClients.map((client) => once(client, "close"));
    const testedUsers: string[] = [];

    wsServer.closeUserConnections((user) => {
      testedUsers.push(user);
      return user === "alice";
    });

    await Promise.all(aliceCloses);
    assert.deepEqual(testedUsers, ["alice", "alice", "bob"]);
    assert.equal(subscriptionStops.count, 1);
    assert.equal(await request(bobClient, ping), pingAck);
    assert.equal(await request(anonymousClient, ping), pingAck);
  });

  test("closeUserConnections lets the user connect again", async () => {
    start(getUserFromHeader);
    const client = await connectClient("alice");
    const closed = once(client, "close");
    wsServer.closeUserConnections((user) => user === "alice");
    await closed;

    assert.equal(await request(await connectClient("alice"), ping), pingAck);
  });

  const isAliceAcceptedWhenClosing = async (
    closedUser: string,
  ): Promise<boolean> => {
    const authentication = createDeferredUser();
    start(() => authentication.promise);
    const client = createClient();
    const accepted = once(client, "open").then(
      () => true,
      () => false,
    );
    await once(httpServer, "upgrade");

    wsServer.closeUserConnections((user) => user === closedUser);
    authentication.resolve("alice");

    return accepted;
  };

  test("closeUserConnections refuses a connection of the user still authenticating", async () => {
    assert.equal(await isAliceAcceptedWhenClosing("alice"), false);
  });

  test("closeUserConnections accepts a connection of another user still authenticating", async () => {
    assert.equal(await isAliceAcceptedWhenClosing("bob"), true);
  });

  test("maxPayload closes a connection sending a larger message", async () => {
    start(() => "user", { maxPayload: 100 });
    const client = await connectClient();

    client.send("x".repeat(101));

    const [code] = await once(client, "close");
    assert.equal(code, 1009);
  });

  test("maxSubscriptions refuses one more subscription", async () => {
    start(() => "user", { maxSubscriptions: 1 });
    const client = await connectClient();
    const subscribe = (id: number): Promise<string> =>
      request(
        client,
        `["subscribe",${id},{"resourceName":"posts","key":"queryAll","subscriptionId":${id}}]`,
      );

    assert.doesNotMatch(await subscribe(1), /TOO_MANY_SUBSCRIPTIONS/);
    assert.match(await subscribe(2), /TOO_MANY_SUBSCRIPTIONS/);
  });

  test("rateLimit refuses a request too many, but not subscribe:close", async () => {
    start(() => "user", { rateLimit: { maxMessages: 2, intervalMs: 60_000 } });
    const client = await connectClient();
    await request(
      client,
      '["subscribe",1,{"resourceName":"posts","key":"queryAll","subscriptionId":1}]',
    );
    assert.equal(await request(client, ping), pingAck);

    assert.match(await request(client, ping), /TOO_MANY_REQUESTS/);
    await request(client, '["subscribe:close",3,{"subscriptionId":1}]');
    assert.equal(subscriptionStops.count, 1);

    // each connection has its own limit
    assert.equal(await request(await connectClient(), ping), pingAck);
  });

  test("maxBufferedAmount terminates a client which stopped reading", async () => {
    start(() => "user", { maxBufferedAmount: 1024 * 1024 });
    const client = await connectClient();
    await request(
      client,
      '["subscribe",1,{"resourceName":"posts","key":"queryAll","subscriptionId":1}]',
    );
    const [serverSocket] = wsServer.wss.clients;
    const closed = once(serverSocket!, "close");
    client.pause();

    const message = "x".repeat(1024 * 1024);
    for (let i = 0; i < 50 && subscriptionStops.count === 0; i++) {
      emitToSubscriber!(null, message);
      await delay(1);
    }

    await closed;
    assert.equal(subscriptionStops.count, 1);
    assert.equal(await request(await connectClient(), ping), pingAck);
  });

  test("answers 404 on another path and closes the socket", async () => {
    start();
    const socket = sendRawUpgrade("/other");

    const [answer] = await once(socket, "data");
    assert.match(String(answer), /^HTTP\/1\.1 404 Not Found/);
    await once(socket, "close");
  });

  test("leaves another path to another upgrade listener, and survives a reset", async () => {
    start();
    httpServer.on("upgrade", (upgradeRequest, socket) => {
      if (upgradeRequest.url === "/other") socket.write("other");
    });
    const socket = sendRawUpgrade("/other");

    const [answer] = await once(socket, "data");
    assert.equal(String(answer), "other");
    socket.resetAndDestroy();
    await delay(20);

    assert.equal(await request(await connectClient(), ping), pingAck);
  });
});
