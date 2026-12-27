import type { ServiceInterface } from "liwi-resources";
import type { StandardSchema } from "./StandardSchema.ts";

export interface SubscribeHook<LoggedInUser = unknown, P = unknown> {
  subscribed: (loggedInUser: LoggedInUser | undefined, params: P) => void;
  unsubscribed: (loggedInUser: LoggedInUser | undefined, params: P) => void;
}

type ParamsSchemas<Handlers extends Record<keyof Handlers, any>> = {
  [P in keyof Handlers]?: StandardSchema<any, Parameters<Handlers[P]>[0]>;
};

// oxlint-disable-next-line typescript/consistent-type-definitions
export type ServiceResource<
  ClientService extends ServiceInterface<any, any>,
  LoggedInUser = unknown,
> = {
  queries: {
    [P in keyof ClientService["queries"]]: (
      params: Parameters<ClientService["queries"][P]>[0],
      loggedInUser: LoggedInUser | undefined,
    ) =>
      | Promise<ReturnType<ClientService["queries"][P]>>
      | ReturnType<ClientService["queries"][P]>;
  };
  /**
   * Checks the params a client sends, which can be anything whatever their type
   * says: invalid ones are refused with `INVALID_PARAMS`, and the query or
   * operation receives what its schema outputs.
   */
  paramsSchemas?: {
    queries?: ParamsSchemas<ClientService["queries"]>;
    operations?: ParamsSchemas<ClientService["operations"]>;
  };
  subscribeHooks?: {
    [P in keyof ClientService["queries"]]?: SubscribeHook<
      LoggedInUser,
      Parameters<ClientService["queries"][P]>[0]
    >;
  };
  operations: {
    [P in keyof ClientService["operations"]]: (
      params: Parameters<ClientService["operations"][P]>[0],
      loggedInUser: LoggedInUser | undefined,
    ) => ReturnType<ClientService["operations"][P]>;
  };
};
