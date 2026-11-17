import "server-only";

/**
 * Small in-memory rate limiter for the chat routes. It is per server instance (a serverless
 * deployment has several), so treat it as a speed bump, not a guarantee: the upstream
 * store-support API enforces its own limits as well.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

function prune(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // Still too many live keys (an attack): start over rather than grow without bound.
  if (buckets.size > MAX_BUCKETS) buckets.clear();
}

export interface LimitResult {
  ok: boolean;
  /** Seconds until the window resets (only meaningful when not ok). */
  retryAfter: number;
}

/** Counts one hit for `key`; refuses once `limit` hits land inside `windowMs`. */
export function rateLimit(key: string, limit: number, windowMs: number): LimitResult {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS / 2) prune(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }
  if (bucket.count >= limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  bucket.count += 1;
  return { ok: true, retryAfter: 0 };
}

const IP_PATTERN = /^[0-9A-Fa-f:.]{2,45}$/;

/** Best-effort caller IP from the proxy headers (used only to key limits and forward upstream). */
export function clientIp(request: Request): string {
  const candidates = [
    request.headers.get("x-real-ip"),
    (request.headers.get("x-forwarded-for") ?? "").split(",")[0],
  ];
  for (const candidate of candidates) {
    const value = (candidate ?? "").trim();
    if (IP_PATTERN.test(value)) return value;
  }
  return "unknown";
}

/** Same-origin check for state-changing requests, on top of the SameSite=Lax cookies. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser callers (curl) and some same-origin GETs send none
  try {
    const host = new URL(origin).host;
    const allowed = [
      new URL(request.url).host,
      request.headers.get("host"),
      request.headers.get("x-forwarded-host"),
    ];
    return allowed.some((candidate) => candidate === host);
  } catch {
    return false;
  }
}

/** JSON reply that browsers and CDNs never cache. */
export function noStoreJson(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, {
    status,
    headers: { "cache-control": "private, no-store", ...headers },
  });
}

export function errorJson(status: number, code: string, message: string, headers: Record<string, string> = {}): Response {
  return noStoreJson({ error: { code, message } }, status, headers);
}
