import type { ClientSession } from "mongodb";
import { guardUnsupported } from "./guardUnsupported.ts";

type UndoWrite = () => void;

const undoLogs = new WeakMap<object, UndoWrite[]>();

/** Where a collection records how to undo the writes made with `session`, while in a transaction. */
export const getUndoLog = (
  session: object | undefined,
): UndoWrite[] | undefined => session && undoLogs.get(session);

/** Writes apply at once, and are undone when the callback fails. */
export const createMemorySession = (): ClientSession => {
  const target: Record<string, unknown> = {
    endSession: () => Promise.resolve(),
  };
  const session = guardUnsupported(
    target,
    "session",
  ) as unknown as ClientSession;

  target.withTransaction = async <Result>(
    run: (transactionSession: ClientSession) => Promise<Result>,
  ): Promise<Result> => {
    const undoLog: UndoWrite[] = [];
    undoLogs.set(session, undoLog);
    try {
      return await run(session);
    } catch (error: unknown) {
      undoLog.toReversed().forEach((undoWrite) => {
        undoWrite();
      });
      throw error;
    } finally {
      undoLogs.delete(session);
    }
  };

  return session;
};
