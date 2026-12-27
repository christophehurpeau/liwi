import { AbstractStoreCursor } from "liwi-store";
import type { AllowedKeyValue } from "liwi-store";
import type { FindCursor } from "mongodb";
import type { MongoBaseModel } from "./MongoBaseModel.ts";
import type MongoStore from "./MongoStore.ts";

/** How a read is done: one after the other operations in a transaction. */
type RunOperation = <T>(operation: () => Promise<T>) => Promise<T>;

export default class MongoCursor<
  Model extends MongoBaseModel<KeyValue>,
  Result extends Partial<Model> = Model,
  KeyValue extends AllowedKeyValue = Model["_id"],
> extends AbstractStoreCursor<
  MongoStore<Model, KeyValue>,
  KeyValue,
  Model,
  Result
> {
  // key in AbstractCursor

  private readonly cursor: FindCursor<Result>;

  private _result?: Result | null;

  private readonly run: RunOperation;

  constructor(
    store: MongoStore<Model, KeyValue>,
    cursor: FindCursor<Result>,
    run: RunOperation = (operation) => operation(),
  ) {
    super(store);
    this.cursor = cursor;
    this.run = run;
  }

  advance(count: number): void {
    this.cursor.skip(count);
  }

  next(): Promise<KeyValue | undefined> {
    return this.run(() => this.cursor.next()).then((value) => {
      this._result = value;
      this.key = value?._id;
      return this.key;
    });
  }

  override async forEach(
    callback: (result: Result) => Promise<void> | void,
  ): Promise<void> {
    try {
      while (true) {
        const result = await this.run(() => this.cursor.next());
        if (!result) return;
        await callback(result);
      }
    } finally {
      await this.cursor.close();
    }
  }

  limit(newLimit: number): Promise<this> {
    this.cursor.limit(newLimit);
    return Promise.resolve(this);
  }

  override result(): Promise<Result> {
    if (!this._result) throw new Error("Cannot call result() before next()");
    return Promise.resolve(this._result);
  }

  async close(): Promise<void> {
    if (this.cursor) {
      await this.cursor.close();
    }
  }

  toArray(): Promise<Result[]> {
    return this.run(() => this.cursor.toArray());
  }
}
