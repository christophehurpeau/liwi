export interface RateLimitOptions {
  /** Messages accepted at once, and per interval on average. */
  maxMessages: number;
  intervalMs: number;
}

/** Token bucket: refilled continuously, so no burst of twice the limit around an interval. */
export const createRateLimiter = ({
  maxMessages,
  intervalMs,
}: RateLimitOptions): (() => boolean) => {
  let availableMessages = maxMessages;
  let refilledAt = performance.now();

  return () => {
    const now = performance.now();
    availableMessages = Math.min(
      maxMessages,
      availableMessages + ((now - refilledAt) * maxMessages) / intervalMs,
    );
    refilledAt = now;
    if (availableMessages < 1) return false;
    availableMessages -= 1;
    return true;
  };
};
