import assert from "node:assert/strict";
import { beforeEach, describe, mock, test } from "node:test";
import { ResourcesServerError } from "liwi-resources";
import { Logger } from "nightingale-logger";
import type {
  RequestEvent,
  ResourcesServerObserver,
} from "./ResourcesServerObserver.ts";
import { ResourcesServerService } from "./ResourcesServerService.ts";
import type { ServiceResource } from "./ServiceResource.ts";
import type { StandardSchema } from "./StandardSchema.ts";
import { createMessageHandler } from "./createMessageHandler.ts";

const noopCallback = (): void => undefined;

interface FakeSubscription extends PromiseLike<unknown> {
  stop: () => void;
  stopped: boolean;
  callback: (error: Error | null, result: unknown) => void;
}

const createFakeSubscription = (): FakeSubscription => {
  const subscription: FakeSubscription = Object.assign(Promise.resolve(null), {
    stopped: false,
    callback: noopCallback,
    stop: () => {
      subscription.stopped = true;
    },
  });
  return subscription;
};

interface FakeQuery {
  fetch: (onFulfilled: (result: unknown) => unknown) => Promise<unknown>;
  fetchAndSubscribe: (cb: FakeSubscription["callback"]) => FakeSubscription;
  subscribe: (cb: FakeSubscription["callback"]) => FakeSubscription;
  subscription: FakeSubscription;
}

const createFakeQuery = (fetchResult: unknown): FakeQuery => {
  const subscription = createFakeSubscription();
  return {
    subscription,
    fetch: (onFulfilled) => Promise.resolve(onFulfilled(fetchResult)),
    fetchAndSubscribe: (cb) => {
      subscription.callback = cb;
      return subscription;
    },
    subscribe: (cb) => {
      subscription.callback = cb;
      return subscription;
    },
  };
};

interface BuildServiceOptions {
  query?: FakeQuery;
  operation?: (params: unknown, user: unknown) => unknown;
  subscribeHook?: ServiceResource<any, any>["subscribeHooks"];
  paramsSchemas?: ServiceResource<any, any>["paramsSchemas"];
  onQuery?: (params: unknown) => void;
  observer?: ResourcesServerObserver;
}

const buildService = ({
  query,
  operation,
  subscribeHook,
  paramsSchemas,
  onQuery,
  observer,
}: BuildServiceOptions): ResourcesServerService => {
  const resource = {
    queries: {
      queryAll: (params: unknown) => {
        onQuery?.(params);
        return query;
      },
    },
    operations: operation ? { doThing: operation } : {},
    subscribeHooks: subscribeHook,
    paramsSchemas,
  } as unknown as ServiceResource<any, any>;

  return new ResourcesServerService({
    serviceResources: new Map([["posts", resource]]),
    observer,
  });
};

/** accepts `{ limit: number }`, and outputs it capped, without the other keys */
const limitSchema: StandardSchema<any, any> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) => {
      const limit = (value as { limit?: unknown } | undefined)?.limit;
      return typeof limit === "number"
        ? { value: { limit: Math.min(limit, 10) } }
        : {
            issues: [
              { message: "Expected a number", path: [{ key: "limit" }] },
              { message: "Invalid value" },
            ],
          };
    },
  },
};

const isInvalidParamsError = (error: unknown): boolean =>
  error instanceof ResourcesServerError &&
  error.code === "INVALID_PARAMS" &&
  error.message === "Invalid params: limit: Expected a number; Invalid value";

