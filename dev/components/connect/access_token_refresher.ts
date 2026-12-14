/**
 * The access token is refreshed this long before it expires (at most).
 */
export const REFRESH_BEFORE_EXPIRY_MS = 60_000;

/** setTimeout does not support delays longer than ~24.8 days. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

export interface AccessTokenRefresherOptions {
  /**
   * Refreshes the access token and returns its new expiry time (if known).
   */
  refresh: () => Promise<Date | undefined>;

  /**
   * Called (once per failed refresh) if refreshing the access token failed
   * while a request needed a new access token, e.g. to redirect the user to
   * the login page. It is not called if a proactive refresh failed since the
   * user may still be able to continue (e.g. temporary network errors).
   */
  onRefreshFailed?: (err: unknown) => void;

  /** Defaults to Date.now, may be replaced in tests. */
  now?: () => number;

  /**
   * Whether to refresh an expiring token when the page becomes visible or
   * the browser comes back online. Timers do not run while a device is
   * suspended so the token might have expired in the meantime.
   */
  listenToPageEvents?: boolean;
}

/**
 * Keeps the access token of the user fresh.
 *
 * The access and refresh tokens are stored in cookies that are shared by all
 * services, so a single instance is shared by all transports:
 *
 *  - Concurrent refresh requests (e.g. multiple requests failing with
 *    Unauthenticated at the same time) share a single RefreshToken call.
 *  - Once the expiry time of the access token is known (see setExpiry), the
 *    token is refreshed proactively shortly before it expires. This does not
 *    depend on how a service (or the forward-auth proxy in front of it)
 *    reports an expired token.
 */
export class AccessTokenRefresher {
  private pending: Promise<void> | null = null;
  private notifyOnFailure = false;
  private completedRefreshes = 0;

  private expiresAt: number | null = null;
  private refreshAt: number | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  private readonly now: () => number;

  constructor(private readonly opts: AccessTokenRefresherOptions) {
    this.now = opts.now ?? Date.now;

    if (opts.listenToPageEvents !== false && typeof window !== 'undefined' && typeof document !== 'undefined') {
      const check = () => this.refreshIfDue();

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          check();
        }
      });
      window.addEventListener('focus', check);
      window.addEventListener('online', check);
    }
  }

  /** The time the current access token expires, if known. */
  get expiry(): Date | null {
    return this.expiresAt === null ? null : new Date(this.expiresAt);
  }

  /**
   * Increases with each successful refresh. Record it before sending a
   * request: if it changed when the request is rejected as unauthenticated,
   * the request used an outdated token and can be retried without refreshing
   * again (see refreshForRequest).
   */
  get generation(): number {
    return this.completedRefreshes;
  }

  /** Whether a refresh is in progress. */
  get refreshing(): boolean {
    return this.pending !== null;
  }

  /**
   * Waits for a refresh in progress (if any). Never rejects.
   */
  async waitForPendingRefresh(): Promise<void> {
    if (this.pending !== null) {
      await this.pending.catch(() => {});
    }
  }

  /**
   * Refreshes the access token because a request was rejected as
   * unauthenticated. Concurrent calls share a single refresh. If the refresh
   * fails, onRefreshFailed is called once and the returned promise rejects.
   */
  refreshForRequest(sentAtGeneration?: number): Promise<void> {
    // the token has been refreshed while the request was in flight
    if (sentAtGeneration !== undefined && sentAtGeneration !== this.completedRefreshes && this.pending === null) {
      return Promise.resolve();
    }

    this.notifyOnFailure = true;
    return this.start();
  }

  /**
   * Records the expiry time of the current access token and schedules a
   * proactive refresh shortly before. Passing undefined clears the schedule
   * (e.g. after a logout).
   */
  setExpiry(expiresAt: Date | undefined | null) {
    this.clearTimer();

    if (!expiresAt) {
      this.expiresAt = null;
      this.refreshAt = null;
      return;
    }

    const now = this.now();
    this.expiresAt = expiresAt.getTime();

    // Refresh a bit before the token expires, but not too early for very
    // short-lived tokens.
    const lifetime = Math.max(this.expiresAt - now, 0);
    const margin = Math.min(REFRESH_BEFORE_EXPIRY_MS, lifetime / 4);
    this.refreshAt = this.expiresAt - margin;

    const delay = Math.min(Math.max(this.refreshAt - now, 0), MAX_TIMEOUT_MS);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.refreshIfDue();
    }, delay);
  }

  /**
   * Refreshes the access token if it's about to expire (or has expired),
   * e.g. after the device woke up from sleep.
   */
  refreshIfDue() {
    if (this.refreshAt === null || this.pending !== null) {
      return;
    }

    if (this.now() >= this.refreshAt) {
      this.start().catch(err => {
        // Not fatal: requests will trigger another refresh if they fail as
        // unauthenticated.
        console.warn('[AccessTokenRefresher] proactive refresh failed', err);
      });
    } else if (this.timer === null && this.expiresAt !== null) {
      // the timer may have fired too early (e.g. clamped delay)
      this.setExpiry(new Date(this.expiresAt));
    }
  }

  private start(): Promise<void> {
    if (this.pending === null) {
      this.clearTimer();

      this.pending = this.opts.refresh()
        .then(
          expiresAt => {
            this.pending = null;
            this.notifyOnFailure = false;
            this.completedRefreshes++;
            this.setExpiry(expiresAt);
          },
          err => {
            this.pending = null;

            // The current token is no longer usable, don't retry until a
            // request asks for it (or a new expiry is known).
            this.expiresAt = null;
            this.refreshAt = null;

            if (this.notifyOnFailure) {
              this.notifyOnFailure = false;
              this.opts.onRefreshFailed?.(err);
            }

            throw err;
          },
        );
    }

    return this.pending;
  }

  private clearTimer() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
