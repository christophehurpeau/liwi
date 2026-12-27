import Backoff from "backo2";
import type { ConnectionStates } from "liwi-resources-client";
import { detectVisibilitySource } from "./detectVisibilitySource.ts";
import { isUnrecoverableFailure } from "./isUnrecoverableFailure.ts";
import { listenHandshakeStatus } from "./listenHandshakeStatus.ts";
import type {
  ConnectionFailure,
  ConnectionFailureCause,
  HandshakeStatus,
  VisibilitySource,
  WebSocketCloseEvent,
  WebSocketConstructorLike,
  WebSocketLike,
  WebSocketMessageEvent,
} from "./types.ts";

export type StateChangeListener = (newState: ConnectionStates) => void;

export type StateChangeListenerCreator = (
  listener: StateChangeListener,
) => () => void;

export interface SimpleWebsocketClientOptions {
  url: string;
  protocols?: string[] | string;
  /**
   * How long the server has to accept a connection, then to answer a ping, before
   * the connection is dropped and retried (ms). `0` waits forever.
   * @default 20000
   */
  timeout?: number;
  reconnection?: boolean;
  reconnectionDelayMin?: number;
  reconnectionDelayMax?: number;
  /** Failed attempts in a row before giving up: the state is then `closed`. */
  reconnectionAttempts?: number;
  /**
   * A ping is sent after this long without any message, to detect a connection
   * lost without being closed (ms). `0` sends none.
   * @default 30000
   */
  inactivityTimeout?: number;
  /** Must make the server answer with any message. No ping without it. */
  sendPing?: () => void;
  webSocketImplementation?: WebSocketConstructorLike;
  thirdWebsocketArgument?: unknown;
  getThirdWebsocketArgument?: () => unknown;
  visibilitySource?: VisibilitySource | false;
  onMessage: (message: WebSocketMessageEvent) => void;
  onError?: (event: unknown) => void;
  onConnectionFailure?: (failure: ConnectionFailure) => void;
}

export interface WebsocketTransport {
  connect: () => void;
  close: () => void;
  isConnected: () => boolean;
  sendMessage: (message: string) => void;
  listenStateChange: StateChangeListenerCreator;
}

type Timeouts = "inactivity" | "maxConnect" | "tryReconnect";

type TimeoutHandle = ReturnType<typeof setTimeout>;

const ABNORMAL_CLOSURE_CODE = 1006;

/** In node, the socket alone keeps the process alive: these timers only watch it. */
const unrefTimeout = (timeout: TimeoutHandle): TimeoutHandle => {
  (timeout as { unref?: () => void }).unref?.();
  return timeout;
};

const resolveWebSocketImplementation = (
  webSocketImplementation: WebSocketConstructorLike | undefined,
): WebSocketConstructorLike => {
  if (webSocketImplementation) return webSocketImplementation;

  const { WebSocket: globalWebSocket } = globalThis as {
    WebSocket?: WebSocketConstructorLike;
  };
  if (!globalWebSocket) {
    throw new Error(
      "No WebSocket implementation found, pass `webSocketImplementation`",
    );
  }
  return globalWebSocket;
};

