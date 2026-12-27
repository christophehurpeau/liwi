import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
  after,
  afterEach,
  before,
  beforeEach,
  describe,
  test,
} from "node:test";
import { ResourcesServerService } from "liwi-resources-server";
import type { ServiceResource } from "liwi-resources-server";
import { WebSocket } from "ws";
import type { ResourcesWebsocketServer } from "./index.ts";
import { createWsServer } from "./index.ts";

type SubscribeCallback = (error: Error | null, result: unknown) => void;

const ping = '["do",1,{"resourceName":"posts","operationKey":"ping"}]';
const pingAck = '["ack",1,null,"pong"]';

describe("createWsServer", () => {
  // the test runner only warns about the errors thrown from a socket callback
  let uncaughtErrors: unknown[] = [];
  const recordUncaughtError = (error: unknown): void => {
    uncaughtErrors.push(error);
  };
  let httpServer: Server;
  let wsServer: ResourcesWebsocketServer;
  let port: number;
  let emitToSubscriber: SubscribeCallback | undefined;
  const clients: WebSocket[] = [];

  const resource = {
    queries: {
      queryAll: () => ({
        subscribe: (callback: SubscribeCallback) => {
          emitToSubscriber = callback;
          return Object.assign(Promise.resolve(), { stop: () => {} });
        },
      }),
    },
    operations: { ping: () => "pong" },
  } as unknown as ServiceResource<any, any>;

  const start = (): void => {
    wsServer = createWsServer(
      httpServer,
      "/ws",
      new ResourcesServerService({
        serviceResources: new Map([["posts", resource]]),
      }),
      () => "user",
    );
  };

  const createClient = (): WebSocket => {
    const client = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    clients.push(client);
    return client;
  };

  const connectClient = async (): Promise<WebSocket> => {
    const client = createClient();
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
    httpServer = createServer();
    httpServer.listen(0, "127.0.0.1");
    await once(httpServer, "listening");
    ({ port } = httpServer.address() as AddressInfo);
  });

  afterEach(async () => {
    clients.splice(0).forEach((client) => {
      client.terminate();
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
});
