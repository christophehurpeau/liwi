import {
  NotFoundError,
  ProtectedFieldUpdateError,
  resolveAllowingNotFound,
} from "liwi-store";
import type {
  AllowNotFoundOptions,
  AllowedKeyValue,
  CreateQueryOptions,
  Criteria,
  DeleteResult,
  Fields,
  OptionalBaseModelKeysForInsert,
  PartialUpdateOptions,
  PartialUpdateResult,
  QueryParams,
  ResultAllowingNotFound,
  Sort,
  SubscribableStore,
  TouchUpdatedOptions,
  Update,
  UpsertPartialObject,
  UpsertResult,
  WriteResult,
} from "liwi-store";
import type {
  ClientSession,
  Collection,
  Filter,
  FindCursor,
  MongoClient,
  UpdateFilter,
} from "mongodb";
import mongodb from "mongodb";
import type {
  MongoBaseModel,
  MongoInsertType,
  MongoKeyPath,
} from "./MongoBaseModel.ts";
import type MongoConnection from "./MongoConnection.ts";
import MongoCursor from "./MongoCursor.ts";
import MongoQueryCollection from "./MongoQueryCollection.ts";
import MongoQuerySingleItem from "./MongoQuerySingleItem.ts";
import { applyIndexPlan } from "./indexes/applyIndexPlan.ts";
import { diffIndexes } from "./indexes/diffIndexes.ts";
import { isNamespaceNotFoundError } from "./indexes/isIndexConflictError.ts";
import { normalizeDeclaredIndexes } from "./indexes/normalizeIndex.ts";
import type {
  MongoIndex,
  MongoIndexPlan,
  MongoIndexSyncResult,
  SyncIndexesOptions,
} from "./indexes/types.ts";
import { createReplacePipeline } from "./writes/createReplacePipeline.ts";
import { stampPartialUpdate } from "./writes/stampPartialUpdate.ts";

const resolveWriteTime = (options?: TouchUpdatedOptions): Date | undefined =>
  options?.touchUpdated === false ? undefined : new Date();

const createNotFoundError = (key: unknown): NotFoundError =>
  new NotFoundError(`Document not found: ${String(key)}`);

// the driver stores `undefined` as `null` (`ignoreUndefined` is off)
const toStoredValues = <T extends object>(values: T): T =>
  Object.fromEntries(
    Object.entries(values).map(([field, value]: [string, unknown]) => [
      field,
      value === undefined ? null : value,
    ]),
  ) as T;

export type MongoUpsertResult<
  KeyValue extends AllowedKeyValue,
  Model extends MongoBaseModel<KeyValue>,
> = UpsertResult<Model>;

export interface MongoStoreOptions<Model extends MongoBaseModel<any>> {
  indexes?: readonly MongoIndex<Model>[];
}

export default class MongoStore<
  Model extends MongoBaseModel<KeyValue>,
  KeyValue extends AllowedKeyValue = Model[MongoKeyPath],
> implements SubscribableStore<
  MongoKeyPath,
  KeyValue,
  Model,
  MongoInsertType<Model>,
  MongoConnection
