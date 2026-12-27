import type http from "node:http";
import type net from "node:net";
import { decode, encode } from "extended-json";
import type { ExtendedJsonValue } from "extended-json";
import type {
  AckError,
  ResourcesServerService,
  SubscriptionCallback,
  ToClientMessage,
  ToServerMessage,
} from "liwi-resources-server";
import {
  ResourcesServerError,
  createMessageHandler,
} from "liwi-resources-server";
import { Logger } from "nightingale-logger";
import type { WebSocket } from "ws";
import { WebSocketServer } from "ws";
import type { RateLimitOptions } from "./createRateLimiter.ts";
import { createRateLimiter } from "./createRateLimiter.ts";

export type { RateLimitOptions } from "./createRateLimiter.ts";

type GetAuthenticatedUser<AuthenticatedUser> = (
  request: http.IncomingMessage,
) => AuthenticatedUser | Promise<AuthenticatedUser | null> | null;

interface ExtendedWebSocket extends WebSocket {
  isAlive: boolean;
}

type IsConcernedUser<AuthenticatedUser> = (
  authenticatedUser: NonNullable<AuthenticatedUser>,
) => boolean;

export interface ResourcesWebsocketServer<AuthenticatedUser = unknown> {
  wss: WebSocketServer;
  close: () => void;
  /**
   * Terminates the connections of this server whose user matches, including the
   * ones still authenticating. Anonymous connections never match.
   */
  closeUserConnections: (
    isConcernedUser: IsConcernedUser<AuthenticatedUser>,
  ) => void;
}

export interface CreateWsServerOptions {
  /**
   * Largest message accepted from a client, in bytes. A larger one closes its connection.
   * @default 104857600 (100 MiB, the default of `ws`)
   */
  maxPayload?: number;
  /**
   * Answers 401 to the upgrade when `getAuthenticatedUser` resolves no user or throws.
   * @default false
   */
  requireAuthenticatedUser?: boolean;
  /**
   * Subscriptions a connection can have open at once; one more is refused with
   * `TOO_MANY_SUBSCRIPTIONS`.
   * @default unlimited
   */
  maxSubscriptions?: number;
  /**
   * Queries, operations and subscriptions a connection can send; one more is
   * refused with `TOO_MANY_REQUESTS`. A client opens all its subscriptions again
   * when it reconnects: `maxMessages` must cover them.
   * @default unlimited
   */
  rateLimit?: RateLimitOptions;
  /**
   * Bytes waiting to be sent to a client reading slower than it is sent to. Past
   * it, its connection is terminated: it reconnects and fetches the current state.
   * @default unlimited
   */
  maxBufferedAmount?: number;
}

const logger = new Logger("liwi:resources-websocket-server");

const isValidMessageId = (id: unknown): boolean =>
  id == null || (typeof id === "number" && id > 0);

