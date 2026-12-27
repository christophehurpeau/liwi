import assert from "node:assert/strict";
import { test } from "node:test";
import { createRateLimiter } from "./createRateLimiter.ts";

test("createRateLimiter accepts a burst, then refills continuously", (t) => {
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const accept = createRateLimiter({ maxMessages: 2, intervalMs: 1000 });

  assert.deepEqual([accept(), accept(), accept()], [true, true, false]);

  now = 499;
  assert.equal(accept(), false);
  now = 500;
  assert.deepEqual([accept(), accept()], [true, false]);

  now = 100_000;
  assert.deepEqual([accept(), accept(), accept()], [true, true, false]);
});
