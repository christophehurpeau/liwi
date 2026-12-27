/**
 * The part of the Standard Schema interface (https://standardschema.dev) used to
 * validate, copied as the specification allows: any library implementing it (zod,
 * valibot, arktype...) fits, without a dependency.
 */
export interface StandardSchema<Input = unknown, Output = Input> {
  readonly "~standard": {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (
      value: unknown,
    ) => Promise<StandardSchemaResult<Output>> | StandardSchemaResult<Output>;
    readonly types?:
      | { readonly input: Input; readonly output: Output }
      | undefined;
  };
}

export type StandardSchemaResult<Output> =
  | { readonly issues: readonly StandardSchemaIssue[] }
  | { readonly value: Output; readonly issues?: undefined };

export interface StandardSchemaIssue {
  readonly message: string;
  readonly path?:
    | readonly (PropertyKey | { readonly key: PropertyKey })[]
    | undefined;
}
