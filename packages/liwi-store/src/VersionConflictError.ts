/** Nothing was written: the stored document changed since the version the write is based on. */
export default class VersionConflictError extends Error {
  constructor(message = "Version conflict") {
    super(message);
    this.name = "VersionConflictError";
  }
}
