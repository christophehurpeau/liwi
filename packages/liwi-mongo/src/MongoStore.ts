import {
  NotFoundError,
  ProtectedFieldUpdateError,
  VersionConflictError,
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
  PartialUpdateWithInfoOptions,
  QueryParams,
  ResultAllowingNotFound,
  Sort,
  SubscribableStore,
  TouchUpdatedOptions,
  Update,
  UpsertPartialObject,
  UpsertResult,
  VersionedModel,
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
  /**
   * Every write increments the `_version` of its document, `replaceOne` refuses an
   * object based on an old one, and partial updates accept `expectedVersion`. The
   * model must extend `VersionedModel`.
   */
  versioned?: Model extends VersionedModel ? boolean : never;
}

/** `undefined` for a document written before its store was versioned. */
const getVersion = (model: object): number | null | undefined =>
  (model as Partial<VersionedModel>)._version;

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

  private readonly isVersioned: boolean;

  private opened?: { client: MongoClient; collection: Collection<Model> };

  constructor(
    connection: MongoConnection,
    collectionName: string,
    { indexes = [], versioned }: MongoStoreOptions<Model> = {},
  ) {
    this.connection = connection;

    if (!collectionName) {
      throw new Error(`Invalid collectionName: "${collectionName}"`);
    }

    this.collectionName = collectionName;
    this.declaredIndexes = indexes;
    this.isVersioned = versioned === true;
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
    if (this.isVersioned) {
      (object as Partial<VersionedModel>)._version ??= 1;
    }
  }

  private getKeyFilter(
    key: KeyValue,
    criteria: Criteria<Model> | undefined,
    { expectedVersion }: PartialUpdateWithInfoOptions = {},
  ): Filter<Model> {
    const filter: Record<string, unknown> = { _id: key, ...criteria };
    if (expectedVersion !== undefined) {
      if (!this.isVersioned) {
        throw new Error(
          `expectedVersion requires the store "${this.collectionName}" to be versioned`,
        );
      }
      filter._version = expectedVersion;
    }
    return filter as Filter<Model>;
  }

  /** `null` matches a document without version, as is the object read from it. */
  private getReplaceFilter(object: Model): Filter<Model> {
    return {
      _id: object._id,
      ...(this.isVersioned ? { _version: getVersion(object) ?? null } : {}),
    } as unknown as Filter<Model>;
  }

  /** After a write filtered by version matched nothing: is the document missing, or changed? */
  private async assertNoVersionConflict(
    key: KeyValue,
    criteria?: Criteria<Model>,
  ): Promise<void> {
    const stored = await this.findByKey(key, criteria);
    if (!stored) return;
    throw new VersionConflictError(
      `Version conflict: ${String(key)} is now at version ${getVersion(stored) ?? "none"}`,
    );
  }

  /**
   * Always sets `updated` to the write time and keeps the stored `created`: the
   * object's own `created` and `updated` are ignored. The object is not mutated. In
   * a versioned store, throws `VersionConflictError` when the stored document is not
   * the version the object was read at.
   */
  async replaceOne<
    Options extends AllowNotFoundOptions | undefined = undefined,
  >(
    object: Model,
    options?: Options,
  ): Promise<ResultAllowingNotFound<Model, Options>> {
    const next = await this.run((collection, sessionOptions) =>
      collection.findOneAndUpdate(
        this.getReplaceFilter(object),
        createReplacePipeline(
          { ...object, updated: new Date() },
          this.isVersioned,
        ),
        { returnDocument: "after", ...sessionOptions },
      ),
    );
    if (!next && this.isVersioned) {
      await this.assertNoVersionConflict(object._id);
    }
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
        this.getReplaceFilter(object),
        createReplacePipeline(replacement, this.isVersioned),
        { returnDocument: "before", ...sessionOptions },
      ),
    );
    if (!prev) {
      if (this.isVersioned) await this.assertNoVersionConflict(object._id);
      return undefined;
    }

    const storedCreated = prev.created as Date | null | undefined;
    return {
      prev: prev as Model,
      next: {
        ...replacement,
        created: storedCreated ?? replacement.created,
        ...this.getNextVersion(prev),
      },
    };
  }

  private getNextVersion(prev: object): Partial<VersionedModel> {
    return this.isVersioned ? { _version: (getVersion(prev) ?? 0) + 1 } : {};
  }

  /** Whatever the version of the stored document, even in a versioned store. */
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

    if (
      this.isVersioned &&
      setOnInsertPartialObject &&
      "_version" in setOnInsertPartialObject
    ) {
      throw new ProtectedFieldUpdateError(
        'Cannot use $setOnInsert on "_version": every write increments it',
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
    if (this.isVersioned) delete ($set as Partial<VersionedModel>)._version;

    const prev = await this.run((collection, sessionOptions) =>
      collection.findOneAndUpdate(
        { _id: object._id } as Filter<Model>,
        {
          $set,
          $setOnInsert,
          ...(this.isVersioned ? { $inc: { _version: 1 } } : {}),
        } as UpdateFilter<Model>,
        { upsert: true, returnDocument: "before", ...sessionOptions },
      ),
    );

    if (!prev) {
      Object.assign(object, $setOnInsert, this.getNextVersion({}));
      return {
        resolvedAs: "inserted",
        inserted: true,
        object: object as unknown as Model,
      };
    }

    const next = {
      ...prev,
      ...toStoredValues($set),
      ...this.getNextVersion(prev),
    };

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
    const update = stampPartialUpdate(
      partialUpdate,
      resolveWriteTime(options),
      this.isVersioned,
    );
    const filter = this.getKeyFilter(key, criteria, options);
    const next = await this.run((collection, sessionOptions) =>
      collection.findOneAndUpdate(filter, update as UpdateFilter<Model>, {
        returnDocument: "after",
        ...sessionOptions,
      }),
    );
    if (!next && options?.expectedVersion !== undefined) {
      await this.assertNoVersionConflict(key, criteria);
    }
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
    options?: PartialUpdateWithInfoOptions,
  ): Promise<PartialUpdateResult<Model> | undefined> {
    const update = stampPartialUpdate(
      partialUpdate,
      resolveWriteTime(options),
      this.isVersioned,
    );
    const filter = this.getKeyFilter(key, criteria, options);
    const prev = await this.run((collection, sessionOptions) =>
      collection.findOneAndUpdate(filter, update as UpdateFilter<Model>, {
        returnDocument: "before",
        ...sessionOptions,
      }),
    );
    if (!prev) {
      if (options?.expectedVersion !== undefined) {
        await this.assertNoVersionConflict(key, criteria);
      }
      return undefined;
    }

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
    const update = stampPartialUpdate(
      partialUpdate,
      resolveWriteTime(options),
      this.isVersioned,
    );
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
