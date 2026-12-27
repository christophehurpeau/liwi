import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { mapConcurrently } from "./mapConcurrently.ts";

describe("mapConcurrently", () => {
  it("maps every item, no more than the concurrency at once", async () => {
    const mapped: number[] = [];
    let runningCount = 0;
    let maxRunningCount = 0;

    await mapConcurrently([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
      runningCount++;
      maxRunningCount = Math.max(maxRunningCount, runningCount);
      await delay(1);
      runningCount--;
      mapped.push(item);
    });

    assert.deepEqual(
      mapped.toSorted((a, b) => a - b),
      [1, 2, 3, 4, 5, 6, 7],
    );
    assert.equal(maxRunningCount, 3);
  });

  it("settles what is started, and nothing more, before rejecting", async () => {
    const started: number[] = [];
    const finished: number[] = [];

    await assert.rejects(
      mapConcurrently([1, 2, 3, 4], 2, async (item) => {
        started.push(item);
        if (item === 1) throw new Error("failed");
        await delay(5);
        finished.push(item);
      }),
      { message: "failed" },
    );

    assert.deepEqual(started, [1, 2]);
    assert.deepEqual(finished, [2]);
  });

  it("resolves without items", async () => {
    await mapConcurrently([], 2, () => assert.fail());
  });
});
