import type {
  Query,
  QuerySubscription,
  ToServerMessage,
  ToServerQueryPayload,
  ToServerSubscribeQueryPayload,
} from "liwi-resources";
import { ResourcesServerError } from "liwi-resources";
import { Logger } from "nightingale-logger";
import type { RequestEvent } from "./ResourcesServerObserver.ts";
import type { ResourcesServerService } from "./ResourcesServerService.ts";
import type { ServiceResource, SubscribeHook } from "./ServiceResource.ts";
import { validateParams } from "./validateParams.ts";

const logger = new Logger("liwi:resources-websocket-client");

export type SubscriptionCallback = (
  subscriptionId: number,
  error: Error | null,
  result: any,
) => void;

export type MessageHandler = (
  message: ToServerMessage,
  subscriptionCallback: SubscriptionCallback,
) => Promise<unknown>;

export interface MessageHandlerOptions {
  /** Subscriptions open at once; one more is refused with `TOO_MANY_SUBSCRIPTIONS`. Unlimited by default. */
  maxSubscriptions?: number;
}

export interface SubscriptionAndSubscribeHook {
  subscription: QuerySubscription;
  subscribeHook?: SubscribeHook<any>;
  params?: any;
  resourceName: string;
  key: string;
  openedAt: number;
}

const logUnexpectedError = (
  error: Error | unknown,
  message: string,
  payload: unknown,
): void => {
  if (!(error instanceof ResourcesServerError)) {
    logger.error(message, {
      error,
      payload: process.env.NODE_ENV === "production" ? "redacted" : payload,
    });
  } else if (process.env.NODE_ENV !== "production") {
    logger.info(`ResourcesServerError in ${message}`, {
      code: error.code,
      message: error.message,
      payload,
    });
  }
};

/** `key` comes from the client: `constructor` and the like are not handlers */
const findHandler = <Handler>(
  handlers: Record<string, Handler>,
  key: string,
): Handler | undefined => (key in Object.prototype ? undefined : handlers[key]);

const isRequestType = (type: string): type is RequestEvent["type"] =>
  type === "do" ||
  type === "fetch" ||
  type === "fetchAndSubscribe" ||
  type === "subscribe";

interface CreatedQuery {
  query: Query<any, any>;
  params: unknown;
}

const isValidSubscriptionId = (subscriptionId: unknown): boolean =>
  typeof subscriptionId === "number" && subscriptionId > 0;