const refuseUpgrade = (
  socket: net.Socket,
  status: "401 Unauthorized" | "404 Not Found",
): void => {
  socket.once("finish", () => socket.destroy());
  socket.end(
    `HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
  );
};

export const createWsServer = <AuthenticatedUser>(
  server: http.Server,
  path: string,
  resourcesServerService: ResourcesServerService,
  getAuthenticatedUser: GetAuthenticatedUser<AuthenticatedUser>,
  {
    maxPayload,
    requireAuthenticatedUser = false,
    maxSubscriptions,
    rateLimit,
    maxBufferedAmount = Infinity,
  }: CreateWsServerOptions = {},
): ResourcesWebsocketServer<AuthenticatedUser> => {
  const wss = new WebSocketServer({
    noServer: true,
    ...(maxPayload === undefined ? {} : { maxPayload }),
  });
  const authenticatedUsers = new WeakMap<
    WebSocket,
    NonNullable<AuthenticatedUser>
  >();
  /** for each upgrade being authenticated, the closes requested meanwhile */
  const closesDuringAuthentication = new Set<
    IsConcernedUser<AuthenticatedUser>[]
  >();

  wss.on(
    "connection",
    (ws: ExtendedWebSocket, authenticatedUser: AuthenticatedUser | null) => {
      ws.isAlive = true;
      const isRequestAccepted = rateLimit
        ? createRateLimiter(rateLimit)
        : () => true;

      const sendMessage = (
        type: ToClientMessage[0],
        id: ToClientMessage[1],
        error: ToClientMessage[2],
        result: ToClientMessage[3],
      ): void => {
        if (!id) throw new Error("Invalid id");
        logger.debug("sendMessage", { type, id, error, result });
        ws.send(encode([type, id, error, result]));
        if (ws.bufferedAmount > maxBufferedAmount) {
          logger.warn("client too slow, connection terminated", {
            bufferedAmount: ws.bufferedAmount,
          });
          ws.terminate();
        }
      };

      const createSafeError = (error: Error): AckError => {
        if (error instanceof ResourcesServerError) {
          return { code: error.code, message: error.message };
        }

        logger.error(error);

        return {
          code: "INTERNAL_SERVER_ERROR",
          message: "Internal Server Error",
        };
      };

      const sendAck = (
        id: number,
        error: Error | null,
        result?: ExtendedJsonValue,
      ): void => {
        sendMessage("ack", id, error && createSafeError(error), result);
      };

      const sendSubscriptionMessage: SubscriptionCallback = (
        subscriptionId: number,
        error: Error | null,
        result: ExtendedJsonValue,
      ): void => {
        try {
          sendMessage(
            "subscription",
            subscriptionId,
            error && createSafeError(error),
            result,
          );
        } catch (sendError: unknown) {
          logger.error("failed to send subscription message", {
            subscriptionId,
            error: sendError,
          });
        }
      };

      const { messageHandler, close } = createMessageHandler(
        resourcesServerService,
        authenticatedUser,
        true,
        { maxSubscriptions },
      );

      const handleDecodedMessage = async (
        message: ToServerMessage,
      ): Promise<void> => {
        try {
          // refusing `subscribe:close` would leave the subscription open
          if (message.type !== "subscribe:close" && !isRequestAccepted()) {
            throw new ResourcesServerError(
              "TOO_MANY_REQUESTS",
              "Too many requests",
            );
          }
          const result = await messageHandler(message, sendSubscriptionMessage);
          if (message.id != null) {
            sendAck(message.id, null, result as ExtendedJsonValue);
          }
        } catch (error: unknown) {
          if (message.id == null) {
            logger.notice("message without id failed", { error });
          } else {
            sendAck(message.id, error as Error);
          }
        }
      };

      ws.on("pong", () => {
        ws.isAlive = true;
      });

      ws.on("close", (code, data) => {
        const reason = data.toString();
        logger.debug("closed", { code, reason });
        close();
      });

      ws.on("error", (error) => {
        logger.error("ws error", { error });
      });

      ws.on("message", (data, isBinary): void => {
        if (isBinary) return;

        // oxlint-disable-next-line typescript/no-base-to-string
        const message = data.toString();

        if (message === "close") return;

        if (typeof message !== "string") {
          logger.warn("got non string message");
          return;
        }

        try {
          const [type, id, payload] =
            decode<
              [
                ToServerMessage["type"],
                ToServerMessage["id"],
                ToServerMessage["payload"],
              ]
            >(message);
          logger.debug("received", { type, id, payload });
          if (!isValidMessageId(id)) {
            logger.notice("invalid message id");
            return;
          }
          handleDecodedMessage({ type, id, payload } as ToServerMessage).catch(
            (error: unknown) => {
              logger.error("failed to answer message", { type, id, error });
            },
          );
        } catch {
          logger.notice("invalid message", { length: message.length });
        }
      });

      ws.send("connection-ack");
    },
  );

  // https://www.npmjs.com/package/ws#how-to-detect-and-close-broken-connections
  const interval = setInterval(() => {
    wss.clients.forEach((ws: WebSocket) => {
      const extWs = ws as ExtendedWebSocket;

      if (!extWs.isAlive) {
        ws.terminate();
        return;
      }

      extWs.isAlive = false;
      ws.ping(null, undefined);
    });
  }, 60 * 1000);

  const resolveAuthenticatedUser = async (
    request: http.IncomingMessage,
  ): Promise<AuthenticatedUser | null> => {
    try {
      return await getAuthenticatedUser(request);
    } catch (error: unknown) {
      logger.warn("getAuthenticatedUser threw an error, use null instead.", {
        error,
      });
      return null;
    }
  };

  const authenticateAndUpgrade = async (
    request: http.IncomingMessage,
    socket: net.Socket,
    upgradeHead: Buffer,
  ): Promise<void> => {
    const requestedCloses: IsConcernedUser<AuthenticatedUser>[] = [];
    closesDuringAuthentication.add(requestedCloses);
    // before the handshake: no frame is read, and no close is missed, while the
    // "connection" listeners are not attached yet
    const authenticatedUser = await resolveAuthenticatedUser(request);
    closesDuringAuthentication.delete(requestedCloses);
    if (requireAuthenticatedUser && authenticatedUser == null) {
      refuseUpgrade(socket, "401 Unauthorized");
      return;
    }
    // the user may have been resolved from what the close just revoked
    if (
      authenticatedUser != null &&
      requestedCloses.some((isConcernedUser) =>
        isConcernedUser(authenticatedUser),
      )
    ) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, upgradeHead, (ws) => {
      if (authenticatedUser != null) {
        authenticatedUsers.set(ws, authenticatedUser);
      }
      wss.emit("connection", ws, authenticatedUser);
    });
  };

  const handleUpgrade = (
    request: http.IncomingMessage,
    socket: net.Socket,
    upgradeHead: Buffer,
  ): void => {
    // node removes its own listener before emitting "upgrade": without one, a
    // client resetting the connection throws
    socket.on("error", (error) => {
      logger.debug("socket error", { error });
    });

    if (request.url !== path) {
      const canAnotherListenerAnswer = server.listenerCount("upgrade") > 1;
      if (!canAnotherListenerAnswer) refuseUpgrade(socket, "404 Not Found");
      return;
    }

    authenticateAndUpgrade(request, socket, upgradeHead).catch(
      (error: unknown) => {
        logger.error("failed to upgrade", { error });
        socket.destroy();
      },
    );
  };

  server.on("upgrade", handleUpgrade);

  return {
    wss,
    close(): void {
      wss.close();
      for (const ws of wss.clients) {
        ws.terminate();
      }
      server.removeListener("upgrade", handleUpgrade);
      clearInterval(interval);
    },
    closeUserConnections(isConcernedUser): void {
      for (const requestedCloses of closesDuringAuthentication) {
        requestedCloses.push(isConcernedUser);
      }
      for (const ws of wss.clients) {
        const authenticatedUser = authenticatedUsers.get(ws);
        if (
          authenticatedUser !== undefined &&
          isConcernedUser(authenticatedUser)
        ) {
          ws.terminate();
        }
      }
    },
  };
};
