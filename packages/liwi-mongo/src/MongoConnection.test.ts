import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import type { TestContext } from "node:test";
import { setImmediate } from "node:timers/promises";
import mongodb from "mongodb";
import { Logger } from "nightingale-logger";
import MongoConnection, {
  buildMongoConnectionString,
} from "./MongoConnection.ts";
import MongoStore from "./MongoStore.ts";
import { createMemoryMongoClient } from "./memory/createMemoryMongoClient.ts";

describe("MongoConnection with a client", () => {
  it("uses the client without connecting, and closes it", async () => {
    const close = mock.fn(() => Promise.resolve());
    const client = {
      on: () => client,
      close,
    } as unknown as mongodb.MongoClient;

    const connection = new MongoConnection({ client });

    assert.equal(await connection.getConnection(), client);
    await connection.close();
    assert.equal(close.mock.callCount(), 1);
    await assert.rejects(connection.getConnection(), {
      message: "Connection closed",
    });
  });
});

describe("MongoConnection connecting", () => {
  const createClient = () => ({ close: mock.fn(() => Promise.resolve()) });

  const mockConnect = (
    t: TestContext,
    results: (Error | ReturnType<typeof createClient>)[],
  ) =>
    t.mock.method(mongodb.MongoClient, "connect", () => {
      const result = results.shift();
      return result instanceof Error
        ? Promise.reject(result)
        : Promise.resolve(result as unknown as mongodb.MongoClient);
    });

  it("rejects who needs a failed connection, then tries again", async (t) => {
    const exit = t.mock.method(process, "exit", () => {});
    const client = createClient();
    const connect = mockConnect(t, [new Error("refused"), client]);

    const connection = new MongoConnection({ database: "db" });
    await assert.rejects(connection.getConnection(), { message: "refused" });
    await setImmediate();

    const clients = await Promise.all([
      connection.getConnection(),
      connection.getConnection(),
    ]);
    assert.equal(clients[0], client);
    assert.equal(clients[1], client);
    assert.equal(connect.mock.callCount(), 2);
    assert.equal(exit.mock.callCount(), 0);
  });

  it("does not raise an unhandled rejection when nobody needs it", async (t) => {
    const onUnhandledRejection = t.mock.fn();
    process.on("unhandledRejection", onUnhandledRejection);
    mockConnect(t, [new Error("refused")]);

    const connection = new MongoConnection({ database: "db" });
    // oxlint-disable-next-line no-new
    new MongoStore(connection, "items");
    await setImmediate();

    process.off("unhandledRejection", onUnhandledRejection);
    assert.equal(onUnhandledRejection.mock.callCount(), 0);
  });

  it("a store works once the connection succeeds", async (t) => {
    const { client } = createMemoryMongoClient();
    let isUp = false;
    t.mock.method(mongodb.MongoClient, "connect", () =>
      isUp ? Promise.resolve(client) : Promise.reject(new Error("refused")),
    );
    const store = new MongoStore(
      new MongoConnection({ database: "db" }),
      "items",
    );

    await assert.rejects(store.count(), { message: "refused" });
    isUp = true;
    assert.equal(await store.count(), 0);
  });

  it("closes a client still connecting", async (t) => {
    const client = createClient();
    mockConnect(t, [client]);

    const connection = new MongoConnection({ database: "db" });
    await connection.close();

    assert.equal(client.close.mock.callCount(), 1);
  });

  it("closes after a failure", async (t) => {
    mockConnect(t, [new Error("refused")]);

    await new MongoConnection({ database: "db" }).close();
  });

  it("connects to a uri with the driver options", async (t) => {
    const connect = mockConnect(t, [createClient()]);
    const uri = "mongodb+srv://user:p%40ss@host/db?retryWrites=true";
    const options = { maxPoolSize: 5 };

    await new MongoConnection({ uri, options }).getConnection();

    assert.deepEqual(connect.mock.calls[0]!.arguments, [uri, options]);
  });

  for (const uri of [
    "mongodb://host",
    "mongodb://host/",
    "mongodb://host/?replicaSet=rs",
    "mongodb://a:1,b:2",
  ]) {
    it(`refuses ${uri}, which has no database`, () => {
      assert.throws(() => new MongoConnection({ uri }), {
        message: "Missing database in uri",
      });
    });
  }

  it("does not log the credentials of a uri", async (t) => {
    const logged: unknown[] = [];
    for (const method of ["info", "error"] as const) {
      t.mock.method(Logger.prototype, method, (...args: unknown[]) => {
        logged.push(...args);
      });
    }
    mockConnect(t, [new Error("refused")]);

    await new MongoConnection({
      uri: "mongodb://user:secret@a:1,b:2/db?authMechanismProperties=AWS_SESSION_TOKEN:token",
    })
      .getConnection()
      .catch(() => {});

    assert.deepEqual(logged[1], { uri: "mongodb://[redacted]@a:1,b:2/db" });
    assert.doesNotMatch(JSON.stringify(logged), /secret|token/i);
  });
});

describe("buildMongoConnectionString", () => {
  it("uses default host and port", () => {
    assert.equal(
      buildMongoConnectionString({ database: "db", redactCredentials: false }),
      "mongodb://localhost:27017/db",
    );
  });

  it("includes encoded credentials", () => {
    assert.equal(
      buildMongoConnectionString({
        host: "mongo",
        port: 1234,
        database: "db",
        user: "user@x",
        password: "p:ss",
        redactCredentials: false,
      }),
      "mongodb://user%40x:p%3Ass@mongo:1234/db",
    );
  });

  it("redacts credentials", () => {
    assert.equal(
      buildMongoConnectionString({
        database: "db",
        user: "username",
        password: "secret",
        redactCredentials: true,
      }),
      "mongodb://us[redacted]:[redacted]@localhost:27017/db",
    );
  });

  it("appends authSource when provided", () => {
    assert.equal(
      buildMongoConnectionString({
        database: "db",
        user: "user",
        password: "pass",
        authSource: "admin",
        redactCredentials: false,
      }),
      "mongodb://user:pass@localhost:27017/db?authSource=admin",
    );
  });

  it("keeps authSource in redacted connection string", () => {
    assert.equal(
      buildMongoConnectionString({
        database: "db",
        user: "user",
        password: "pass",
        authSource: "admin",
        redactCredentials: true,
      }),
      "mongodb://us[redacted]:[redacted]@localhost:27017/db?authSource=admin",
    );
  });

  it("omits authSource when empty", () => {
    assert.equal(
      buildMongoConnectionString({
        database: "db",
        authSource: "",
        redactCredentials: false,
      }),
      "mongodb://localhost:27017/db",
    );
  });
});
