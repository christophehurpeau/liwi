import { AsyncLocalStorage } from "node:async_hooks";
import { AbstractConnection } from "liwi-store";
import mongodb from "mongodb";
import { Logger } from "nightingale-logger";
import type { TransactionAttempt } from "./transactions/createTransactionAttempt.ts";
import { createTransactionAttempt } from "./transactions/createTransactionAttempt.ts";

const logger = new Logger("liwi:mongo:MongoConnection");

export interface MongoConfig {
  host?: string;
  port?: number | string;
  database: string;
  user?: string;
  password?: string;
  authSource?: string;
  /** Options of the driver's `MongoClient`: TLS, pool size, timeouts... */
  options?: mongodb.MongoClientOptions;
}

export interface MongoUriConfig {
  /** `mongodb://` or `mongodb+srv://`, with the database: `mongodb+srv://user:password@host/database`. */
  uri: string;
  /** Options of the driver's `MongoClient`: TLS, pool size, timeouts... */
  options?: mongodb.MongoClientOptions;
}

export interface MongoClientConfig {
  /** Used as is, connected or connecting: `close()` closes it. */
  client: mongodb.MongoClient;
}

interface BuildMongoConnectionStringParams extends MongoConfig {
  redactCredentials: boolean;
}

export const buildMongoConnectionString = ({
  host = "localhost",
  port = "27017",
  database,
  user,
  password,
  authSource,
  redactCredentials,
}: BuildMongoConnectionStringParams): string =>
  `mongodb://${
    user
      ? `${
          redactCredentials
            ? `${user.slice(0, 2)}[redacted]`
            : encodeURIComponent(user)
        }:${
          redactCredentials ? "[redacted]" : encodeURIComponent(password ?? "")
        }@`
      : ""
  }${host}:${port}/${encodeURIComponent(database)}${
    authSource ? `?authSource=${encodeURIComponent(authSource)}` : ""
  }`;

const redactUri = (uri: string): string =>
  uri.replace(/\/\/[^/@]*@/, "//[redacted]@").replace(/\?.*$/s, "");

const hasDatabase = (uri: string): boolean =>
  /^mongodb(?:\+srv)?:\/\/[^/?]+\/[^?]+/.test(uri);

const getUris = (
  config: MongoConfig | MongoUriConfig,
): { uri: string; redactedUri: string } => {
  if ("uri" in config) {
    // the driver would silently use the database `test`
    if (!hasDatabase(config.uri)) throw new Error("Missing database in uri");
    return { uri: config.uri, redactedUri: redactUri(config.uri) };
  }
  if (!config.database) throw new Error("Missing config database");
  return {
    uri: buildMongoConnectionString({ ...config, redactCredentials: false }),
    redactedUri: buildMongoConnectionString({
      ...config,
      redactCredentials: true,
    }),
  };
};

/**
 * Connects from its construction. When that fails, the error is logged and rejects
 * the operations waiting for the connection; the next one tries again. Once
 * connected, the driver reconnects by itself.
 */
export default class MongoConnection extends AbstractConnection {
  private readonly createClient: () => Promise<mongodb.MongoClient>;

  private client?: mongodb.MongoClient;

  private connecting?: Promise<mongodb.MongoClient>;

  private isClosed = false;

  private readonly attempts = new AsyncLocalStorage<TransactionAttempt>();

  constructor(config: MongoClientConfig | MongoConfig | MongoUriConfig) {
    super();

    if ("client" in config) {
      this.createClient = () => Promise.resolve(config.client);
      this.client = config.client;
      return;
    }

    const { uri, redactedUri } = getUris(config);
    this.createClient = async () => {
      logger.info("connecting", { uri: redactedUri });
      try {
        const client = await mongodb.MongoClient.connect(uri, config.options);
        logger.info("connected", { uri: redactedUri });
        return client;
      } catch (error: unknown) {
        logger.error("not connected", { uri: redactedUri, error });
        throw error;
      }
    };
    // already logged, and it rejects whoever needs the connection
    this.getConnection().catch(() => {});
  }

  getConnection(): Promise<mongodb.MongoClient> {
    if (this.isClosed) return Promise.reject(new Error("Connection closed"));
    if (this.client) return Promise.resolve(this.client);
    this.connecting ??= this.createClient().then(
      (client) => {
        this.client = client;
        return client;
      },
      (error: unknown) => {
        this.connecting = undefined;
        throw error;
      },
    );
    return this.connecting;
  }

  /**
   * Runs `callback` in a transaction: every operation it does through a store of
   * this connection is part of it, whatever the function calling it. Commits once
   * it resolves, aborts and rejects when it rejects. The driver runs it again on a
   * write conflict, so it must have no other side effect: do them in
   * `afterCommit`. In a transaction, joins it. Requires a replica set.
   */
  async withTransaction<Result>(
    callback: (session: mongodb.ClientSession) => Promise<Result>,
    options?: mongodb.TransactionOptions,
  ): Promise<Result> {
    const currentAttempt = this.getTransactionAttempt();
    if (currentAttempt && !currentAttempt.isEnded()) {
      return callback(currentAttempt.session);
    }

    const client = await this.getConnection();
    const session = client.startSession();
    let committedAttempt: TransactionAttempt | undefined;
    let result: Result;
    try {
      result = await session.withTransaction(() => {
        const attempt = createTransactionAttempt(session);
        committedAttempt = attempt;
        return this.attempts.run(attempt, async () => {
          try {
            return await callback(session);
          } finally {
            await attempt.end();
          }
        });
      }, options);
    } finally {
      await session.endSession();
    }

    committedAttempt?.getAfterCommitCallbacks().forEach((afterCommit) => {
      try {
        afterCommit();
      } catch (error: unknown) {
        // rejecting would tell that the transaction failed
        logger.error("afterCommit callback failed", { error });
      }
    });
    return result;
  }

  /** The one the caller runs in, or was started from when it has ended. */
  getTransactionAttempt(): TransactionAttempt | undefined {
    return this.attempts.getStore();
  }

  override isInTransaction(): boolean {
    return this.getTransactionAttempt()?.isEnded() === false;
  }

  override afterCommit(callback: () => void): void {
    const attempt = this.getTransactionAttempt();
    if (attempt && !attempt.isEnded()) attempt.afterCommit(callback);
    else callback();
  }

  async close(): Promise<void> {
    this.isClosed = true;
    const client =
      this.client ?? (await this.connecting?.catch(() => undefined));
    this.client = undefined;
    await client?.close();
  }
}
