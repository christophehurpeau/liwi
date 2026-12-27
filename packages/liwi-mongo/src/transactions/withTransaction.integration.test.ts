import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { MongoMemoryReplSet } from "mongodb-memory-server-core";
import type { MongoBaseModel } from "../MongoBaseModel.ts";
import MongoConnection from "../MongoConnection.ts";
import MongoStore from "../MongoStore.ts";
import createMongoSubscribeStore from "../createMongoSubscribeStore.ts";

interface Counter extends MongoBaseModel {
  value: number;
}

describe(
  "withTransaction (integration)",
  {
    skip: !process.env.LIWI_MONGO_INTEGRATION && "set LIWI_MONGO_INTEGRATION=1",
    timeout: 120_000,
  },
  () => {
    let mongod: MongoMemoryReplSet;
    let connection: MongoConnection;

    before(async () => {
      const memoryServer = await import("mongodb-memory-server-core");
      mongod = await memoryServer.MongoMemoryReplSet.create({
        replSet: { count: 1 },
      });
      connection = new MongoConnection({
        uri: mongod.getUri("liwi-mongo-transactions"),
      });
      await connection.getConnection();
    });

    after(async () => {
      await connection.close();
      await mongod.stop();
    });

    const readThenIncrement = async (
      store: Pick<MongoStore<Counter>, "findByKey" | "partialUpdateByKey">,
    ): Promise<void> => {
      const counter = await store.findByKey("1");
      await store.partialUpdateByKey("1", {
        $set: { value: counter!.value + 1 },
      });
    };

    it("runs the callback again on a conflict, and emits the committed run only", async () => {
      const store = createMongoSubscribeStore(
        new MongoStore<Counter>(connection, "counters"),
      );
      await store.insertOne({ _id: "1", value: 0 });
      const emittedValues: number[] = [];
      store.subscribe((action) => {
        if (action.type !== "updated") return;
        action.changes.forEach(([, next]) => emittedValues.push(next.value));
      });
      let runCount = 0;

      await Promise.all(
        Array.from({ length: 5 }, () =>
          connection.withTransaction(async () => {
            runCount++;
            await readThenIncrement(store);
          }),
        ),
      );

      const counter = await store.findByKey("1");
      assert.equal(counter?.value, 5);
      assert.ok(runCount > 5, `ran ${runCount} times`);
      assert.deepEqual(
        emittedValues.toSorted((a, b) => a - b),
        [1, 2, 3, 4, 5],
      );
    });

    it("hides the writes from outside until the commit", async () => {
      const store = new MongoStore<Counter>(connection, "hidden");
      const countOutside = async (): Promise<number> => {
        const client = await connection.getConnection();
        return client.db().collection("hidden").countDocuments();
      };

      await connection.withTransaction(async () => {
        await store.insertOne({ _id: "1", value: 0 });
        assert.equal(await store.count(), 1);
        assert.equal(await countOutside(), 0);
      });

      assert.equal(await countOutside(), 1);
    });
  },
);
