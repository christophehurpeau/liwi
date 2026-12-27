import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import type { Query, SubscribeCallback } from "liwi-resources-client";
import type { Changes } from "liwi-store";
import type { ResourceResult } from "./createResourceResultFromState.ts";
import type { RenderedHook } from "./test-utils/renderHook.ts";
import {
  actAsync,
  renderHook,
  setDocumentHidden,
} from "./test-utils/renderHook.ts";
import { useRetrieveResourceAndSubscribe } from "./useRetrieveResourceAndSubscribe.ts";

interface Item {
  _id: string;
  rank: number;
}

// oxlint-disable-next-line typescript/consistent-type-definitions
type Params = { limit: number };

const VISIBLE_TIMEOUT = 1000;

const createFakeQuery = <Result>(getInitial: (params: Params) => Result) => {
  const openSubscriptions = new Set<SubscribeCallback<any, Result>>();
  let params: Params = { limit: 2 };

  const query = {
    changeParams: (newParams: Params) => {
      params = newParams;
    },
    fetchAndSubscribe: (callback: SubscribeCallback<any, Result>) => {
      openSubscriptions.add(callback);
      const { limit } = params;
      const initialPromise = Promise.resolve().then(() => {
        if (!openSubscriptions.has(callback)) return;
        callback(null, [
          {
            type: "initial",
            initial: getInitial({ limit }),
            meta: { total: 10 },
            queryInfo: { keyPath: "_id", limit, sort: { rank: 1 } },
          },
        ]);
      });
      const stop = (): void => {
        openSubscriptions.delete(callback);
      };
      return {
        stop,
        cancel: stop,
        then: initialPromise.then.bind(initialPromise),
      };
    },
  } as unknown as Query<Result, Params>;

  return {
    query,
    getOpenCount: () => openSubscriptions.size,
    emit: (changes: Changes<any, Result>) =>
      actAsync(() => {
        openSubscriptions.forEach((callback) => callback(null, changes));
      }),
  };
};

const items: Item[] = [
  { _id: "1", rank: 1 },
  { _id: "2", rank: 2 },
  { _id: "3", rank: 3 },
];

describe("useRetrieveResourceAndSubscribe", () => {
  let rendered: RenderedHook<Params, ResourceResult<any, Params>> | undefined;

  const render = async <Result>(
    query: Query<Result, Params>,
  ): Promise<RenderedHook<Params, ResourceResult<Result, Params>>> => {
    rendered = await renderHook<Params, ResourceResult<Result, Params>>(
      (params) =>
        useRetrieveResourceAndSubscribe(
          () => query,
          params,
          false,
          [params.limit],
          { visibleTimeout: VISIBLE_TIMEOUT },
        ),
      { limit: 2 },
    );
    return rendered;
  };

  afterEach(async () => {
    await rendered?.unmount();
    rendered = undefined;
    await setDocumentHidden(false);
  });

  test("resolves the initial result, then applies changes", async () => {
    const { query, emit } = createFakeQuery(({ limit }) =>
      items.slice(0, limit),
    );
    const { getResult } = await render(query);
    assert.deepEqual(getResult().data, items.slice(0, 2));

    await emit([{ type: "deleted", keys: ["1"] }]);

    assert.deepEqual(getResult().data, [items[1]]);
    assert.equal(getResult().meta?.total, 9);
  });

  test("returns null once the single item is deleted, then the item found again", async () => {
    const { query, emit } = createFakeQuery<Item | null>(() => items[0]!);
    const { getResult } = await render(query);
    assert.deepEqual(getResult().data, items[0]);

    await emit([{ type: "deleted", keys: ["1"] }]);
    assert.equal(getResult().fetched, true);
    assert.equal(getResult().data, null);
    assert.equal(getResult().meta?.total, 0);

    await emit([{ type: "updated", result: items[1]! }]);
    assert.deepEqual(getResult().data, items[1]);
  });

  test("uses the query info of the changed params", async () => {
    const { query } = createFakeQuery(({ limit }) => items.slice(0, limit));
    const { getResult, rerender } = await render(query);
    const [firstItem] = getResult().data!;
    assert.equal(getResult().queryInfo?.limit, 2);

    await rerender({ limit: 3 });

    assert.equal(getResult().queryInfo?.limit, 3);
    assert.deepEqual(getResult().data, items);
    assert.equal(getResult().data![0], firstItem);
    assert.equal(getResult().fetching, false);
  });

  test("subscribes with the params changed while hidden, once visible", async () => {
    const { query, getOpenCount } = createFakeQuery(({ limit }) =>
      items.slice(0, limit),
    );
    const { getResult, rerender } = await render(query);

    await setDocumentHidden(true);
    await rerender({ limit: 3 });
    assert.equal(getOpenCount(), 0);

    await setDocumentHidden(false);

    assert.equal(getOpenCount(), 1);
    assert.deepEqual(getResult().data, items);
  });

  test("keeps the subscription when hidden for less than the timeout", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { query, getOpenCount } = createFakeQuery(() => items);
    await render(query);

    await setDocumentHidden(true);
    t.mock.timers.tick(VISIBLE_TIMEOUT - 1);
    await setDocumentHidden(false);
    t.mock.timers.tick(VISIBLE_TIMEOUT);
    assert.equal(getOpenCount(), 1);

    await setDocumentHidden(true);
    t.mock.timers.tick(VISIBLE_TIMEOUT);
    assert.equal(getOpenCount(), 0);

    await setDocumentHidden(false);
    assert.equal(getOpenCount(), 1);
  });
});
