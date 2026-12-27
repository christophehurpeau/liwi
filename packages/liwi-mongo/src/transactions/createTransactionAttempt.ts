import type { ClientSession } from "mongodb";

/** One run of the callback of a transaction, which the driver may run again. */
export interface TransactionAttempt {
  readonly session: ClientSession;
  readonly isEnded: () => boolean;
  /**
   * Runs the operations one after the other: a transaction does not support
   * parallel ones, `Promise.all` in the callback included. Rejects once ended: the
   * operation would silently be done out of the transaction.
   */
  readonly run: <Result>(
    operation: (session: ClientSession) => Promise<Result>,
  ) => Promise<Result>;
  readonly afterCommit: (callback: () => void) => void;
  readonly getAfterCommitCallbacks: () => readonly (() => void)[];
  /** Resolves once the operation being run, if any, is settled. */
  readonly end: () => Promise<void>;
}

export const createTransactionAttempt = (
  session: ClientSession,
): TransactionAttempt => {
  const afterCommitCallbacks: (() => void)[] = [];
  let isEnded = false;
  let lastOperation: Promise<unknown> = Promise.resolve();

  return {
    session,
    isEnded: () => isEnded,
    run: (operation) => {
      const result = lastOperation.then(() => {
        if (isEnded) {
          throw new Error(
            "The transaction has ended: await every operation in its callback, or start it with afterCommit",
          );
        }
        return operation(session);
      });
      lastOperation = result.catch(() => {});
      return result;
    },
    afterCommit: (callback) => {
      afterCommitCallbacks.push(callback);
    },
    getAfterCommitCallbacks: () => afterCommitCallbacks,
    end: async () => {
      isEnded = true;
      await lastOperation;
    },
  };
};
