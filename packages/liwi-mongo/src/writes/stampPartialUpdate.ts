import { ProtectedFieldUpdateError } from "liwi-store";
import type { BaseModel, Update } from "liwi-store";

type ProtectedField = "_version" | "created" | "updated";

const updatedOverrideOperators: ReadonlySet<string> = new Set([
  "$set",
  "$currentDate",
  "$max",
]);

const getProtectedFields = (isVersioned: boolean): ProtectedField[] => [
  "created",
  "updated",
  ...(isVersioned ? (["_version"] as const) : []),
];

const findProtectedField = (
  protectedFields: ProtectedField[],
  path: string,
): ProtectedField | undefined =>
  protectedFields.find(
    (field) => path === field || path.startsWith(`${field}.`),
  );

const listTouchedPaths = (
  operator: string,
  fields: Record<string, unknown>,
): string[] => {
  const keys = Object.keys(fields);
  if (operator !== "$rename") return keys;
  const renameTargets = Object.values(fields).filter(
    (target): target is string => typeof target === "string",
  );
  return [...keys, ...renameTargets];
};

const protectionReasons: Record<ProtectedField, string> = {
  created: "created is set on insert and never updated",
  updated: "updated can only be set with $set, $currentDate or $max",
  _version: "every write increments it",
};

const describeRejection = (
  field: ProtectedField,
  operator: string,
  path: string,
): string => `Cannot use ${operator} on "${path}": ${protectionReasons[field]}`;

const validateProtectedFields = <Model extends BaseModel>(
  update: Update<Model>,
  isVersioned: boolean,
): { isUpdatedSetByCaller: boolean } => {
  const protectedFields = getProtectedFields(isVersioned);
  let isUpdatedSetByCaller = false;
  const operations = Object.entries(
    update as Record<string, Record<string, unknown> | undefined>,
  );

  for (const [operator, fields] of operations) {
    if (!fields) continue;
    for (const path of listTouchedPaths(operator, fields)) {
      const field = findProtectedField(protectedFields, path);
      if (!field) continue;
      if (
        field === "updated" &&
        path === "updated" &&
        updatedOverrideOperators.has(operator)
      ) {
        isUpdatedSetByCaller = true;
        continue;
      }
      throw new ProtectedFieldUpdateError(
        describeRejection(field, operator, path),
      );
    }
  }

  return { isUpdatedSetByCaller };
};

/**
 * Throws `ProtectedFieldUpdateError` when the update touches `created`, or touches
 * `updated` with an operator other than `$set`, `$currentDate` or `$max`.
 * Otherwise returns the update with `updated` set to `now`, unless the caller sets
 * `updated` itself or `now` is `undefined`. For a versioned store, also protects and
 * increments `_version`. The caller's update is never mutated.
 */
export const stampPartialUpdate = <Model extends BaseModel>(
  update: Update<Model>,
  now: Date | undefined,
  isVersioned = false,
): Update<Model> => {
  const { isUpdatedSetByCaller } = validateProtectedFields(update, isVersioned);
  const isStampNeeded = !isUpdatedSetByCaller && now !== undefined;
  if (!isStampNeeded && !isVersioned) return update;

  const stamped: Update<Model> = { ...update };
  if (isStampNeeded) {
    const $set: Record<string, unknown> = { ...update.$set, updated: now };
    stamped.$set = $set as Update<Model>["$set"];
  }
  if (isVersioned) {
    const $inc: Record<string, unknown> = { ...update.$inc, _version: 1 };
    stamped.$inc = $inc as Update<Model>["$inc"];
  }
  return stamped;
};
