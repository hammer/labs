// GitHub OAuth helpers with bounded retry for transient upstream 429 / 5xx
// responses (e.g. Cloudflare Pages shared egress IP throttling on
// github.com/login/oauth/access_token).

export const GITHUB_USER_AGENT = 'labindex/1.0 (+https://labindex.ai)';
export const MAX_RETRY_WAIT_MS = 8_000;

export interface RetryOptions {
  maxAttempts?: number;
  maxWaitMs?: number;
  baseDelayMs?: number;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  randomImpl?: () => number;
}

export interface RetryResult {
  response: Response;
  attempts: number;
  retryAfterSeconds: number | null;
}

export function parseRetryAfterSeconds(header: string | null, nowMs = Date.now()): number | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (/^\d+$/.test(trimmed)) {
    const secs = Number.parseInt(trimmed, 10);
    return Number.isFinite(secs) && secs >= 0 ? secs : null;
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isNaN(dateMs)) return null;
  return Math.max(0, Math.ceil((dateMs - nowMs) / 1000));
}

export function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Executes an upstream fetch with bounded retries on HTTP 429 / 502 / 503 / 504.
// Only retries when the upstream edge rejected/throttled the request before the
// OAuth endpoint consumed the code. Stops immediately if Retry-After exceeds
// maxWaitMs so the user gets a fast retry prompt instead of a hung request.
export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  opts: RetryOptions = {},
): Promise<RetryResult> {
  const maxAttempts = opts.maxAttempts ?? 3;
  const maxWaitMs = opts.maxWaitMs ?? MAX_RETRY_WAIT_MS;
  const baseDelayMs = opts.baseDelayMs ?? 900;
  const fetchImpl = opts.fetchImpl ?? fetch;
  const sleepImpl = opts.sleepImpl ?? defaultSleep;
  const randomImpl = opts.randomImpl ?? Math.random;

  let response!: Response;
  let retryAfterSeconds: number | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    response = await fetchImpl(url, init);
    retryAfterSeconds = parseRetryAfterSeconds(response.headers.get('retry-after'));

    if (!isRetryableStatus(response.status) || attempt === maxAttempts) {
      return { response, attempts: attempt, retryAfterSeconds };
    }

    // If GitHub explicitly asks us to wait longer than our per-request budget,
    // don't stall the browser or hammer the endpoint — surface it right away.
    if (retryAfterSeconds !== null && retryAfterSeconds * 1000 > maxWaitMs) {
      return { response, attempts: attempt, retryAfterSeconds };
    }

    // Drain body so the underlying connection can be released cleanly before retry.
    try {
      await response.body?.cancel();
    } catch {
      // ignore cancel errors
    }

    const jitterMs = Math.floor(randomImpl() * 400);
    const backoffMs = baseDelayMs * Math.pow(2, attempt - 1) + jitterMs;
    const waitMs =
      retryAfterSeconds !== null
        ? Math.min(maxWaitMs, Math.max(retryAfterSeconds * 1000, 250))
        : Math.min(maxWaitMs, backoffMs);

    await sleepImpl(waitMs);
  }

  return { response, attempts: maxAttempts, retryAfterSeconds };
}

export function extractDiagnostics(res: Response, bodyText: string, cfColo: string | null) {
  return {
    status: res.status,
    retryAfter: res.headers.get('retry-after'),
    rateLimitLimit: res.headers.get('x-ratelimit-limit'),
    rateLimitRemaining: res.headers.get('x-ratelimit-remaining'),
    rateLimitReset: res.headers.get('x-ratelimit-reset'),
    githubRequestId: res.headers.get('x-github-request-id'),
    cfColo,
    bodySnippet: bodyText ? bodyText.slice(0, 200).replace(/\s+/g, ' ').trim() : null,
  };
}