// oxlint-disable-next-line max-params
export const createMessageHandler = <AuthenticatedUser>(
  resourcesServerService: ResourcesServerService,
  authenticatedUser: AuthenticatedUser | null,
  allowSubscriptions: boolean,
  { maxSubscriptions = Infinity }: MessageHandlerOptions = {},
): {
  messageHandler: MessageHandler;
  close: () => void;
} => {
  const openedSubscriptions = allowSubscriptions
    ? new Map<number, SubscriptionAndSubscribeHook>()
    : null;
  let isClosed = false;
  const { observer } = resourcesServerService;

  const observe = (run: () => void): void => {
    try {
      run();
    } catch (error: unknown) {
      logger.error("observer failed", { error });
    }
  };

  const describeRequest = (
    message: ToServerMessage,
  ): Pick<RequestEvent, "key" | "resourceName"> => {
    const { resourceName, key, operationKey } = message.payload as {
      resourceName: string;
      key?: string;
      operationKey?: string;
    };
    const resource = resourcesServerService.serviceResources.get(resourceName);
    if (!resource) return { resourceName: undefined, key: undefined };
    const requestedKey = String(message.type === "do" ? operationKey : key);
    const handlers: Record<string, unknown> =
      message.type === "do" ? resource.operations : resource.queries;
    return {
      resourceName,
      key: findHandler(handlers, requestedKey) ? requestedKey : undefined,
    };
  };

  const observeRequest = (
    message: ToServerMessage,
    startedAt: number,
    error: unknown,
  ): void => {
    const { type } = message;
    if (!observer?.onRequest || !isRequestType(type)) return;
    const durationMs = performance.now() - startedAt;
    observe(() => {
      observer.onRequest?.({
        type,
        ...describeRequest(message),
        durationMs,
        error,
      });
    });
  };

  const getResource = (payload: {
    resourceName: string;
  }): ServiceResource<any, any> => {
    logger.debug("resource", {
      resourceName: payload.resourceName,
    });
    const resource = resourcesServerService.getServiceResource(
      payload.resourceName,
    );
    return resource;
  };

  const createQuery = async <
    Service extends ServiceResource<any, any>,
    Key extends string & keyof Service["queries"],
  >(
    payload: ToServerQueryPayload<Key>,
    resource: Service,
  ): Promise<CreatedQuery> => {
    if (!payload.key.startsWith("query")) {
      throw new Error("Invalid query key");
    }

    const createResourceQuery = findHandler(resource.queries, payload.key);
    if (!createResourceQuery) {
      throw new ResourcesServerError(
        "QUERY_NOT_FOUND",
        `Query not found: ${payload.key}`,
      );
    }

    const params = await validateParams(
      resource.paramsSchemas?.queries?.[payload.key],
      payload.params,
    );
    return {
      query: await createResourceQuery(params, authenticatedUser),
      params,
    };
  };

  const createSubscription = (
    type: "fetchAndSubscribe" | "subscribe",
    payload: ToServerSubscribeQueryPayload,
    resource: ServiceResource<any, any>,
    { query, params }: CreatedQuery,
    sendSubscriptionMessage: SubscriptionCallback,
  ): PromiseLike<null> => {
    if (!openedSubscriptions) {
      throw new Error("Subscriptions not allowed");
    }
    // the connection may close while the query is being created
    if (isClosed) {
      throw new ResourcesServerError(
        "CONNECTION_CLOSED",
        "Connection is closed",
      );
    }

    const { subscriptionId, resourceName, key } = payload;
    if (!isValidSubscriptionId(subscriptionId)) {
      throw new ResourcesServerError(
        "INVALID_SUBSCRIPTION_ID",
        "Invalid subscription id",
      );
    }
    if (openedSubscriptions.has(subscriptionId)) {
      const error = "Already have a watcher for this id. Cannot add a new one";
      logger.warn(error, { subscriptionId, key: payload.key });
      throw new ResourcesServerError("ALREADY_HAVE_WATCHER", error);
    }
    if (openedSubscriptions.size >= maxSubscriptions) {
      throw new ResourcesServerError(
        "TOO_MANY_SUBSCRIPTIONS",
        `Too many subscriptions, the limit is ${maxSubscriptions}`,
      );
    }

    const subscription = query[type]((error: Error | null, result: any) => {
      if (error) {
        logUnexpectedError(error, type, payload);
        observe(() => {
          observer?.onSubscriptionError?.({ resourceName, key, error });
        });
      }
      sendSubscriptionMessage(subscriptionId, error, result);
    });

    const subscribeHook = resource.subscribeHooks?.[payload.key];
    openedSubscriptions.set(subscriptionId, {
      subscription,
      subscribeHook,
      params: subscribeHook ? params : undefined,
      resourceName,
      key,
      openedAt: performance.now(),
    });
    observe(() => {
      observer?.onSubscriptionOpened?.({ resourceName, key });
    });
    if (subscribeHook) {
      subscribeHook.subscribed(authenticatedUser, params);
    }

    return subscription.then(() => null);
  };

  const unsubscribeSubscription = ({
    subscription,
    subscribeHook,
    params,
    resourceName,
    key,
    openedAt,
  }: SubscriptionAndSubscribeHook): void => {
    subscription.stop();
    observe(() => {
      observer?.onSubscriptionClosed?.({
        resourceName,
        key,
        durationMs: performance.now() - openedAt,
      });
    });
    if (subscribeHook) {
      subscribeHook.unsubscribed(authenticatedUser, params);
    }
  };

  const handleMessage: MessageHandler = async (
    message,
    subscriptionCallback,
  ): Promise<unknown> => {
    switch (message.type) {
      case "fetch": {
        try {
          const resource = getResource(message.payload);
          const { query } = await createQuery(message.payload, resource);
          return await query.fetch((result) => result);
        } catch (error) {
          logUnexpectedError(error, message.type, message.payload);
          throw error;
        }
      }
      case "fetchAndSubscribe": {
        try {
          const resource = getResource(message.payload);
          const createdQuery = await createQuery(message.payload, resource);

          return await createSubscription(
            "fetchAndSubscribe",
            message.payload,
            resource,
            createdQuery,
            subscriptionCallback,
          );
        } catch (error) {
          logUnexpectedError(error, message.type, message.payload);
          throw error;
        }
      }
      case "subscribe": {
        try {
          const resource = getResource(message.payload);
          const createdQuery = await createQuery(message.payload, resource);
          await createSubscription(
            "subscribe",
            message.payload,
            resource,
            createdQuery,
            subscriptionCallback,
          );
        } catch (error) {
          logUnexpectedError(error, message.type, message.payload);
          throw error;
        }
        return;
      }
      // case 'subscribe:changePayload': {
      //   break;
      // }
      case "subscribe:close": {
        if (!openedSubscriptions) {
          throw new Error("Subscriptions not allowed");
        }
        try {
          const { subscriptionId } = message.payload;
          const SubscriptionAndSubscribeHook =
            openedSubscriptions.get(subscriptionId);
          if (!SubscriptionAndSubscribeHook) {
            logger.warn("tried to unsubscribe non existing watcher", {
              subscriptionId,
            });
          } else {
            openedSubscriptions.delete(subscriptionId);
            unsubscribeSubscription(SubscriptionAndSubscribeHook);
          }
        } catch (error) {
          logUnexpectedError(error, message.type, message.payload);
        }
        return;
      }
      case "ping":
        return;
      case "do": {
        try {
          const resource = getResource(message.payload);
          const { operationKey, params } = message.payload;

          const operation = findHandler(resource.operations, operationKey);

          if (!operation) {
            throw new ResourcesServerError(
              "OPERATION_NOT_FOUND",
              `Operation not found: ${operationKey}`,
            );
          }

          // awaited here so that an async failure is logged below
          return await operation(
            await validateParams(
              resource.paramsSchemas?.operations?.[operationKey],
              params,
            ),
            authenticatedUser,
          );
        } catch (error) {
          logUnexpectedError(error, message.type, message.payload);
          throw error;
        }
      }
      default:
        throw new ResourcesServerError(
          "INVALID_MESSAGE_TYPE",
          "Invalid message type",
        );
    }
  };

  return {
    close: () => {
      isClosed = true;
      if (openedSubscriptions) {
        openedSubscriptions.forEach(unsubscribeSubscription);
        openedSubscriptions.clear();
      }
    },
    messageHandler: async (message, subscriptionCallback): Promise<unknown> => {
      const startedAt = performance.now();
      try {
        const result = await handleMessage(message, subscriptionCallback);
        observeRequest(message, startedAt, undefined);
        return result;
      } catch (error: unknown) {
        observeRequest(message, startedAt, error);
        throw error;
      }
    },
  };
};