export default function createSimpleWebsocketClient({
  url,
  protocols,
  timeout = 20 * 1000,
  reconnection = true,
  reconnectionDelayMin = 1000,
  reconnectionDelayMax = 30 * 1000,
  reconnectionAttempts = Infinity,
  inactivityTimeout = 30 * 1000,
  sendPing,
  webSocketImplementation,
  thirdWebsocketArgument,
  getThirdWebsocketArgument,
  visibilitySource,
  onMessage,
  onError,
  onConnectionFailure,
}: SimpleWebsocketClientOptions): WebsocketTransport {
  let ws: WebSocketLike | null = null;
  let currentState: ConnectionStates = "closed";
  let isConnected = false;
  const stateChangeListeners = new Set<StateChangeListener>();

  const visibility =
    visibilitySource === false
      ? undefined
      : (visibilitySource ?? detectVisibilitySource());

  const backoff = new Backoff({
    min: reconnectionDelayMin,
    max: reconnectionDelayMax,
    factor: 1.2,
  });

  const timeouts: Record<Timeouts, TimeoutHandle | null> = {
    maxConnect: null,
    tryReconnect: null,
    inactivity: null,
  };

  const setCurrentState = (newState: ConnectionStates): void => {
    if (currentState === newState) return;
    currentState = newState;
    isConnected = currentState === "connected";
    stateChangeListeners.forEach((listener) => {
      listener(newState);
    });
  };

  const clearInternalTimeout = (timeoutKey: Timeouts): void => {
    const currentTimeout = timeouts[timeoutKey];
    if (currentTimeout) {
      clearTimeout(currentTimeout);
      timeouts[timeoutKey] = null;
    }
  };

  const closeWebsocket = (): void => {
    clearInternalTimeout("inactivity");
    if (ws) {
      clearInternalTimeout("maxConnect");
      clearInternalTimeout("tryReconnect");
      const closingWebsocket = ws;
      ws = null;
      setCurrentState("closed");
      closingWebsocket.close();
    }
  };

  let tryReconnect: (() => void) | undefined;

  const connect = (): void => {
    const WebSocketImplementation = resolveWebSocketImplementation(
      webSocketImplementation,
    );
    const thirdArgument = getThirdWebsocketArgument
      ? getThirdWebsocketArgument()
      : thirdWebsocketArgument;
    const webSocket: WebSocketLike = thirdArgument
      ? new WebSocketImplementation(url, protocols, thirdArgument)
      : new WebSocketImplementation(url, protocols);
    ws = webSocket;
    clearInternalTimeout("maxConnect");
    clearInternalTimeout("inactivity");
    setCurrentState("connecting");

    let handshakeStatus: HandshakeStatus | undefined;
    let failureHandled = false;
    // its late events are not about the current connection anymore
    let isDropped = false;

    listenHandshakeStatus(webSocket, (receivedHandshakeStatus) => {
      handshakeStatus = receivedHandshakeStatus;
    });

    const buildFailureCause = (
      closeEvent: WebSocketCloseEvent | undefined,
    ): ConnectionFailureCause => {
      if (handshakeStatus) return { type: "handshake", ...handshakeStatus };
      return {
        type: "close",
        code: closeEvent?.code ?? ABNORMAL_CLOSURE_CODE,
        reason: closeEvent?.reason ?? "",
        wasClean: closeEvent?.wasClean ?? false,
      };
    };

    const handleConnectionFailure = (
      closeEvent: WebSocketCloseEvent | undefined,
    ): void => {
      if (failureHandled) return;
      failureHandled = true;
      if (ws !== webSocket || currentState === "closed") return;
      clearInternalTimeout("maxConnect");
      clearInternalTimeout("inactivity");

      const reconnectAfterFailure = tryReconnect;
      const cause = buildFailureCause(closeEvent);
      const willReconnect =
        reconnectAfterFailure !== undefined &&
        backoff.attempts < reconnectionAttempts &&
        !isUnrecoverableFailure(cause);

      if (onConnectionFailure) {
        onConnectionFailure({ ...cause, willReconnect });
      }

      if (!willReconnect) {
        closeWebsocket();
      } else if (visibility?.isHidden()) {
        setCurrentState("wait-for-visibility");
      } else {
        reconnectAfterFailure();
      }
    };

    const dropConnection = (reason: string): void => {
      isDropped = true;
      handleConnectionFailure({
        code: ABNORMAL_CLOSURE_CODE,
        reason,
        wasClean: false,
      });
      webSocket.close();
    };

    const watchInactivity = (): void => {
      if (!sendPing || !inactivityTimeout) return;
      clearInternalTimeout("inactivity");
      timeouts.inactivity = unrefTimeout(
        setTimeout(() => {
          if (timeout) {
            timeouts.inactivity = unrefTimeout(
              setTimeout(() => {
                dropConnection("inactivity timeout");
              }, timeout),
            );
          }
          sendPing();
        }, inactivityTimeout),
      );
    };

    if (timeout) {
      timeouts.maxConnect = unrefTimeout(
        setTimeout(() => {
          dropConnection("connection timeout");
        }, timeout),
      );
    }

    webSocket.addEventListener("close", (event): void => {
      handleConnectionFailure(event as WebSocketCloseEvent);
    });

    webSocket.addEventListener("message", (event): void => {
      if (isDropped || ws !== webSocket) return;
      const message = event as WebSocketMessageEvent;
      watchInactivity();
      if (message.data === "connection-ack") {
        backoff.reset();
        clearInternalTimeout("maxConnect");
        setCurrentState("connected");
      } else {
        onMessage(message);
      }
    });

    webSocket.addEventListener("error", (event): void => {
      if (isDropped) return;
      if (onError) {
        onError(event);
      } else {
        console.error("ws error", event);
      }
      handleConnectionFailure(undefined);
    });
  };

  if (reconnection) {
    tryReconnect = () => {
      if (currentState === "reconnect-scheduled") {
        return;
      }

      setCurrentState("reconnect-scheduled");
      clearInternalTimeout("tryReconnect");
      const delay = backoff.duration();
      timeouts.tryReconnect = setTimeout(() => {
        connect();
      }, delay);
    };
  }

  const visibilityChangeHandler: (() => void) | undefined =
    !tryReconnect || !visibility
      ? undefined
      : () => {
          if (visibility.isHidden()) {
            if (currentState === "reconnect-scheduled") {
              setCurrentState("wait-for-visibility");
              clearInternalTimeout("tryReconnect");
            }
            return;
          }
          if (currentState !== "wait-for-visibility") return;

          if (tryReconnect) {
            backoff.reset();
            tryReconnect();
          }
        };

  const listenVisibilityChange = (): (() => void) | undefined =>
    visibility && visibilityChangeHandler
      ? visibility.listen(visibilityChangeHandler)
      : undefined;

  let unlistenVisibilityChange = listenVisibilityChange();

  const wsTransport: WebsocketTransport = {
    connect() {
      backoff.reset();
      // `close()` stopped listening
      unlistenVisibilityChange ??= listenVisibilityChange();
      connect();
    },

    close() {
      if (ws) {
        if (currentState === "connected") {
          ws.send("close");
        }
        closeWebsocket();
      }
      if (unlistenVisibilityChange) {
        unlistenVisibilityChange();
        unlistenVisibilityChange = undefined;
      }
    },

    isConnected() {
      return isConnected;
    },

    sendMessage(message): void {
      if (!ws) throw new Error("Cannot send message");
      ws.send(message);
    },

    listenStateChange: (listener) => {
      stateChangeListeners.add(listener);
      return (): void => {
        stateChangeListeners.delete(listener);
      };
    },
  };

  return wsTransport;
}
