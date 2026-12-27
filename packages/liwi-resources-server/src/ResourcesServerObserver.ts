export interface RequestEvent {
  type: "do" | "fetch" | "fetchAndSubscribe" | "subscribe";
  /**
   * `undefined` when there is no such resource: a name made up by a client never
   * becomes a metric label.
   */
  resourceName: string | undefined;
  /** The query or operation, `undefined` when there is none. */
  key: string | undefined;
  /** Until the result, which for `fetchAndSubscribe` is the initial one. */
  durationMs: number;
  /** What the query or operation threw, `undefined` when it succeeded. */
  error: unknown;
}

export interface SubscriptionEvent {
  resourceName: string;
  key: string;
}

export interface SubscriptionClosedEvent extends SubscriptionEvent {
  durationMs: number;
}

export interface SubscriptionErrorEvent extends SubscriptionEvent {
  error: Error;
}

/**
 * Told what every transport of a `ResourcesServerService` does, for metrics and
 * traces. Params, results and users are never passed. What it throws is logged.
 */
export interface ResourcesServerObserver {
  onRequest?: (event: RequestEvent) => void;
  onSubscriptionOpened?: (event: SubscriptionEvent) => void;
  /** Once per opened subscription, whether the client closed it or left. */
  onSubscriptionClosed?: (event: SubscriptionClosedEvent) => void;
  /** An open subscription failed to compute a change. */
  onSubscriptionError?: (event: SubscriptionErrorEvent) => void;
}