describe("createMessageHandler", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
  });

  test("fetch resolves the query result", async () => {
    const query = createFakeQuery(["a", "b"]);
    const { messageHandler } = createMessageHandler(
      buildService({ query }),
      null,
      false,
    );
    const result = await messageHandler(
      {
        id: 1,
        type: "fetch",
        payload: {
          resourceName: "posts",
          key: "queryAll",
          params: undefined,
        },
      },
      noopCallback,
    );
    assert.deepEqual(result, ["a", "b"]);
  });

  test("fetch rejects when the query key does not start with 'query'", async () => {
    const { messageHandler } = createMessageHandler(
      buildService({ query: createFakeQuery(null) }),
      null,
      false,
    );
    await assert.rejects(
      messageHandler(
        {
          id: 1,
          type: "fetch",
          payload: {
            resourceName: "posts",
            key: "badKey",
            params: undefined,
          },
        },
        noopCallback,
      ),
      /Invalid query key/,
    );
  });

  test("do runs the operation and returns its result", async () => {
    let received: unknown;
    const user = { id: "u1" };
    const { messageHandler } = createMessageHandler(
      buildService({
        operation: (params) => {
          received = params;
          return "op-result";
        },
      }),
      user,
      false,
    );
    const result = await messageHandler(
      {
        id: 1,
        type: "do",
        payload: {
          resourceName: "posts",
          operationKey: "doThing",
          params: { x: 1 },
        },
      },
      noopCallback,
    );
    assert.equal(result, "op-result");
    assert.deepEqual(received, { x: 1 });
  });

  for (const [name, operation] of [
    [
      "sync",
      () => {
        throw new Error("boom");
      },
    ],
    ["async", () => Promise.reject(new Error("boom"))],
  ] as const) {
    test(`do logs an unexpected ${name} failure`, async (t) => {
      const logError = t.mock.method(Logger.prototype, "error", () => {});
      const { messageHandler } = createMessageHandler(
        buildService({ operation }),
        null,
        false,
      );

      await assert.rejects(
        messageHandler(
          {
            id: 1,
            type: "do",
            payload: {
              resourceName: "posts",
              operationKey: "doThing",
              params: undefined,
            },
          },
          noopCallback,
        ),
        /boom/,
      );

      assert.equal(logError.mock.callCount(), 1);
      assert.equal(logError.mock.calls[0]!.arguments[0], "do");
    });
  }

  test("do rejects with OPERATION_NOT_FOUND for an unknown operation", async () => {
    const { messageHandler } = createMessageHandler(
      buildService({}),
      null,
      false,
    );
    await assert.rejects(
      messageHandler(
        {
          id: 1,
          type: "do",
          payload: {
            resourceName: "posts",
            operationKey: "missing",
            params: undefined,
          },
        },
        noopCallback,
      ),
      (error: unknown) =>
        error instanceof ResourcesServerError &&
        error.code === "OPERATION_NOT_FOUND",
    );
  });

  describe("paramsSchemas", () => {
    test("a query receives the output of its schema, or is not created", async () => {
      const received: unknown[] = [];
      const { messageHandler } = createMessageHandler(
        buildService({
          query: createFakeQuery("result"),
          onQuery: (params) => received.push(params),
          paramsSchemas: { queries: { queryAll: limitSchema } },
        }),
        null,
        false,
      );
      const fetchWith = (params: any): Promise<unknown> =>
        messageHandler(
          {
            id: 1,
            type: "fetch",
            payload: { resourceName: "posts", key: "queryAll", params },
          },
          noopCallback,
        );

      assert.equal(await fetchWith({ limit: 50, other: 1 }), "result");
      await assert.rejects(
        fetchWith({ limit: { $gt: 0 } }),
        isInvalidParamsError,
      );
      assert.deepEqual(received, [{ limit: 10 }]);
    });

    test("an operation receives the output of its schema, or is not run", async () => {
      const received: unknown[] = [];
      const { messageHandler } = createMessageHandler(
        buildService({
          operation: (params) => received.push(params),
          paramsSchemas: { operations: { doThing: limitSchema } },
        }),
        null,
        false,
      );
      const doWith = (params: any): Promise<unknown> =>
        messageHandler(
          {
            id: 1,
            type: "do",
            payload: { resourceName: "posts", operationKey: "doThing", params },
          },
          noopCallback,
        );

      await doWith({ limit: 5 });
      await assert.rejects(doWith(undefined), isInvalidParamsError);
      assert.deepEqual(received, [{ limit: 5 }]);
    });

    test("subscribe hooks receive the output of the schema", async () => {
      const subscribed = mock.fn();
      const { messageHandler } = createMessageHandler(
        buildService({
          query: createFakeQuery(null),
          subscribeHook: { queryAll: { subscribed, unsubscribed: () => {} } },
          paramsSchemas: { queries: { queryAll: limitSchema } },
        }),
        null,
        true,
      );

      await messageHandler(
        {
          id: 1,
          type: "subscribe",
          payload: {
            resourceName: "posts",
            key: "queryAll",
            params: { limit: 50 },
            subscriptionId: 1,
          },
        },
        noopCallback,
      );

      assert.deepEqual(subscribed.mock.calls[0]!.arguments, [
        null,
        { limit: 10 },
      ]);
    });
  });

  describe("observer", () => {
    const request = (
      service: ResourcesServerService,
      type: string,
      payload: unknown,
    ): Promise<unknown> =>
      createMessageHandler(service, null, false).messageHandler(
        { id: 1, type, payload } as any,
        noopCallback,
      );

    test("receives requests, without the names a client makes up", async () => {
      const events: RequestEvent[] = [];
      const error = new Error("boom");
      const service = buildService({
        query: createFakeQuery(null),
        operation: () => Promise.reject(error),
        observer: { onRequest: (event) => events.push(event) },
      });

      await request(service, "fetch", {
        resourceName: "posts",
        key: "queryAll",
      });
      await request(service, "ping", null);
      for (const [type, payload] of [
        ["do", { resourceName: "posts", operationKey: "doThing" }],
        ["do", { resourceName: "posts", operationKey: "constructor" }],
        ["fetch", { resourceName: "made up", key: "queryAll" }],
        ["fetch", null],
      ] as const) {
        await assert.rejects(request(service, type, payload));
      }

      assert.deepEqual(
        events.map(({ type, resourceName, key }) => [type, resourceName, key]),
        [
          ["fetch", "posts", "queryAll"],
          ["do", "posts", "doThing"],
          ["do", "posts", undefined],
          ["fetch", undefined, undefined],
        ],
      );
      assert.ok(events.every(({ durationMs }) => durationMs >= 0));
      assert.equal(events[0]!.error, undefined);
      assert.equal(events[1]!.error, error);
    });

    test("receives each subscription opened, failing and closed once", async () => {
      const events: unknown[] = [];
      const query = createFakeQuery(null);
      const { messageHandler, close } = createMessageHandler(
        buildService({
          query,
          observer: {
            onSubscriptionOpened: (event) => events.push(["opened", event]),
            onSubscriptionError: ({ error }) => events.push(["error", error]),
            onSubscriptionClosed: ({ key }) => events.push(["closed", key]),
          },
        }),
        null,
        true,
      );
      for (const subscriptionId of [1, 2]) {
        await messageHandler(
          {
            id: subscriptionId,
            type: "subscribe",
            payload: {
              resourceName: "posts",
              key: "queryAll",
              params: undefined,
              subscriptionId,
            },
          },
          noopCallback,
        );
      }
      const error = new ResourcesServerError("FAILED", "failed");
      query.subscription.callback(error, []);
      await messageHandler(
        { id: 3, type: "subscribe:close", payload: { subscriptionId: 1 } },
        noopCallback,
      );
      close();
      close();

      const opened = ["opened", { resourceName: "posts", key: "queryAll" }];
      assert.deepEqual(events, [
        opened,
        opened,
        ["error", error],
        ["closed", "queryAll"],
        ["closed", "queryAll"],
      ]);
    });

    test("does not fail a request when it throws", async () => {
      const service = buildService({
        query: createFakeQuery("result"),
        observer: {
          onRequest: () => {
            throw new Error("metrics");
          },
        },
      });

      assert.equal(
        await request(service, "fetch", {
          resourceName: "posts",
          key: "queryAll",
        }),
        "result",
      );
    });
  });

  test("fetch rejects with QUERY_NOT_FOUND for an unknown query", async () => {
    const { messageHandler } = createMessageHandler(
      buildService({}),
      null,
      false,
    );
    await assert.rejects(
      messageHandler(
        {
          id: 1,
          type: "fetch",
          payload: {
            resourceName: "posts",
            key: "queryMissing",
            params: undefined,
          },
        },
        noopCallback,
      ),
      { name: "ResourcesServerError", code: "QUERY_NOT_FOUND" },
    );
  });

  test("do does not run what an object inherits", async () => {
    const { messageHandler } = createMessageHandler(
      buildService({}),
      null,
      false,
    );
    await assert.rejects(
      messageHandler(
        {
          id: 1,
          type: "do",
          payload: {
            resourceName: "posts",
            operationKey: "constructor",
            params: {},
          },
        },
        noopCallback,
      ),
      { name: "ResourcesServerError", code: "OPERATION_NOT_FOUND" },
    );
  });

  test("ping resolves", async () => {
    const { messageHandler } = createMessageHandler(
      buildService({}),
      null,
      false,
    );
    assert.equal(
      await messageHandler(
        { id: 1, type: "ping", payload: null },
        noopCallback,
      ),
      undefined,
    );
  });

  test("rejects unknown message types with INVALID_MESSAGE_TYPE", async () => {
    const { messageHandler } = createMessageHandler(
      buildService({}),
      null,
      false,
    );
    await assert.rejects(
      messageHandler({ id: 1, type: "nope" } as any, noopCallback),
      (error: unknown) =>
        error instanceof ResourcesServerError &&
        error.code === "INVALID_MESSAGE_TYPE",
    );
  });

  describe("subscriptions disallowed", () => {
    test("subscribe rejects when subscriptions are not allowed", async () => {
      const { messageHandler } = createMessageHandler(
        buildService({ query: createFakeQuery(null) }),
        null,
        false,
      );
      await assert.rejects(
        messageHandler(
          {
            id: 1,
            type: "subscribe",
            payload: {
              resourceName: "posts",
              key: "queryAll",
              params: undefined,
              subscriptionId: 1,
            },
          },
          noopCallback,
        ),
        /Subscriptions not allowed/,
      );
    });

    test("subscribe:close rejects when subscriptions are not allowed", async () => {
      const { messageHandler } = createMessageHandler(
        buildService({}),
        null,
        false,
      );
      await assert.rejects(
        messageHandler(
          {
            id: 1,
            type: "subscribe:close",
            payload: { subscriptionId: 1 },
          },
          noopCallback,
        ),
        /Subscriptions not allowed/,
      );
    });
  });

  describe("subscriptions allowed", () => {
    test("fetchAndSubscribe registers a subscription and forwards results to the callback", async () => {
      const query = createFakeQuery(null);
      const { messageHandler, close } = createMessageHandler(
        buildService({ query }),
        null,
        true,
      );

      const received: [number, Error | null, unknown][] = [];
      await messageHandler(
        {
          id: 1,
          type: "fetchAndSubscribe",
          payload: {
            resourceName: "posts",
            key: "queryAll",
            params: undefined,
            subscriptionId: 7,
          },
        },
        (subscriptionId, error, result) => {
          received.push([subscriptionId, error, result]);
        },
      );

      query.subscription.callback(null, ["live"]);
      assert.deepEqual(received, [[7, null, ["live"]]]);

      close();
      assert.equal(query.subscription.stopped, true);
    });

    for (const subscriptionId of [0, -1, "", "1", null, undefined, {}]) {
      test(`subscriptionId ${JSON.stringify(subscriptionId)} rejects without subscribing`, async () => {
        const query = createFakeQuery(null);
        const subscribe = mock.method(query, "subscribe");
        const { messageHandler } = createMessageHandler(
          buildService({ query }),
          null,
          true,
        );

        await assert.rejects(
          messageHandler(
            {
              id: 1,
              type: "subscribe",
              payload: {
                resourceName: "posts",
                key: "queryAll",
                params: undefined,
                subscriptionId,
              },
            } as any,
            noopCallback,
          ),
          (error: unknown) =>
            error instanceof ResourcesServerError &&
            error.code === "INVALID_SUBSCRIPTION_ID",
        );
        assert.equal(subscribe.mock.callCount(), 0);
      });
    }

    test("does not subscribe when closed while the query is being created", async () => {
      const query = createFakeQuery(null);
      const subscribe = mock.method(query, "subscribe");
      const { messageHandler, close } = createMessageHandler(
        buildService({ query }),
        null,
        true,
      );

      const subscribing = messageHandler(
        {
          id: 1,
          type: "subscribe",
          payload: {
            resourceName: "posts",
            key: "queryAll",
            params: undefined,
            subscriptionId: 1,
          },
        },
        noopCallback,
      );
      close();

      await assert.rejects(
        subscribing,
        (error: unknown) =>
          error instanceof ResourcesServerError &&
          error.code === "CONNECTION_CLOSED",
      );
      assert.equal(subscribe.mock.callCount(), 0);
    });

    test("duplicate subscriptionId rejects with ALREADY_HAVE_WATCHER", async () => {
      const query = createFakeQuery(null);
      const { messageHandler } = createMessageHandler(
        buildService({ query }),
        null,
        true,
      );

      const payload = {
        resourceName: "posts",
        key: "queryAll",
        params: undefined,
        subscriptionId: 3,
      } as any;

      await messageHandler({ id: 1, type: "subscribe", payload }, noopCallback);
      await assert.rejects(
        messageHandler({ id: 2, type: "subscribe", payload }, noopCallback),
        (error: unknown) =>
          error instanceof ResourcesServerError &&
          error.code === "ALREADY_HAVE_WATCHER",
      );
    });

    test("subscribe invokes subscribeHook.subscribed and subscribe:close invokes unsubscribed", async () => {
      const events: string[] = [];
      const user = { id: "u1" };
      const query = createFakeQuery(null);
      const { messageHandler } = createMessageHandler(
        buildService({
          query,
          subscribeHook: {
            queryAll: {
              subscribed: () => events.push("subscribed"),
              unsubscribed: () => events.push("unsubscribed"),
            },
          },
        }),
        user,
        true,
      );

      const payload = {
        resourceName: "posts",
        key: "queryAll",
        params: { foo: 1 },
        subscriptionId: 9,
      } as any;

      await messageHandler({ id: 1, type: "subscribe", payload }, noopCallback);
      assert.deepEqual(events, ["subscribed"]);

      await messageHandler(
        { id: 2, type: "subscribe:close", payload: { subscriptionId: 9 } },
        noopCallback,
      );
      assert.deepEqual(events, ["subscribed", "unsubscribed"]);
      assert.equal(query.subscription.stopped, true);
    });

    test("maxSubscriptions refuses one more, until one is closed", async () => {
      const { messageHandler } = createMessageHandler(
        buildService({ query: createFakeQuery(null) }),
        null,
        true,
        { maxSubscriptions: 1 },
      );
      const subscribe = (subscriptionId: number): Promise<unknown> =>
        messageHandler(
          {
            id: subscriptionId,
            type: "subscribe",
            payload: {
              resourceName: "posts",
              key: "queryAll",
              params: undefined,
              subscriptionId,
            },
          },
          noopCallback,
        );

      await subscribe(1);
      await assert.rejects(subscribe(2), { code: "TOO_MANY_SUBSCRIPTIONS" });

      await messageHandler(
        { id: 3, type: "subscribe:close", payload: { subscriptionId: 1 } },
        noopCallback,
      );
      await subscribe(2);
    });

    test("subscribe:close on an unknown subscription is a no-op (no throw)", async () => {
      const { messageHandler } = createMessageHandler(
        buildService({}),
        null,
        true,
      );
      await assert.doesNotReject(
        messageHandler(
          { id: 1, type: "subscribe:close", payload: { subscriptionId: 404 } },
          noopCallback,
        ),
      );
    });
  });
});
