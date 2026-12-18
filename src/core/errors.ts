/**
 * Why a kana call failed:
 * - `http` — kana (or the app's proxy) answered with an error status (400, 401, 403, 404, 422, 5xx …)
 * - `rate_limited` — 429; `retryAfter` holds the seconds to wait (the Retry-After header), when given
 * - `timeout` — no answer within `timeoutMs`
 * - `network` — no answer at all (offline, DNS, CORS, connection refused)
 * - `aborted` — the caller's AbortSignal fired
 * - `unsupported` — the endpoint isn't available with this client (a proxy that doesn't map it, a public-only call)
 */
export type KanaErrorCode = "http" | "rate_limited" | "timeout" | "network" | "aborted" | "unsupported";

/** An error from a kana call. `status` is the HTTP status (0 when there was no answer). */
export class KanaError extends Error {
  /** HTTP status; 0 for timeout / network / aborted / unsupported */
  readonly status: number;
  readonly code: KanaErrorCode;
  /** 429: seconds until another call may go (Retry-After), when kana said so */
  readonly retryAfter?: number;
  /** the parsed error body (kana's envelope: { success: false, status, message, errors? }) */
  readonly body?: unknown;
  /** the URL that was called */
  readonly url?: string;

  constructor(message: string, init: { status?: number; code: KanaErrorCode; retryAfter?: number; body?: unknown; url?: string; cause?: unknown }) {
    super(message);
    this.name = "KanaError";
    this.status = init.status ?? 0;
    this.code = init.code;
    if (init.retryAfter !== undefined) this.retryAfter = init.retryAfter;
    if (init.body !== undefined) this.body = init.body;
    if (init.url !== undefined) this.url = init.url;
    if (init.cause !== undefined) (this as { cause?: unknown }).cause = init.cause;
  }
}

/** True for a KanaError (also across bundles: checks the shape, not only the class). */
export const isKanaError = (e: unknown): e is KanaError => e instanceof KanaError || (!!e && typeof e === "object" && (e as { name?: string }).name === "KanaError" && "code" in e);

/** True for "too many calls" (429) — the public map's per-address limit or a plan's rate. */
export const isRateLimited = (e: unknown): e is KanaError => isKanaError(e) && e.code === "rate_limited";
