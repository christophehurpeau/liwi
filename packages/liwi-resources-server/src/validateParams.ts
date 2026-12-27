import { ResourcesServerError } from "liwi-resources";
import type { StandardSchema, StandardSchemaIssue } from "./StandardSchema.ts";

const formatIssue = ({ message, path = [] }: StandardSchemaIssue): string => {
  const formattedPath = path
    .map((segment) =>
      String(typeof segment === "object" ? segment.key : segment),
    )
    .join(".");
  return formattedPath ? `${formattedPath}: ${message}` : message;
};

/** The value the schema outputs, so its defaults, coercions and stripped keys apply. */
export const validateParams = async (
  schema: StandardSchema<any, any> | undefined,
  params: unknown,
): Promise<unknown> => {
  if (!schema) return params;
  const result = await schema["~standard"].validate(params);
  if (result.issues) {
    throw new ResourcesServerError(
      "INVALID_PARAMS",
      `Invalid params: ${result.issues.map(formatIssue).join("; ")}`,
    );
  }
  return result.value;
};
