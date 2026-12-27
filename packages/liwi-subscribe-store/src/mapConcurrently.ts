/**
 * Runs `map` on every item, `concurrency` at a time. After a failure, starts no
 * other item, and rejects once the ones already started are settled.
 */
export const mapConcurrently = async <Item>(
  items: readonly Item[],
  concurrency: number,
  map: (item: Item) => Promise<void>,
): Promise<void> => {
  const errors: unknown[] = [];
  // shared by the workers: each takes the next item
  const iterator = items.values();

  const work = async (): Promise<void> => {
    for (const item of iterator) {
      try {
        await map(item);
      } catch (error: unknown) {
        errors.push(error);
      }
      if (errors.length > 0) return;
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, work),
  );
  if (errors.length > 0) throw errors[0];
};