> {
  readonly keyPath: MongoKeyPath = "_id";

  readonly connection: MongoConnection;

  readonly collectionName: string;

  private readonly declaredIndexes: readonly MongoIndex<Model>[];

  private opened?: { client: MongoClient; collection: Collection<Model> };

  constructor(
    connection: MongoConnection,
    collectionName: string,
    { indexes = [] }: MongoStoreOptions<Model> = {},
  ) {
    this.connection = connection;

    if (!collectionName) {
      throw new Error(`Invalid collectionName: "${collectionName}"`);
    }

    this.collectionName = collectionName;
    this.declaredIndexes = indexes;
    normalizeDeclaredIndexes({ collectionName, indexes });
  }

  get collection(): Promise<Collection<Model>> {
    return this.connection.getConnection().then((client) => {
      if (this.opened?.client !== client) {
        this.opened = {
          client,
          collection: client.db().collection<Model>(this.collectionName),
        };
      }
      return this.opened.collection;
    });
  }

  /** In the transaction the caller runs in, if any. */
  private async run<Result>(
    operation: (
      collection: Collection<Model>,
      options: { session?: ClientSession },
    ) => Promise<Result>,
  ): Promise<Result> {
    const collection = await this.collection;
    const attempt = this.connection.getTransactionAttempt();
    return attempt
      ? attempt.run((session) => operation(collection, { session }))
      : operation(collection, {});
  }

  async planIndexes({
    dropUndeclaredIndexes = true,
  }: SyncIndexesOptions = {}): Promise<MongoIndexPlan> {
    const collection = await this.collection;

    const existingIndexes = await collection
      .listIndexes()
      .toArray()
      .catch((error: unknown) => {
        if (isNamespaceNotFoundError(error)) return [];
        throw error;
      });

    return diffIndexes<Model>({
      collectionName: this.collectionName,
      declaredIndexes: this.declaredIndexes,
      existingIndexes,
      dropUndeclaredIndexes,
    });
  }

  async syncIndexes(
    options: SyncIndexesOptions = {},
  ): Promise<MongoIndexSyncResult> {
    const plan = await this.planIndexes(options);
    const collection = await this.collection;
    const client = await this.connection.getConnection();

    return applyIndexPlan({
      plan,
      collection: collection as Collection<any>,
      db: client.db(),
      dryRun: options.dryRun ?? false,
    });
  }

  createQuerySingleItem<
    Result extends Record<MongoKeyPath, KeyValue> = Model,
    Params extends QueryParams<Params> = never,
  >({
    transformer,
    ...options
  }: CreateQueryOptions<Model, Result>): MongoQuerySingleItem<
    Model,
    Params,
    Result,
    KeyValue
  > {
    return new MongoQuerySingleItem<Model, Params, Result, KeyValue>(
      this,
      options,
      transformer,
    );
  }

  createQueryCollection<
    Item extends Record<MongoKeyPath, KeyValue> = Model,
    Params extends QueryParams<Params> = never,
  >({
    transformer,
    ...options
  }: CreateQueryOptions<Model, Item>): MongoQueryCollection<
    Model,
    Params,
    Model["_id"],
    Item
  > {
    return new MongoQueryCollection<Model, Params, KeyValue, Item>(
      this,
      options,
      transformer,
    );
  }

  async insertOne(object: MongoInsertType<Model>): Promise<Model> {
    this.prepareInsert(object);
    const { acknowledged: isAcknowledged } = await this.run(
      (collection, options) =>
        // oxlint-disable-next-line typescript/no-unsafe-argument
        collection.insertOne(object as any, options),
    );
    if (!isAcknowledged) {
      throw new Error("Fail to insert");
    }

    return object as Model;
  }

  /** One command. Like `insertOne`, mutates and returns the objects. */
  async insertMany(objects: MongoInsertType<Model>[]): Promise<Model[]> {
    if (objects.length === 0) return [];
    objects.forEach((object) => {
      this.prepareInsert(object);
    });
    await this.run((collection, sessionOptions) =>
      collection.insertMany(objects as any[], sessionOptions),
    );
    return objects as Model[];
  }

  private prepareInsert(object: MongoInsertType<Model>): void {
    if (!object._id) {
      object._id = new mongodb.ObjectId().toString() as Model["_id"];
    }
    if (!object.created) object.created = new Date();
    if (!object.updated) object.updated = new Date();
  }

  /**
   * Always sets `updated` to the write time and keeps the stored `created`: the
   * object's own `created` and `updated` are ignored. The object is not mutated.
   */
  async replaceOne<
    Options extends AllowNotFoundOptions | undefined = undefined,
  >(
    object: Model,
    options?: Options,
  ): Promise<ResultAllowingNotFound<Model, Options>> {
    const next = await this.run((collection, sessionOptions) =>
      collection.findOneAndUpdate(
        { _id: object._id } as Filter<Model>,
        createReplacePipeline({ ...object, updated: new Date() }),
        { returnDocument: "after", ...sessionOptions },
      ),
    );
    return resolveAllowingNotFound(next as Model | null, options, () =>
      createNotFoundError(object._id),
    );
  }

  /** Same rules as `replaceOne`; `next` is derived from the atomic `prev`, no read back. */
  async replaceOneWithInfo(
    object: Model,
  ): Promise<WriteResult<Model> | undefined> {
    const replacement: Model = { ...object, updated: new Date() };

    const prev = await this.run((collection, sessionOptions) =>
      collection.findOneAndUpdate(
        { _id: object._id } as Filter<Model>,
        createReplacePipeline(replacement),
        { returnDocument: "before", ...sessionOptions },
      ),
    );
    if (!prev) return undefined;

    const storedCreated = prev.created as Date | null | undefined;
    return {
      prev: prev as Model,
      next: { ...replacement, created: storedCreated ?? replacement.created },
    };
  }

  async upsertOne<
    K extends Exclude<
      keyof Model,
      MongoKeyPath | OptionalBaseModelKeysForInsert
    >,
  >(
    object: UpsertPartialObject<MongoKeyPath, KeyValue, Model, K>,
    setOnInsertPartialObject?: Update<Model>["$setOnInsert"],
  ): Promise<Model> {
    const result = await this.upsertOneWithInfo(
      object,
      setOnInsertPartialObject,
    );
    return result.object;
  }

  async upsertOneWithInfo<
    K extends Exclude<
      keyof Model,
      MongoKeyPath | OptionalBaseModelKeysForInsert
    >,
  >(
    object: UpsertPartialObject<MongoKeyPath, KeyValue, Model, K>,
    setOnInsertPartialObject?: Update<Model>["$setOnInsert"],
  ): Promise<MongoUpsertResult<KeyValue, Model>> {
    if (setOnInsertPartialObject && "updated" in setOnInsertPartialObject) {
      throw new ProtectedFieldUpdateError(
        'Cannot use $setOnInsert on "updated": upsert always sets it with $set, pass it in the object instead',
      );
    }

    const $setOnInsert: Update<Model>["$setOnInsert"] = {
      // @ts-expect-error -- created is Date as set in BaseModel
      created: object.created || new Date(),
      ...setOnInsertPartialObject,
    };

    if (!object.updated) {
      (object as MongoBaseModel).updated = new Date();
    }

    const $set: Partial<typeof object> = { ...object };
    delete $set.created;

    const prev = await this.run((collection, sessionOptions) =>
      collection.findOneAndUpdate(
        { _id: object._id } as Filter<Model>,
        { $set, $setOnInsert } as UpdateFilter<Model>,
        { upsert: true, returnDocument: "before", ...sessionOptions },
      ),
    );

    if (!prev) {
      Object.assign(object, $setOnInsert);
      return {
        resolvedAs: "inserted",
        inserted: true,
        object: object as unknown as Model,
      };
    }

    const next = { ...prev, ...toStoredValues($set) };

    return {
      resolvedAs: "updated",
      inserted: false,
      object: next as Model,
      prev: prev as Model,
    };
  }

  replaceSeveral(objects: Model[]): Promise<Model[]> {
    return Promise.all(objects.map((object: Model) => this.replaceOne(object)));
  }

  async partialUpdateByKey<
    Options extends PartialUpdateOptions | undefined = undefined,
  >(
    key: KeyValue,
    partialUpdate: Update<Model>,
    criteria?: Criteria<Model>,
    options?: Options,
  ): Promise<ResultAllowingNotFound<Model, Options>> {
    const update = stampPartialUpdate(partialUpdate, resolveWriteTime(options));
    const next = await this.run((collection, sessionOptions) =>
      collection.findOneAndUpdate(
        { _id: key, ...criteria } as Filter<Model>,
        update as UpdateFilter<Model>,
        { returnDocument: "after", ...sessionOptions },
      ),
    );
    return resolveAllowingNotFound(next as Model | null, options, () =>
      createNotFoundError(key),
    );
  }

  /**
   * `prev` is read atomically with the write. `next` is read right after it,
   * so it may already include a later concurrent write, which emits its own change.
   * Resolves `undefined` when no document matches.
   */
  async partialUpdateByKeyWithInfo(
    key: KeyValue,
    partialUpdate: Update<Model>,
    criteria?: Criteria<Model>,
    options?: TouchUpdatedOptions,
  ): Promise<PartialUpdateResult<Model> | undefined> {
    const update = stampPartialUpdate(partialUpdate, resolveWriteTime(options));
    const prev = await this.run((collection, sessionOptions) =>
      collection.findOneAndUpdate(
        { _id: key, ...criteria } as Filter<Model>,
        update as UpdateFilter<Model>,
        { returnDocument: "before", ...sessionOptions },
      ),
    );
    if (!prev) return undefined;

    return { prev: prev as Model, next: await this.findByKey(key) };
  }

  partialUpdateOne<
    Options extends PartialUpdateOptions | undefined = undefined,
  >(
    object: Model,
    partialUpdate: Update<Model>,
    options?: Options,
  ): Promise<ResultAllowingNotFound<Model, Options>> {
    return this.partialUpdateByKey(
      object._id,
      partialUpdate,
      undefined,
      options,
    );
  }

  /** One `updateMany` command; every document gets the same `updated`. */
  async partialUpdateMany(
    criteria: Criteria<Model>,
    partialUpdate: Update<Model>,
    options?: TouchUpdatedOptions,
  ): Promise<void> {
    const update = stampPartialUpdate(partialUpdate, resolveWriteTime(options));
    await this.run((collection, sessionOptions) =>
      collection.updateMany(
        criteria as Filter<Model>,
        update as UpdateFilter<Model>,
        sessionOptions,
      ),
    );
  }

  async deleteByKey(key: KeyValue, criteria?: Criteria<Model>): Promise<void> {
    await this.run((collection, sessionOptions) =>
      collection.deleteOne(
        { _id: key, ...criteria } as Filter<Model>,
        sessionOptions,
      ),
    );
  }

  async deleteByKeyWithInfo(
    key: KeyValue,
    criteria?: Criteria<Model>,
  ): Promise<DeleteResult<Model> | undefined> {
    const prev = await this.run((collection, sessionOptions) =>
      collection.findOneAndDelete(
        { _id: key, ...criteria } as Filter<Model>,
        sessionOptions,
      ),
    );
    if (!prev) return undefined;

    return { prev: prev as Model };
  }

  deleteOne(object: Model): Promise<void> {
    return this.deleteByKey(object._id);
  }

  async deleteMany(selector: Criteria<Model>): Promise<void> {
    await this.run((collection, sessionOptions) =>
      collection.deleteMany(selector as Filter<Model>, sessionOptions),
    );
  }

  count(filter: Criteria<Model> = {}): Promise<number> {
    return this.run((collection, sessionOptions) =>
      collection.countDocuments(filter as Filter<Model>, sessionOptions),
    );
  }

  async cursor<Result extends Partial<Model> = Model>(
    filter?: Criteria<Model>,
    sort?: Sort<Model>,
    fields?: Fields<Model>,
  ): Promise<MongoCursor<Model, Result, KeyValue>> {
    const collection = await this.collection;
    const attempt = this.connection.getTransactionAttempt();
    const findCursor: FindCursor<Result> = collection.find<Result>(
      // oxlint-disable-next-line unicorn/no-array-method-this-argument -- not an array
      (filter ?? {}) as Filter<Model>,
      attempt ? { session: attempt.session } : {},
    );
    if (sort) findCursor.sort(sort);
    if (fields) findCursor.project(fields);
    return new MongoCursor<Model, Result, KeyValue>(
      this,
      findCursor,
      attempt?.run,
    );
  }

  async findByKey(
    key: KeyValue,
    criteria?: Criteria<Model>,
  ): Promise<Model | undefined> {
    const result = await this.run((collection, sessionOptions) =>
      collection.findOne<Model>(
        { _id: key, ...criteria } as Filter<Model>,
        sessionOptions,
      ),
    );
    return result || undefined;
  }

  findAll(criteria?: Criteria<Model>, sort?: Sort<Model>): Promise<Model[]> {
    return this.cursor<Model>(criteria, sort).then((cursor) =>
      cursor.toArray(),
    );
  }

  async findOne(
    filter: Criteria<Model>,
    sort?: Sort<Model>,
  ): Promise<Model | undefined> {
    const result = await this.run((collection, sessionOptions) =>
      collection.findOne<Model>(filter as Filter<Model>, {
        sort,
        ...sessionOptions,
      }),
    );
    return result || undefined;
  }
}
