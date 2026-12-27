export default abstract class AbstractConnection {
  abstract getConnection(): Promise<any>;

  abstract close(): Promise<void>;

  /** Whether the caller runs in a transaction, for a connection supporting them. */
  isInTransaction(): boolean {
    return false;
  }

  /**
   * Runs `callback` now, or once the transaction the caller runs in is committed:
   * never when it is aborted.
   */
  afterCommit(callback: () => void): void {
    callback();
  }
}
